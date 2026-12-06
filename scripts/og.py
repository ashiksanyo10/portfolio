"""Make project pages share cleanly on X / Twitter, LinkedIn, WhatsApp, Slack.

For every page in PAGES this:
  1. renders a 1200x630 preview card (PNG) in the site's style, using headless Chrome
  2. writes Open Graph + Twitter card tags into the page's <head>

    python scripts/og.py

Re-run after changing a title/tagline or adding a project. Safe to re-run:
the tags live between <!-- share:start --> and <!-- share:end --> and are
replaced each time.

Share cards need ABSOLUTE image URLs, so set SITE to wherever this site is
actually deployed.
"""

import html
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

SITE = "https://sanyo.is-a.dev"          # <-- the deployed domain of this portfolio
X_HANDLE = "@ashiksanyo"

ROOT = Path(__file__).resolve().parent.parent
CHROME = next(p for p in [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    shutil.which("google-chrome") or "", shutil.which("chromium") or "",
] if p and Path(p).exists())

# file: page to tag | url: where it lives | image: where the PNG is saved and served from
PAGES = [
    dict(file="projects.html", url=f"{SITE}/projects.html",
         image=("assets/og/projects.png", f"{SITE}/assets/og/projects.png"),
         title="Projects by Ashik Sanyo", tagline="Small, real things I've built: music, travel, agent tools.",
         badge="", color="#111", kicker="projects"),
    dict(file="projects/q-day/index.html", url=f"{SITE}/projects/q-day/",
         image=("projects/q-day/og.png", f"{SITE}/projects/q-day/og.png"),
         title="Q-Day", tagline="An agent skill that gets your website ready before quantum computers can break it.",
         badge="QD", color="#4a4aff", kicker="agent skill"),
    dict(file="projects/retrace/index.html", url=f"{SITE}/projects/retrace/",
         image=("projects/retrace/og.png", f"{SITE}/projects/retrace/og.png"),
         title="Retrace", tagline="One shared memory for your coding agents, built from the sessions already on disk.",
         badge="Rt", color="#22a06b", kicker="dev tool"),
    # These two deploy as their own Netlify sites, so their image ships inside their folder.
    dict(file="projects/kerala-bus/index.html", url="https://keralabus.netlify.app/",
         image=("projects/kerala-bus/og.png", "https://keralabus.netlify.app/og.png"),
         title="Kerala Bus", tagline="An ad-free playlist for a Kerala bus with the windows wide open.",
         badge="Kb", color="#c14a1f", kicker="music"),
    dict(file="projects/digital-passport/index.html", url="https://digi-passport.netlify.app/",
         image=("projects/digital-passport/og.png", "https://digi-passport.netlify.app/og.png"),
         title="Digital Passport", tagline="A living passport of the places you've actually been.",
         badge="Dp", color="#8547e0", kicker="travel"),
]

# Writing: one card per post. Title and date are read from the post itself.
POST_TAGLINES = {
    "async": "One idea, explained four times for four different people.",
    "chess": "Blitz before bed, and why almost every game I play has never been played before.",
    "coorg": "I grew up in Coorg. The weekend version misses most of it.",
    "hotwheels": "Fifty Hot Wheels on a window ledge, and the 1968 idea that made them fast.",
    "m365-outage": "How a small bug, asleep since July, took down Outlook in 70+ countries.",
    "messi": "Messi covers less ground than most players around him. Here's why that works.",
    "million-rows": "Six tricks for a list with a million rows, each one needing data from an API.",
    "morphism": "Why glassmorphism looks incredible in a shot and falls apart in real apps.",
    "php2shell": "A PHP bug and an Indian certificate authority broke in the same week.",
    "polyglot": "Six languages, two language families, and picking them up without studying.",
    "rapido-otp": "Rapido's ride OTP is the same every time. A one-time password that isn't.",
    "rea": "Compiled code was never secret. It was just expensive to read.",
    "six-lines": "Six lines that cover most of system design, and what each fix costs.",
    "system-design": "Design interviews skip the real question. It's CAP, and most people get it wrong.",
    "tiny-url": "A URL shortener, explained as a coat check at a wedding hall.",
    "torrent": "How BitTorrent makes popular files faster, not slower.",
    "valorant": "Why the player who swings out wins the fight, and why it's physics.",
    "webassembly": "How a full 3D game ends up running in a browser tab.",
    "weight-space": "MIT CSAIL's Weight-Space Programming, built up from scratch.",
}

PAGES.append(dict(file="writing.html", url=f"{SITE}/writing.html",
                  image=("assets/og/writing.png", f"{SITE}/assets/og/writing.png"),
                  title="Writing by Ashik Sanyo", tagline="Easy explanations of tech, games and whatever I'm into, each with a small animation.",
                  badge="", color="#111", kicker="writing", art="none"))


for slug, tagline in POST_TAGLINES.items():
    src = (ROOT / "posts" / f"{slug}.html").read_text(encoding="utf-8")
    title = html.unescape(re.search(r'class="post-title">(.*?)</h1>', src, re.S).group(1).strip())
    date = re.search(r'class="date-right">([^<]*)<', src).group(1).strip()
    PAGES.append(dict(file=f"posts/{slug}.html", url=f"{SITE}/posts/{slug}.html",
                      image=(f"assets/og/posts/{slug}.png", f"{SITE}/assets/og/posts/{slug}.png"),
                      title=title, tagline=tagline, badge="", color="#111",
                      kicker=f"writing &middot; {date}", art="none"))

CARD = """<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600;700&family=Geist+Mono:wght@500&display=swap" rel="stylesheet">
<style>
  * {{ box-sizing: border-box; margin: 0; }}
  html, body {{ width: 1200px; height: 630px; overflow: hidden; }}
  body {{
    font-family: Geist, system-ui, sans-serif; color: #111;
    background:
      radial-gradient(circle at 1px 1px, rgba(17,17,17,.07) 1px, transparent 0) 0 0 / 22px 22px,
      #faf9f6;
    padding: 72px 80px; display: grid; grid-template-rows: auto 1fr auto; position: relative;
  }}
  .kicker {{ font-family: "Geist Mono", monospace; font-size: 22px; letter-spacing: .18em;
            text-transform: uppercase; color: #8a8a83; }}
  .kicker b {{ color: {color}; font-weight: 500; }}
  .main {{ align-self: center; max-width: {mw}px; }}
  h1 {{ font-size: {tsize}px; font-weight: 700; letter-spacing: -0.035em; line-height: 1; }}
  p {{ margin-top: 26px; font-size: 38px; line-height: 1.3; color: #55554f; }}
  .foot {{ display: flex; align-items: center; gap: 14px; font-family: "Geist Mono", monospace;
          font-size: 24px; color: #111; }}
  .dot {{ width: 12px; height: 12px; border-radius: 50%; background: {color}; }}
  .badge {{
    position: absolute; right: 80px; top: 50%; transform: translateY(-50%);
    width: 260px; height: 260px; border-radius: 50%; background: {color}; color: #fff;
    display: grid; place-items: center; font-family: "Geist Mono", monospace;
    font-size: 84px; font-weight: 500; letter-spacing: .02em;
    box-shadow: 0 30px 60px -24px {color};
  }}
  .stack {{ position: absolute; right: 80px; top: 50%; transform: translateY(-50%); display: grid;
           grid-template-columns: repeat(2, 120px); gap: 18px; }}
  .stack span {{ width: 120px; height: 120px; border-radius: 50%; display: grid; place-items: center;
                color: #fff; font-family: "Geist Mono", monospace; font-size: 38px; }}
  .bar {{ position: absolute; left: 0; right: 0; bottom: 0; height: 10px; background: {color}; }}
</style></head><body>
  <div class="kicker"><b>●</b>&nbsp; {kicker}</div>
  <div class="main"><h1>{title}</h1><p>{tagline}</p></div>
  <div class="foot"><span class="dot"></span>{host}</div>
  {art}
  <div class="bar"></div>
</body></html>"""


def render(page, out: Path):
    if page.get("art") == "none":
        art = ""
    elif page["badge"]:
        art = f'<div class="badge">{html.escape(page["badge"])}</div>'
    else:  # the projects index: show every project's badge
        art = '<div class="stack">' + "".join(
            f'<span style="background:{p["color"]}">{p["badge"]}</span>' for p in PAGES if p["badge"] and p.get("art") != "none") + "</div>"
    host = re.sub(r"^https?://", "", page["url"]).rstrip("/")
    doc = CARD.format(title=html.escape(page["title"]), tagline=html.escape(page["tagline"]),
                      kicker=page["kicker"] if "&" in page["kicker"] else html.escape(page["kicker"]), color=page["color"], host=html.escape(host), art=art,
                      mw=1040 if not art else 760,
                      tsize=104 if len(page["title"]) <= 12 else 88 if len(page["title"]) <= 22 else 76)
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "card.html"
        src.write_text(doc, encoding="utf-8")
        out.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                        f"--user-data-dir={tmp}/profile", "--window-size=1200,630",
                        "--virtual-time-budget=4000", f"--screenshot={out}", src.as_uri()],
                       capture_output=True, timeout=120, check=True)


def tags(page):
    title, desc = html.escape(page["title"], quote=True), html.escape(page["tagline"], quote=True)
    img = page["image"][1]
    return "\n".join([
        "  <!-- share:start (generated by scripts/og.py) -->",
        f'  <link rel="canonical" href="{page["url"]}" />',
        '  <meta property="og:type" content="website" />',
        '  <meta property="og:site_name" content="Ashik Sanyo" />',
        f'  <meta property="og:title" content="{title}" />',
        f'  <meta property="og:description" content="{desc}" />',
        f'  <meta property="og:url" content="{page["url"]}" />',
        f'  <meta property="og:image" content="{img}" />',
        '  <meta property="og:image:width" content="1200" />',
        '  <meta property="og:image:height" content="630" />',
        f'  <meta property="og:image:alt" content="{title}: {desc}" />',
        '  <meta name="twitter:card" content="summary_large_image" />',
        f'  <meta name="twitter:creator" content="{X_HANDLE}" />',
        f'  <meta name="twitter:title" content="{title}" />',
        f'  <meta name="twitter:description" content="{desc}" />',
        f'  <meta name="twitter:image" content="{img}" />',
        "  <!-- share:end -->",
    ])


def write_tags(page):
    path = ROOT / page["file"]
    s = path.read_text(encoding="utf-8")
    block = tags(page)
    if "<!-- share:start" in s:
        s = re.sub(r"  <!-- share:start.*?<!-- share:end -->", lambda _: block, s, flags=re.S)
    else:
        s = s.replace("</head>", block + "\n</head>", 1)
    path.write_text(s, encoding="utf-8", newline="")


if __name__ == "__main__":
    for page in PAGES:
        render(page, ROOT / page["image"][0])
        write_tags(page)
        print(f"ok  {page['file']}  ->  {page['image'][0]}")
