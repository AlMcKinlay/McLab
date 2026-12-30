from datetime import date, datetime
import json
import os
from pathlib import Path
import requests
from dotenv import load_dotenv
from notify import send_telegram
from utils import atomic_write_text
import comics
import games
import movies
import tv
import books
import youtube
import podcasts

BASE_DIR = Path(__file__).parent
SNAPSHOTS_DIR = BASE_DIR / "snapshots"

load_dotenv(BASE_DIR / ".env")

MODULES = [
    ("comics", comics.sync),
    ("movies", movies.sync),
    ("tv", tv.sync),
    ("games", games.sync),
    ("books", books.sync),
    ("youtube", youtube.sync),
    ("podcasts", podcasts.sync),
]


def _save_snapshot(results):
    if not results:
        return
    SNAPSHOTS_DIR.mkdir(exist_ok=True)
    year = date.today().year
    path = SNAPSHOTS_DIR / f"{year}.json"
    snapshot = {}
    if path.exists():
        try:
            snapshot = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            snapshot = {}
    snapshot["year"] = year
    snapshot.update(results)
    snapshot["last_updated"] = datetime.now().strftime("%Y-%m-%d %H:%M")
    atomic_write_text(path, json.dumps(snapshot, indent=2))


def _push_history():
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("YIR_HISTORY_WEBHOOK_ID", "yir_history_update")
    if not SNAPSHOTS_DIR.exists():
        return "0 years"

    years = {}
    for path in sorted(SNAPSHOTS_DIR.glob("*.json")):
        if not path.stem.isdigit() or len(path.stem) != 4:
            continue
        try:
            years[path.stem] = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            print(f"  [history] Skipping invalid snapshot: {path.name}")

    if not years:
        return "0 years"

    payload = {
        "state": len(years),
        "years": years,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }
    requests.post(f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10).raise_for_status()
    return f"{len(years)} years ({', '.join(years.keys())})"


if __name__ == "__main__":
    results = {}
    for name, fn in MODULES:
        try:
            summary, stats = fn()
            results[name] = stats
            print(f"[{name}] Synced: {summary}")
        except Exception as e:
            msg = f"YIR sync failed in [{name}]: {e}"
            print(msg)
            send_telegram(msg)
    _save_snapshot(results)
    try:
        print(f"[history] Synced: {_push_history()}")
    except Exception as e:
        msg = f"YIR sync failed in [history]: {e}"
        print(msg)
        send_telegram(msg)
