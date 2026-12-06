"""Pull my Letterboxd films into the site.

Letterboxd has no public API and blocks cross-site browser requests, so this
runs locally and writes a static snapshot the films page reads:

    python scripts/letterboxd.py

Outputs:
    assets/films.js        window.FILMS = {...}
    assets/posters/*.jpg   one 230px poster per film

Re-run whenever you've logged new films. Posters already on disk are skipped.
Pages after the first are Cloudflare-challenged, so those load through a
headless Chrome/Edge (set CHROME=path if it isn't in the default location).
"""

import html
import json
import os
import re
import shutil
import subprocess
import tempfile
import sys
import time
from datetime import date
from pathlib import Path

USER = "ashiksanyo"
BASE = "https://letterboxd.com"
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126 Safari/537.36"
)

BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36"
)

ROOT = Path(__file__).resolve().parent.parent
POSTERS = ROOT / "assets" / "posters"
OUT = ROOT / "assets" / "films.js"
EXTRAS = Path(__file__).resolve().parent / "extra-films.txt"

PER_PAGE = 72
CHROME_PATHS = [
    os.environ.get("CHROME", ""),
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    shutil.which("google-chrome") or "",
    shutil.which("chromium") or "",
]

ITEM = re.compile(r'<li class="griditem">(.*?)</li>', re.S)
NAME = re.compile(r'data-item-name="([^"]*)"')
SLUG = re.compile(r'data-item-slug="([^"]*)"')
RATING = re.compile(r"rated-(\d+)")


def get(url):
    # Shells out to curl: Cloudflare 403s Python's urllib but lets curl through.
    r = subprocess.run(
        ["curl", "-sfL", "--max-time", "20", "-A", UA, url],
        capture_output=True,
    )
    if r.returncode != 0:
        raise RuntimeError(f"curl exit {r.returncode} for {url}")
    return r.stdout


def get_rendered(url):
    # Cloudflare JS-challenges /films/page/N/ for curl; a headless browser passes it.
    chrome = next((c for c in CHROME_PATHS if c and Path(c).exists()), None)
    if not chrome:
        raise RuntimeError("blocked, and no Chrome/Edge found (set CHROME=path)")
    with tempfile.TemporaryDirectory() as profile:
        r = subprocess.run(
            [chrome, "--headless=new", "--disable-gpu",
             "--disable-blink-features=AutomationControlled",
             # Default headless UA says "HeadlessChrome", which Cloudflare rejects.
             f"--user-agent={BROWSER_UA}",
             f"--user-data-dir={profile}", "--virtual-time-budget=15000",
             "--dump-dom", url],
            capture_output=True, timeout=120,
        )
    return r.stdout


def get_page(url):
    try:
        return get(url)
    except RuntimeError:
        return get_rendered(url)


def split_name(full):
    # "Lokah Chapter 1: Chandra (2025)" -> ("Lokah Chapter 1: Chandra", 2025)
    m = re.match(r"^(.*)\s\((\d{4})\)$", full)
    return (m.group(1), int(m.group(2))) if m else (full, None)


def scrape():
    films, page = [], 1
    while True:
        url = f"{BASE}/{USER}/films/" + (f"page/{page}/" if page > 1 else "")
        items = ITEM.findall(get_page(url).decode("utf-8", "replace"))
        if not items:
            break
        for block in items:
            name, year = split_name(html.unescape(NAME.search(block).group(1)))
            rating = RATING.search(block)
            films.append({
                "name": name,
                "year": year,
                "slug": SLUG.search(block).group(1),
                "rating": int(rating.group(1)) / 2 if rating else None,
                "liked": "icon-liked" in block,
            })
        print(f"page {page}: {len(items)} films")
        if len(items) < PER_PAGE:
            break
        page += 1
        time.sleep(0.5)
    return films


def slugify(name):
    # Letterboxd-style: "K.G.F: Chapter 2" -> "kgf-chapter-2", "Barfi!" -> "barfi"
    s = re.sub(r"[.'’!?]", "", name.lower().replace("&", " "))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


OG_TITLE = re.compile(r'<meta property="og:title" content="([^"]*)"')
OG_URL = re.compile(r'<meta property="og:url" content="https://letterboxd\.com/film/([^/"]+)/')


def lookup(slug):
    """Return (canonical_slug, (name, year)) for a film page, or None.

    Film pages aren't challenged, so curl works. Guessed slugs often redirect
    (fast-x-2023 -> fast-x), so the canonical slug comes from og:url.
    """
    try:
        page = get(f"{BASE}/film/{slug}/").decode("utf-8", "replace")
    except RuntimeError:
        return None
    title, url = OG_TITLE.search(page), OG_URL.search(page)
    if not title:
        return None
    return (url.group(1) if url else slug), split_name(html.unescape(title.group(1)))


def resolve(name, year, pinned=None):
    """Find the Letterboxd slug for a film, checking the release year matches."""
    base = slugify(name)
    candidates = [pinned] if pinned else [f"{base}-{year}", base]
    for guess in candidates:
        hit = lookup(guess)
        time.sleep(0.5)
        if not hit:
            continue
        slug, found = hit
        # Pinned slugs are trusted; guesses must match the year (±1 for festival-vs-release dates).
        if pinned or (found[1] and abs(found[1] - year) <= 1):
            return slug, found
    return None, None


def load_extras(known):
    if not EXTRAS.exists():
        return []
    films = []
    for line in EXTRAS.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        entry, _, pinned = (p.strip() for p in line.partition("|"))
        name, year = split_name(entry)
        slug, found = resolve(name, year, pinned or None)
        if not slug:
            print(f"  extra: couldn't find '{entry}' - pin a slug in {EXTRAS.name}")
            continue
        if slug in known:
            continue  # already logged on Letterboxd
        known.add(slug)
        films.append({
            "name": found[0], "year": found[1] or year, "slug": slug,
            "rating": None, "liked": False, "extra": True,
        })
    print(f"extras: {len(films)} films")
    return films


def fetch_poster(slug):
    dest = POSTERS / f"{slug}.jpg"
    if dest.exists():
        return True
    for attempt in range(3):
        try:
            meta = json.loads(get(f"{BASE}/film/{slug}/poster/std/230/"))
            dest.write_bytes(get(meta["url"]))
            time.sleep(1)
            return True
        except Exception as e:
            err = e
            time.sleep(15 * (attempt + 1))  # back off if Cloudflare starts throttling
    print(f"  no poster for {slug}: {err}")
    return False


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    POSTERS.mkdir(parents=True, exist_ok=True)
    films = scrape()
    films += load_extras({f["slug"] for f in films})
    # Keep the newest-release-first order the films page groups by.
    films.sort(key=lambda f: -(f["year"] or 0))
    for f in films:
        f["poster"] = f"posters/{f['slug']}.jpg" if fetch_poster(f["slug"]) else None

    data = {"user": USER, "updated": date.today().isoformat(), "films": films}
    OUT.write_text(
        "// Generated by scripts/letterboxd.py - do not edit by hand.\n"
        f"window.FILMS = {json.dumps(data, ensure_ascii=False, indent=1)};\n",
        encoding="utf-8",
    )
    print(f"wrote {len(films)} films to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
