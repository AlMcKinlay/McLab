from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path
import json
import os
import re
import time
import requests
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
CACHE_FILE = BASE_DIR / "covers_cache.json"
CV_HEADERS = {"User-Agent": "McLab-YIR-Tracker/1.0"}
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


def _query_db(db_id, headers, payload=None):
    results = []
    body = dict(payload or {})
    while True:
        r = requests.post(
            f"https://api.notion.com/v1/databases/{db_id}/query",
            headers=headers,
            json=body,
            timeout=15,
        )
        r.raise_for_status()
        data = r.json()
        results.extend(data.get("results", []))
        if not data.get("has_more"):
            break
        body["start_cursor"] = data["next_cursor"]
    return results


def _fetch_comicvine_cover(series_title, api_key):
    if not api_key:
        return None

    year_match = re.search(r"\((\d{4})\)\s*$", series_title)
    target_year = year_match.group(1) if year_match else None
    clean_name = re.sub(r"\s*\(\d{4}\)\s*$", "", series_title).strip()
    clean_lower = clean_name.lower()

    try:
        r = requests.get(
            "https://comicvine.gamespot.com/api/search/",
            headers=CV_HEADERS,
            params={
                "api_key": api_key,
                "format": "json",
                "resources": "volume",
                "query": clean_name,
                "limit": 50,
                "field_list": "name,start_year,image,count_of_issues",
            },
            timeout=15,
        )
        r.raise_for_status()
        results = r.json().get("results", [])
    except Exception as e:
        print(f"  [comics] Comic Vine lookup failed for '{series_title}': {e}")
        return _LOOKUP_FAILED

    if not results:
        return None

    def score(item):
        name = (item.get("name") or "").strip().lower()
        year = str(item.get("start_year") or "")
        year_int = int(year) if year.isdigit() else 0
        exact_name = name == clean_lower
        starts_with = name.startswith(clean_lower)
        exact_year = (year == target_year) if target_year else False

        return (
            1 if (exact_name and exact_year) else 0,
            1 if exact_year else 0,
            1 if exact_name else 0,
            1 if starts_with else 0,
            year_int if not target_year else 0,
            item.get("count_of_issues") or 0,
        )

    chosen = max(results, key=score)
    image = chosen.get("image") or {}
    return image.get("small_url") or image.get("thumb_url") or None


def sync():
    notion_token = os.environ["NOTION_TOKEN"]
    issues_db_id = os.environ["ISSUES_DB_ID"]
    series_db_id = os.environ["SERIES_DB_ID"]
    cv_api_key = os.getenv("COMICVINE_API_KEY", "")
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("COMICS_WEBHOOK_ID", "notion_comics_update")

    notion_headers = {
        "Authorization": f"Bearer {notion_token}",
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
    }

    today = date.today()
    year_start = date(today.year, 1, 1)
    yesterday = today - timedelta(days=1)
    week_ago = today - timedelta(days=6)

    issues = _query_db(
        issues_db_id,
        notion_headers,
        {"filter": {"property": "Read", "date": {"on_or_after": year_start.isoformat()}}},
    )

    today_count = 0
    yesterday_count = 0
    week_count = 0
    today_titles = []
    ytd_series_counts = Counter()

    for page in issues:
        props = page.get("properties", {})
        date_start = (props.get("Read", {}).get("date") or {}).get("start", "")
        issue_date = date_start[:10]
        if not issue_date:
            continue

        issue_num = "".join(t.get("plain_text", "") for t in props.get("#", {}).get("title", []))

        if issue_date >= week_ago.isoformat():
            week_count += 1
        if issue_date == today.isoformat():
            today_count += 1
            today_titles.append(f"#{issue_num}")
        elif issue_date == yesterday.isoformat():
            yesterday_count += 1

        for rel in props.get("Comic Series", {}).get("relation", []):
            ytd_series_counts[rel["id"]] += 1

    all_series = _query_db(series_db_id, notion_headers)
    active_series = []
    series_names = {}

    for s in all_series:
        s_props = s.get("properties", {})
        title_prop = next((v for v in s_props.values() if v.get("type") == "title"), {})
        title = "".join(t.get("plain_text", "") for t in title_prop.get("title", [])) or "Untitled"
        series_names[s["id"]] = title

        if not s_props.get("Archived", {}).get("checkbox", False):
            active_series.append(s)

    covers_cache = _load_cache()
    series_breakdown = []

    for sid, count in ytd_series_counts.most_common():
        name = series_names.get(sid, "Unknown Series")
        if sid not in covers_cache:
            print(f"  [comics] Fetching cover for: {name}")
            cover = _fetch_comicvine_cover(name, cv_api_key)
            if cover is not _LOOKUP_FAILED:
                covers_cache[sid] = cover
                _save_cache(covers_cache)
            time.sleep(1.0)
        series_breakdown.append({
            "name": name,
            "count": count,
            "image": covers_cache.get(sid),
        })

    payload = {
        "state": today_count,
        "today": today_count,
        "yesterday": yesterday_count,
        "this_week": week_count,
        "active_series": len(active_series),
        "today_issues": ", ".join(today_titles) if today_titles else "None yet",
        "ytd_issues": len(issues),
        "ytd_series": len(ytd_series_counts),
        "series_breakdown": series_breakdown,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }

    requests.post(f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10).raise_for_status()
    return (
        f"{len(series_breakdown)} series, {len(issues)} issues",
        {"issues": len(issues), "series": len(ytd_series_counts)},
    )
