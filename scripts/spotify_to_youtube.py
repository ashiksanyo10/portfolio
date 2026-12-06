"""
spotify_to_youtube.py — mirror a Spotify playlist to a new YouTube playlist.

Setup (one-time)
----------------
1. Install deps:
     pip install spotipy google-auth-oauthlib google-api-python-client

2. Spotify credentials (free, ~2 min):
   - Go to https://developer.spotify.com/dashboard
   - Log in, "Create app", name = anything, redirect URI = http://localhost:8080/callback
   - Copy the Client ID and Client Secret into SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET below.
     Public playlists don't need user auth — client credentials flow is enough.

3. YouTube credentials (free, ~5 min):
   - Go to https://console.cloud.google.com/
   - New project → APIs & Services → Library → enable "YouTube Data API v3"
   - APIs & Services → OAuth consent screen → External → fill in required fields
     → Add yourself as a test user (skip publishing for a personal script)
   - Credentials → Create Credentials → OAuth client ID → Desktop app
   - Download the JSON, save it next to this script as `client_secret.json`

4. Run it:
     python spotify_to_youtube.py

   A browser will pop up asking you to sign into the Google account that will
   own the new playlist. Approve → the script builds the playlist and prints
   the URL when done.

Notes
-----
- YouTube's search API costs quota. Default free quota is 10,000 units/day.
  Each search = 100 units, each playlist insert = 50 units. So you can mirror
  a ~65-track playlist per day for free.
- The script picks the top YouTube search result for each track. It's usually
  right; occasionally it grabs a cover or a lyric video. Skim the created
  playlist and swap any wrong picks manually.
- Cache file `.matches.json` remembers which YouTube video ID we picked for
  each Spotify track ID so re-runs don't re-search or duplicate.
"""

import json
import os
import re
import sys
import time
from pathlib import Path

# ---------------------------------------------------------------------------
# Config — fill these in.
# ---------------------------------------------------------------------------
SPOTIFY_CLIENT_ID = "PASTE_SPOTIFY_CLIENT_ID_HERE"
SPOTIFY_CLIENT_SECRET = "PASTE_SPOTIFY_CLIENT_SECRET_HERE"

SPOTIFY_PLAYLIST_URL = (
    "https://open.spotify.com/playlist/6EDNCeRpuIEapB1D7GaTZS"
)

YOUTUBE_PLAYLIST_TITLE = "Kerala Bus"
YOUTUBE_PLAYLIST_DESCRIPTION = "Malayalam classics for a slow ride south."
YOUTUBE_PLAYLIST_PRIVACY = "unlisted"  # "public" | "unlisted" | "private"

# Files in the same folder as this script
HERE = Path(__file__).resolve().parent
CLIENT_SECRET_FILE = HERE / "client_secret.json"
YT_TOKEN_FILE = HERE / ".yt_token.json"
MATCH_CACHE_FILE = HERE / ".matches.json"

# ---------------------------------------------------------------------------
# Imports (deferred so the setup error message can guide the user)
# ---------------------------------------------------------------------------
try:
    import spotipy
    from spotipy.oauth2 import SpotifyClientCredentials
except ImportError:
    sys.exit("Missing dep: pip install spotipy")

try:
    from google_auth_oauthlib.flow import InstalledAppFlow
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.errors import HttpError
except ImportError:
    sys.exit("Missing deps: pip install google-auth-oauthlib google-api-python-client")


# ---------------------------------------------------------------------------
# Spotify
# ---------------------------------------------------------------------------
def spotify_playlist_id(url: str) -> str:
    m = re.search(r"playlist/([A-Za-z0-9]+)", url)
    if not m:
        raise ValueError("Couldn't parse Spotify playlist ID from URL.")
    return m.group(1)


def fetch_spotify_tracks(playlist_url: str):
    """Return a list of dicts: [{id, name, artist}, ...]"""
    auth = SpotifyClientCredentials(
        client_id=SPOTIFY_CLIENT_ID, client_secret=SPOTIFY_CLIENT_SECRET
    )
    sp = spotipy.Spotify(client_credentials_manager=auth)
    playlist_id = spotify_playlist_id(playlist_url)

    tracks = []
    offset = 0
    while True:
        page = sp.playlist_items(
            playlist_id,
            fields="items(track(id,name,artists(name))),next",
            additional_types=("track",),
            offset=offset,
            limit=100,
        )
        for item in page.get("items", []):
            t = item.get("track")
            if not t or not t.get("id"):
                continue
            tracks.append(
                {
                    "id": t["id"],
                    "name": t["name"],
                    "artist": ", ".join(a["name"] for a in t.get("artists", [])),
                }
            )
        if not page.get("next"):
            break
        offset += 100

    return tracks


# ---------------------------------------------------------------------------
# YouTube
# ---------------------------------------------------------------------------
YT_SCOPES = ["https://www.googleapis.com/auth/youtube"]


def youtube_client():
    creds = None
    if YT_TOKEN_FILE.exists():
        creds = Credentials.from_authorized_user_file(str(YT_TOKEN_FILE), YT_SCOPES)
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not CLIENT_SECRET_FILE.exists():
                sys.exit(
                    f"Missing {CLIENT_SECRET_FILE.name}. Download OAuth 2.0 client "
                    "credentials (Desktop app) from Google Cloud Console and save "
                    "them there. See the header comment for setup steps."
                )
            flow = InstalledAppFlow.from_client_secrets_file(
                str(CLIENT_SECRET_FILE), YT_SCOPES
            )
            creds = flow.run_local_server(port=0)
        YT_TOKEN_FILE.write_text(creds.to_json())
    return build("youtube", "v3", credentials=creds)


def yt_search_first(youtube, query: str) -> str | None:
    """Return the first video ID matching `query`, or None."""
    resp = (
        youtube.search()
        .list(
            part="id",
            q=query,
            type="video",
            videoEmbeddable="true",
            maxResults=1,
        )
        .execute()
    )
    items = resp.get("items", [])
    if not items:
        return None
    return items[0]["id"]["videoId"]


def yt_create_playlist(youtube, title: str, description: str, privacy: str) -> str:
    resp = (
        youtube.playlists()
        .insert(
            part="snippet,status",
            body={
                "snippet": {"title": title, "description": description},
                "status": {"privacyStatus": privacy},
            },
        )
        .execute()
    )
    return resp["id"]


def yt_add_to_playlist(youtube, playlist_id: str, video_id: str):
    youtube.playlistItems().insert(
        part="snippet",
        body={
            "snippet": {
                "playlistId": playlist_id,
                "resourceId": {"kind": "youtube#video", "videoId": video_id},
            }
        },
    ).execute()


# ---------------------------------------------------------------------------
# Match cache — remembers Spotify track id -> YouTube video id.
# ---------------------------------------------------------------------------
def load_cache() -> dict:
    if MATCH_CACHE_FILE.exists():
        return json.loads(MATCH_CACHE_FILE.read_text())
    return {}


def save_cache(cache: dict):
    MATCH_CACHE_FILE.write_text(json.dumps(cache, indent=2))


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    if "PASTE_SPOTIFY" in SPOTIFY_CLIENT_ID:
        sys.exit("Fill in SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET at the top of this file.")

    print(f"→ Reading Spotify playlist: {SPOTIFY_PLAYLIST_URL}")
    tracks = fetch_spotify_tracks(SPOTIFY_PLAYLIST_URL)
    print(f"  {len(tracks)} tracks found.\n")

    print("→ Authenticating with YouTube…")
    yt = youtube_client()

    cache = load_cache()

    print(f"→ Creating YouTube playlist: {YOUTUBE_PLAYLIST_TITLE!r} ({YOUTUBE_PLAYLIST_PRIVACY})")
    playlist_id = yt_create_playlist(
        yt,
        title=YOUTUBE_PLAYLIST_TITLE,
        description=YOUTUBE_PLAYLIST_DESCRIPTION,
        privacy=YOUTUBE_PLAYLIST_PRIVACY,
    )
    print(f"  Playlist ID: {playlist_id}")
    print(f"  URL: https://www.youtube.com/playlist?list={playlist_id}\n")

    ok, missed, skipped = 0, 0, 0
    for i, t in enumerate(tracks, 1):
        query = f"{t['name']} {t['artist']}"
        print(f"[{i:>3}/{len(tracks)}] {query[:70]}")

        video_id = cache.get(t["id"])
        if video_id:
            skipped += 1
        else:
            try:
                video_id = yt_search_first(yt, query)
            except HttpError as e:
                print(f"       ! search error: {e}")
                missed += 1
                continue
            if not video_id:
                print("       ! no results")
                missed += 1
                continue
            cache[t["id"]] = video_id
            save_cache(cache)
            time.sleep(0.2)

        try:
            yt_add_to_playlist(yt, playlist_id, video_id)
            ok += 1
        except HttpError as e:
            print(f"       ! insert error: {e}")
            missed += 1

    print()
    print("─" * 60)
    print(f"Done. Added {ok}/{len(tracks)}. Missed {missed}. Cache hits {skipped}.")
    print(f"Playlist: https://www.youtube.com/playlist?list={playlist_id}")
    print()
    print(f"Now paste this ID into kerala-bus/index.html:")
    print(f'  const YT_PLAYLIST_ID = "{playlist_id}";')


if __name__ == "__main__":
    main()
