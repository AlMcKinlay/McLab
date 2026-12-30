from collections import Counter
from datetime import date, datetime
from pathlib import Path
import csv
import os
import requests

BASE_DIR = Path(__file__).parent
TRIPOD_CSV = BASE_DIR / "tripod_stats.csv"

# One-off Pocket Casts Playback 2026 backfill (ignored automatically from 2027+)
POCKETCASTS_2026 = {
    "episodes_completed": 2576,
    "episodes_started": 2696,
    "shows_count": 56,
    "minutes_listened": 111863,
    "top_shows": {
        "Newscast": 331,
        "The News Agents": 235,
        "What Next | Daily News and Analysis": 217,
        "Scotcast": 225,
        "Upgrade+": 47,
    },
}


def _format_duration(minutes):
    total_mins = int(round(minutes))
    hours = total_mins // 60
    mins = total_mins % 60
    if hours >= 24:
        days = hours // 24
        rem_hours = hours % 24
        return f"{days}d {rem_hours}h"
    if hours > 0:
        return f"{hours}h {mins}m"
    return f"{mins}m"


def sync():
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("PODCASTS_WEBHOOK_ID", "podcasts_yir_update")

    today = date.today()
    year_str = str(today.year)

    total_minutes = 0.0
    total_finished = 0
    total_skipped = 0
    total_silence_skipped = 0.0
    show_episodes = Counter()
    show_minutes = Counter()

    if TRIPOD_CSV.exists():
        with TRIPOD_CSV.open(encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                row_date = (row.get("Date") or "").strip()
                if not row_date.startswith(year_str):
                    continue

                podcast = (row.get("Podcast") or "").strip()
                mins = float(row.get("Minutes Listened") or 0.0)
                silence = float(row.get("Silence Skipped (Minutes)") or 0.0)
                finished = int(row.get("Episodes Finished") or 0)
                skipped = int(row.get("Episodes Skipped") or 0)

                total_minutes += mins
                total_silence_skipped += silence
                total_finished += finished
                total_skipped += skipped

                if podcast:
                    if finished > 0:
                        show_episodes[podcast] += finished
                    if mins > 0:
                        show_minutes[podcast] += mins

    # Merge Pocket Casts backfill for 2026 only
    if today.year == 2026:
        total_minutes += POCKETCASTS_2026["minutes_listened"]
        total_finished += POCKETCASTS_2026["episodes_completed"]
        for name, count in POCKETCASTS_2026["top_shows"].items():
            show_episodes[name] += count

    top_shows = [
        {
            "name": name,
            "count": count,
            "minutes": round(show_minutes[name], 1),
        }
        for name, count in show_episodes.most_common(10)
    ]

    payload = {
        "state": total_finished,
        "ytd_episodes": total_finished,
        "ytd_skipped": total_skipped,
        "ytd_shows": len(show_episodes) if today.year != 2026 else max(len(show_episodes), POCKETCASTS_2026["shows_count"]),
        "ytd_minutes": round(total_minutes, 1),
        "ytd_hours": round(total_minutes / 60, 1),
        "ytd_total_time": _format_duration(total_minutes),
        "ytd_silence_skipped": _format_duration(total_silence_skipped),
        "top_shows": top_shows,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }

    requests.post(f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10).raise_for_status()
    return (
        f"{total_finished} episodes ({payload['ytd_total_time']})",
        {"episodes": total_finished, "hours": round(total_minutes / 60, 1)},
    )
