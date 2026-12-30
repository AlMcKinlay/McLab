from datetime import date, datetime, timezone
from pathlib import Path
import json
import re
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent


def _norm(title):
    """Normalise titles for matching between Backloggd and Exophase."""
    t = (title or "").lower()
    t = re.sub(r"[^a-z0-9]+", " ", t).strip()
    return t


def _format_minutes(total_minutes):
    if total_minutes <= 0:
        return None
    h = total_minutes // 60
    m = total_minutes % 60
    if h > 0:
        return f"{h}h {m}m"
    return f"{m}m"


def load_exophase_playtime(year=None):
    """
    Loads all exophase-*.json files in exophase/.
    If `year` is given, only includes entries with `lastplayed_utc` in that year.
    Returns dict mapping normalised_title -> {title, minutes, playtime, lastplayed_utc, platforms}.
    """
    merged = {}
    seen_master_ids = set()

    for path in sorted(BASE_DIR.glob("exophase/exophase-*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError) as e:
            print(f"  [exophase] Skipping {path.name}: {e}")
            continue

        for g in data.get("games", []):
            mid = g.get("master_id")
            if mid is not None:
                if mid in seen_master_ids:
                    continue
                seen_master_ids.add(mid)

            last_ts = g.get("lastplayed_utc") or g.get("lastplayed") or 0
            if year and last_ts:
                if datetime.fromtimestamp(last_ts, tz=timezone.utc).year != year:
                    continue

            units = g.get("playtimeUnits") or {}
            mins = int(units.get("hours") or 0) * 60 + int(units.get("minutes") or 0)
            title = (g.get("meta") or {}).get("title") or ""
            if not title:
                continue

            platforms = [p.get("name") for p in ((g.get("meta") or {}).get("platforms") or []) if p.get("name")]
            key = _norm(title)

            if key not in merged:
                merged[key] = {
                    "title": title,
                    "minutes": mins,
                    "playtime": _format_minutes(mins),
                    "lastplayed_utc": last_ts,
                    "platforms": platforms,
                }
            else:
                merged[key]["minutes"] += mins
                merged[key]["playtime"] = _format_minutes(merged[key]["minutes"])
                merged[key]["lastplayed_utc"] = max(merged[key]["lastplayed_utc"], last_ts)
                for p in platforms:
                    if p not in merged[key]["platforms"]:
                        merged[key]["platforms"].append(p)

    return merged

def load_exophase_playtime_for_year(target_year=None):
    """
    Loads current exophase-*.json files and subtracts exophase_baseline_{target_year - 1}.json
    if it exists, returning only the time played in target_year.
    """
    target_year = target_year or date.today().year
    current = load_exophase_playtime(year=None)

    baseline_file = BASE_DIR / f"exophase/exophase_baseline_{target_year - 1}.json"
    if not baseline_file.exists():
        # No baseline yet (e.g. 2026): fall back to full totals
        return current

    baseline = json.loads(baseline_file.read_text(encoding="utf-8"))
    diffed = {}

    for key, entry in current.items():
        base_mins = (baseline.get(key) or {}).get("minutes", 0)
        year_mins = entry["minutes"] - base_mins
        if year_mins <= 0:
            continue

        diffed[key] = {
            **entry,
            "minutes": year_mins,
            "playtime": _format_minutes(year_mins),
        }

    return diffed

def save_baseline(year=None):
    """Saves the current Exophase totals as a baseline JSON for next year's diff."""
    year = year or date.today().year
    data = load_exophase_playtime(year=None)
    out = BASE_DIR / f"exophase/exophase_baseline_{year}.json"
    atomic_write_text(out, json.dumps(data, indent=2))
    return out, len(data)
