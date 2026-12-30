from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path
import json
import os
import time
import requests
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
CACHE_FILE = BASE_DIR / "tv_cache.json"
TOKEN_FILE = BASE_DIR / "trakt_token.json"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w342"
_LOOKUP_FAILED = object()


def _load_cache():
    if CACHE_FILE.exists():
        try:
            return json.loads(CACHE_FILE.read_text())
        except json.JSONDecodeError:
            return {}
    return {}


def _save_cache(cache):
    atomic_write_text(CACHE_FILE, json.dumps(cache, indent=2))


def _get_access_token(client_id):
    token = json.loads(TOKEN_FILE.read_text())
    expires_at = token.get("created_at", 0) + token.get("expires_in", 0)
    # Refresh if within 7 days of expiring
    if time.time() > expires_at - (7 * 86400):
        r = requests.post(
            "https://api.trakt.tv/oauth/token",
            json={
                "refresh_token": token["refresh_token"],
                "client_id": client_id,
                "redirect_uri": "http://localhost:8765/callback",
                "grant_type": "refresh_token",
            },
            timeout=15,
        )
        r.raise_for_status()
        token = r.json()
        atomic_write_text(TOKEN_FILE, json.dumps(token, indent=2))
    return token["access_token"]


def _fetch_tmdb_show_poster(tmdb_id, api_key):
    if not api_key or not tmdb_id:
        return None
    try:
        r = requests.get(
            f"https://api.themoviedb.org/3/tv/{tmdb_id}",
            params={"api_key": api_key},
            timeout=15,
        )
        r.raise_for_status()
        poster_path = r.json().get("poster_path")
        if poster_path:
            return f"{TMDB_IMAGE_BASE}{poster_path}"
    except Exception as e:
        print(f"  [tv] TMDB lookup failed for tv/{tmdb_id}: {e}")
        return _LOOKUP_FAILED
    return None


def sync():
    client_id = os.environ["TRAKT_CLIENT_ID"]
    username = os.environ["TRAKT_USERNAME"]
    tmdb_api_key = os.getenv("TMDB_API_KEY", "")
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("TRAKT_WEBHOOK_ID", "trakt_tv_update")

    access_token = _get_access_token(client_id)

    headers = {
        "Content-Type": "application/json",
        "trakt-api-version": "2",
        "trakt-api-key": client_id,
        "Authorization": f"Bearer {access_token}",
    }

    today = date.today()
    year_start = f"{today.year}-01-01T00:00:00.000Z"
    week_ago = (today - timedelta(days=6)).isoformat()

    episodes = []
    page = 1
    while True:
        # /history/episodes strictly excludes movies
        r = requests.get(
            f"https://api.trakt.tv/users/{username}/history/episodes",
            headers=headers,
            params={"start_at": year_start, "limit": 100, "page": page},
            timeout=15,
        )
        r.raise_for_status()
        batch = r.json()
        if not batch:
            break
        episodes.extend(batch)
        page += 1

    today_count = 0
    week_count = 0
    show_counts = Counter()
    show_meta = {}

    for item in episodes:
        watched_date = (item.get("watched_at") or "")[:10]
        if watched_date == today.isoformat():
            today_count += 1
        if watched_date >= week_ago:
            week_count += 1

        show = item.get("show") or {}
        ids = show.get("ids") or {}
        trakt_id = str(ids.get("trakt") or show.get("title"))
        show_counts[trakt_id] += 1
        show_meta[trakt_id] = {
            "name": show.get("title", "Unknown Show"),
            "tmdb_id": ids.get("tmdb"),
        }

    # Cache show posters by Trakt ID
    poster_cache = _load_cache()
    tv_breakdown = []
    for trakt_id, count in show_counts.most_common():
        meta = show_meta[trakt_id]
        if trakt_id not in poster_cache:
            if meta["tmdb_id"] and tmdb_api_key:
                print(f"  [tv] Fetching poster for: {meta['name']}")
                poster = _fetch_tmdb_show_poster(meta["tmdb_id"], tmdb_api_key)
                if poster is not _LOOKUP_FAILED:
                    poster_cache[trakt_id] = poster
                    _save_cache(poster_cache)
                time.sleep(0.1)
            else:
                poster_cache[trakt_id] = None

        tv_breakdown.append({
            "name": meta["name"],
            "count": count,
            "image": poster_cache.get(trakt_id),
        })

    payload = {
        "state": len(episodes),
        "today": today_count,
        "this_week": week_count,
        "ytd_episodes": len(episodes),
        "ytd_shows": len(show_counts),
        "tv_breakdown": tv_breakdown,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }

    requests.post(f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10).raise_for_status()
    return (
        f"{len(show_counts)} shows, {len(episodes)} episodes YTD",
        {"episodes": len(episodes), "shows": len(show_counts)},
    )
