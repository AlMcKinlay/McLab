from datetime import date, datetime, timedelta
from pathlib import Path
import json
import os
import re
import time
import xml.etree.ElementTree as ET
import requests
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
CACHE_FILE = BASE_DIR / "movies_cache.json"
NS = {"lb": "https://letterboxd.com"}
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


def _extract_poster(html):
    m = re.search(r'<img\s+src="([^"]+)"', html or "")
    return m.group(1) if m else None


def _fetch_tmdb_poster(title, year, api_key):
    if not api_key:
        return None
    params = {"api_key": api_key, "query": title}
    if year:
        params["year"] = year
    try:
        r = requests.get("https://api.themoviedb.org/3/search/movie", params=params, timeout=15)
        r.raise_for_status()
        results = r.json().get("results", [])
        if not results and year:
            # Retry without year filter if exact year missed
            params.pop("year", None)
            r = requests.get("https://api.themoviedb.org/3/search/movie", params=params, timeout=15)
            r.raise_for_status()
            results = r.json().get("results", [])
        for item in results:
            if item.get("poster_path"):
                return f"{TMDB_IMAGE_BASE}{item['poster_path']}"
    except Exception as e:
        print(f"  [movies] TMDB lookup failed for '{title}' ({year}): {e}")
        return _LOOKUP_FAILED
    return None


def sync():
    username = os.environ["LETTERBOXD_USERNAME"]
    tmdb_api_key = os.getenv("TMDB_API_KEY", "")
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("LETTERBOXD_WEBHOOK_ID", "letterboxd_movies_update")

    r = requests.get(
        f"https://letterboxd.com/{username}/rss/",
        headers={"User-Agent": "McLab-YIR-Tracker/1.0"},
        timeout=15,
    )
    r.raise_for_status()

    root = ET.fromstring(r.content)
    cache = _load_cache()

    for item in root.findall(".//item"):
        watched_el = item.find("lb:watchedDate", NS)
        if watched_el is None or not watched_el.text:
            continue

        title = (item.findtext("lb:filmTitle", namespaces=NS) or "Untitled").strip()
        year = (item.findtext("lb:filmYear", namespaces=NS) or "").strip()
        rating = item.findtext("lb:memberRating", namespaces=NS)
        rewatch = (item.findtext("lb:rewatch", namespaces=NS) or "").lower() == "yes"
        poster = _extract_poster(item.findtext("description"))

        key = f"{watched_el.text[:10]}|{title.lower()}|{year}"
        cache[key] = {
            "title": title,
            "year": year,
            "watched_date": watched_el.text[:10],
            "rating": float(rating) if rating else None,
            "rewatch": rewatch,
            "image": poster or cache.get(key, {}).get("image"),
        }

    # Backfill missing posters via TMDB
    updated_posters = 0
    if tmdb_api_key:
        for key, entry in cache.items():
            if not entry.get("image") and not entry.get("poster_checked"):
                print(f"  [movies] Fetching poster: {entry['title']} ({entry.get('year', '')})")
                poster_url = _fetch_tmdb_poster(entry["title"], entry.get("year"), tmdb_api_key)
                if poster_url is _LOOKUP_FAILED:
                    pass
                elif poster_url:
                    entry["image"] = poster_url
                    updated_posters += 1
                    _save_cache(cache)
                else:
                    entry["poster_checked"] = True
                    _save_cache(cache)
                time.sleep(0.1)  # TMDB allows ~40 req/sec; 0.1s is super gentle

    _save_cache(cache)

    today = date.today()
    year_start = today.replace(month=1, day=1).isoformat()
    week_ago = (today - timedelta(days=6)).isoformat()

    ytd_movies = sorted(
        [m for m in cache.values() if m["watched_date"] >= year_start],
        key=lambda m: m["watched_date"],
        reverse=True,
    )
    today_movies = [m for m in ytd_movies if m["watched_date"] == today.isoformat()]
    week_movies = [m for m in ytd_movies if m["watched_date"] >= week_ago]

    payload = {
        "state": len(ytd_movies),
        "today": len(today_movies),
        "this_week": len(week_movies),
        "ytd_movies": len(ytd_movies),
        "movies_breakdown": [
            {
                "name": f"{m['title']} ({m['year']})" if m["year"] else m["title"],
                "date": m["watched_date"],
                "rating": m["rating"],
                "image": m["image"],
            }
            for m in ytd_movies[:20]
        ],
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }

    requests.post(f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10).raise_for_status()
    return (
        f"{len(ytd_movies)} movies YTD ({updated_posters} posters fetched, {len(cache)} cached)",
        {"watched": len(ytd_movies)},
    )
