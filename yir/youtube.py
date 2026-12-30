from collections import Counter
from datetime import date, datetime
from pathlib import Path
from urllib.parse import parse_qs, urlparse
import json
import os
import re
import requests
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
HISTORY_FILE = BASE_DIR / "watch-history.json"
CACHE_FILE = BASE_DIR / "youtube_cache.json"


def _load_cache():
    if CACHE_FILE.exists():
        try:
            return json.loads(CACHE_FILE.read_text())
        except json.JSONDecodeError:
            return {}
    return {}


def _save_cache(cache):
    atomic_write_text(CACHE_FILE, json.dumps(cache, indent=2))


def _extract_video_id(url):
    if not url:
        return None
    parsed = urlparse(url)
    if parsed.hostname in ("www.youtube.com", "youtube.com", "music.youtube.com"):
        return parse_qs(parsed.query).get("v", [None])[0]
    if parsed.hostname == "youtu.be":
        return parsed.path.lstrip("/")
    return None


def _parse_iso_duration(iso):
    if not iso:
        return 0
    match = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso)
    if not match:
        return 0
    hours, minutes, seconds = (int(x) if x else 0 for x in match.groups())
    return hours * 3600 + minutes * 60 + seconds


def _format_duration(seconds):
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    if hours > 0:
        return f"{hours}h {minutes}m"
    return f"{minutes}m"


def _fetch_video_metadata(video_ids, cache, api_key):
    missing = [vid for vid in video_ids if vid and vid not in cache]
    if not missing or not api_key:
        return cache

    for i in range(0, len(missing), 50):
        batch = missing[i : i + 50]
        try:
            r = requests.get(
                "https://www.googleapis.com/youtube/v3/videos",
                params={
                    "part": "contentDetails,snippet",
                    "id": ",".join(batch),
                    "key": api_key,
                },
                timeout=15,
            )
            r.raise_for_status()
            data = r.json()
        except Exception as e:
            print(f"  [youtube] YouTube API lookup failed: {e}")
            break

        found = set()
        for item in data.get("items", []):
            vid = item["id"]
            found.add(vid)
            thumbs = item.get("snippet", {}).get("thumbnails", {})
            thumb = (
                thumbs.get("maxres", {}).get("url")
                or thumbs.get("standard", {}).get("url")
                or thumbs.get("high", {}).get("url")
                or thumbs.get("medium", {}).get("url")
            )
            cache[vid] = {
                "title": item.get("snippet", {}).get("title"),
                "channel": item.get("snippet", {}).get("channelTitle"),
                "duration_sec": _parse_iso_duration(
                    item.get("contentDetails", {}).get("duration")
                ),
                "image": thumb,
            }

        for vid in batch:
            if vid not in found:
                cache[vid] = None

        _save_cache(cache)

    return cache


def sync():
    api_key = os.getenv("YOUTUBE_API_KEY", "")
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("YOUTUBE_WEBHOOK_ID", "youtube_yir_update")

    if not HISTORY_FILE.exists():
        raise FileNotFoundError(f"Missing {HISTORY_FILE}")

    today = date.today()
    year_str = str(today.year)

    history = json.loads(HISTORY_FILE.read_text(encoding="utf-8"))
    yt_entries = []
    ytm_entries = []

    for entry in history:
        timestamp = entry.get("time", "")
        if not timestamp.startswith(year_str):
            continue
        title = entry.get("title", "")
        if not title.startswith("Watched "):
            continue
        vid = _extract_video_id(entry.get("titleUrl"))
        if not vid:
            continue

        record = {
            "id": vid,
            "title": title.removeprefix("Watched ").strip(),
            "channel": (entry.get("subtitles") or [{}])[0].get("name", "Unknown"),
            "time": timestamp,
        }

        if entry.get("header") == "YouTube Music":
            ytm_entries.append(record)
        else:
            yt_entries.append(record)

    cache = _load_cache()
    all_yt_ids = list({e["id"] for e in yt_entries})
    _fetch_video_metadata(all_yt_ids, cache, api_key)

    # --- YouTube ---
    total_sec = 0
    seen_longest = {}
    for e in yt_entries:
        meta = cache.get(e["id"])
        if not meta:
            continue
        dur = meta["duration_sec"]
        total_sec += dur
        if e["id"] not in seen_longest:
            seen_longest[e["id"]] = {
                "id": e["id"],
                "title": meta["title"] or e["title"],
                "channel": meta["channel"] or e["channel"],
                "duration_sec": dur,
                "duration": _format_duration(dur),
                "image": meta["image"],
            }

    longest_4 = sorted(
        seen_longest.values(), key=lambda x: x["duration_sec"], reverse=True
    )[:4]

    # --- YouTube Music ---
    song_counts = Counter()
    song_meta = {}
    for e in ytm_entries:
        key = e["id"]
        song_counts[key] += 1
        song_meta[key] = {
            "title": e["title"],
            "artist": e["channel"].removesuffix(" - Topic"),
        }

    top_songs = [
        {
            "title": song_meta[k]["title"],
            "artist": song_meta[k]["artist"],
            "plays": v,
        }
        for k, v in song_counts.most_common(10)
    ]

    payload = {
        "state": len(yt_entries),
        "ytd_videos": len(yt_entries),
        "ytd_unique_videos": len(all_yt_ids),
        "ytd_total_seconds": total_sec,
        "ytd_total_time": _format_duration(total_sec),
        "ytd_total_hours": round(total_sec / 3600, 1),
        "longest_4": longest_4,
        "ytm_total_plays": len(ytm_entries),
        "ytm_unique_songs": len(song_counts),
        "ytm_top_songs": top_songs,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }

    requests.post(f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10).raise_for_status()
    return (
        f"{len(yt_entries)} videos ({payload['ytd_total_time']}), {len(ytm_entries)} music plays",
        {
            "videos": len(yt_entries),
            "hours": round(total_sec / 3600, 1),
            "music_plays": len(ytm_entries),
        },
    )
