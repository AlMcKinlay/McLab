import argparse
import csv
import json
import os
from datetime import datetime
from pathlib import Path
import requests
from dotenv import load_dotenv

import comics
import games
import tv
import youtube
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
SNAPSHOTS_DIR = BASE_DIR / "snapshots"
load_dotenv(BASE_DIR / ".env")


def _load_snapshot(year: int) -> dict:
    path = SNAPSHOTS_DIR / f"{year}.json"
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return {"year": year}
    return {"year": year}


def _save_snapshot(year: int, data: dict):
    SNAPSHOTS_DIR.mkdir(exist_ok=True)
    path = SNAPSHOTS_DIR / f"{year}.json"
    data["year"] = year
    data["last_updated"] = datetime.now().strftime("%Y-%m-%d %H:%M")
    atomic_write_text(path, json.dumps(data, indent=2))
    return path


def _backfill_movies(year: int) -> dict:
    cache_file = BASE_DIR / "movies_cache.json"
    if not cache_file.exists():
        return {"watched": 0}
    cache = json.loads(cache_file.read_text(encoding="utf-8"))
    prefix = f"{year}-"
    count = sum(1 for m in cache.values() if str(m.get("watched_date", "")).startswith(prefix))
    return {"watched": count}


def _backfill_comics(year: int) -> dict:
    notion_token = os.environ["NOTION_TOKEN"]
    issues_db_id = os.environ["ISSUES_DB_ID"]
    headers = {
        "Authorization": f"Bearer {notion_token}",
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
    }
    issues = comics._query_db(
        issues_db_id,
        headers,
        {
            "filter": {
                "and": [
                    {"property": "Read", "date": {"on_or_after": f"{year}-01-01"}},
                    {"property": "Read", "date": {"on_or_before": f"{year}-12-31"}},
                ]
            }
        },
    )
    series_ids = set()
    for page in issues:
        for rel in page.get("properties", {}).get("Comic Series", {}).get("relation", []):
            series_ids.add(rel["id"])
    return {"issues": len(issues), "series": len(series_ids)}


def _backfill_tv(year: int) -> dict:
    client_id = os.environ["TRAKT_CLIENT_ID"]
    username = os.environ["TRAKT_USERNAME"]
    access_token = tv._get_access_token(client_id)
    headers = {
        "Content-Type": "application/json",
        "trakt-api-version": "2",
        "trakt-api-key": client_id,
        "Authorization": f"Bearer {access_token}",
    }
    episodes = []
    page = 1
    while True:
        r = requests.get(
            f"https://api.trakt.tv/users/{username}/history/episodes",
            headers=headers,
            params={
                "start_at": f"{year}-01-01T00:00:00.000Z",
                "end_at": f"{year}-12-31T23:59:59.999Z",
                "limit": 100,
                "page": page,
            },
            timeout=15,
        )
        r.raise_for_status()
        batch = r.json()
        if not batch:
            break
        episodes.extend(batch)
        page += 1

    show_ids = set()
    for item in episodes:
        show = item.get("show") or {}
        ids = show.get("ids") or {}
        show_ids.add(str(ids.get("trakt") or show.get("title")))
    return {"episodes": len(episodes), "shows": len(show_ids)}


def _backfill_games(year: int) -> dict:
    username = os.getenv("BACKLOGGD_USERNAME", "TheScotBot")
    cookie = os.environ["BACKLOGGD_COOKIE"]
    entries = games._scrape_journal(username, cookie, year)
    started = {e["title"].lower() for e in entries if e["status"] == "Started"}
    finished = {e["title"].lower() for e in entries if e["status"] == "Finished"}
    return {"started": len(started), "finished": len(finished)}


def _backfill_youtube(year: int, history: list, cache: dict) -> tuple[dict, int]:
    year_str = str(year)
    yt_entries = []
    ytm_count = 0

    for entry in history:
        if not entry.get("time", "").startswith(year_str):
            continue
        title = entry.get("title", "")
        if not title.startswith("Watched "):
            continue
        vid = youtube._extract_video_id(entry.get("titleUrl"))
        if not vid:
            continue
        if entry.get("header") == "YouTube Music":
            ytm_count += 1
        else:
            yt_entries.append(vid)

    total_sec = 0
    missing = 0
    for vid in yt_entries:
        meta = cache.get(vid)
        if meta:
            total_sec += meta["duration_sec"]
        elif vid not in cache:
            missing += 1

    stats = {
        "videos": len(yt_entries),
        "music_plays": ytm_count,
    }
    if total_sec > 0:
        stats["hours"] = round(total_sec / 3600, 1)
    return stats, missing


def _backfill_podcasts(year: int) -> dict | None:
    csv_path = BASE_DIR / "tripod_stats.csv"
    if not csv_path.exists():
        return None
    year_str = str(year)
    episodes = 0
    minutes = 0.0
    found = False
    with csv_path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            if not (row.get("Date") or "").strip().startswith(year_str):
                continue
            found = True
            episodes += int(row.get("Episodes Finished") or 0)
            minutes += float(row.get("Minutes Listened") or 0.0)
    if not found:
        return None
    return {"episodes": episodes, "hours": round(minutes / 60, 1)}


def main():
    parser = argparse.ArgumentParser(description="Backfill YIR headline snapshots for past years.")
    parser.add_argument("years", nargs="+", type=int, help="Years to backfill (e.g. 2022 2023 2024 2025)")
    parser.add_argument(
        "--skip",
        nargs="*",
        default=[],
        choices=["movies", "comics", "tv", "games", "books", "youtube", "podcasts"],
        help="Modules to skip",
    )
    args = parser.parse_args()
    skip = set(args.skip)

    history = []
    yt_cache = {}
    if "youtube" not in skip and (BASE_DIR / "watch-history.json").exists():
        history = json.loads((BASE_DIR / "watch-history.json").read_text(encoding="utf-8"))
        yt_cache = youtube._load_cache()

    for year in sorted(args.years):
        print(f"\n=== {year} ===")
        snapshot = _load_snapshot(year)

        if "movies" not in skip:
            snapshot["movies"] = _backfill_movies(year)
            print(f"  [movies] {snapshot['movies']}")

        if "books" not in skip:
            snapshot.setdefault("books", {"read": 0})
            print(f"  [books] {snapshot['books']}")

        if "youtube" not in skip and history:
            yt_stats, missing = _backfill_youtube(year, history, yt_cache)
            snapshot["youtube"] = yt_stats
            note = f" ({missing} uncached durations)" if missing else ""
            print(f"  [youtube] {yt_stats}{note}")

        if "podcasts" not in skip:
            pod_stats = _backfill_podcasts(year)
            if pod_stats is not None:
                snapshot["podcasts"] = pod_stats
                print(f"  [podcasts] {pod_stats}")
            else:
                print("  [podcasts] skipped (no tripod_stats.csv rows for this year)")

        for name, fn in [
            ("comics", _backfill_comics),
            ("tv", _backfill_tv),
            ("games", _backfill_games),
        ]:
            if name in skip:
                continue
            try:
                snapshot[name] = fn(year)
                print(f"  [{name}] {snapshot[name]}")
            except Exception as e:
                print(f"  [{name}] failed: {e}")

        out = _save_snapshot(year, snapshot)
        print(f"  Saved {out.name}")


if __name__ == "__main__":
    main()
