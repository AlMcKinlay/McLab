from datetime import date, datetime
from pathlib import Path
import json
import os
import re
import time
import requests
from bs4 import BeautifulSoup
import exophase
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
CACHE_FILE = BASE_DIR / "games_cache.json"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) "
    "Gecko/20100101 Firefox/162.0"
)
MONTH_RE = re.compile(
    r"^(January|February|March|April|May|June|July|August|September|October|November|December),?\s+(\d{4})$"
)


def _load_cache():
    if CACHE_FILE.exists():
        try:
            return json.loads(CACHE_FILE.read_text())
        except json.JSONDecodeError:
            return {}
    return {}


def _save_cache(cache):
    atomic_write_text(CACHE_FILE, json.dumps(cache, indent=2))


def _scrape_journal(username, cookie, target_year):
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-GB,en;q=0.9,en-US;q=0.8",
        "Cookie": cookie,
    }

    entries = []
    page = 1
    current_year = None
    current_month = None
    current_day = 1

    while True:
        url = f"https://backloggd.com/u/{username}/journal/dates/"
        r = requests.get(url, headers=headers, params={"page": page}, timeout=15)
        r.raise_for_status()

        # Catch Bunny Shield / Anubis / logged-out redirects
        if (
            "Making sure you're not a bot" in r.text
            or "bunny_shield" in r.text.lower()
            or len(r.text) < 10000
        ):
            raise RuntimeError(
                "Backloggd cookie expired or hit bot protection. "
                "Refresh it with update_backloggd_cookie.py."
            )

        soup = BeautifulSoup(r.text, "html.parser")
        page_games = 0

        for el in soup.find_all(["h1", "h2", "h3", "h4", "h5", "div"]):
            classes = el.get("class") or []

            if el.name in ("h1", "h2", "h3", "h4", "h5") or "journal-month" in classes:
                text = " ".join(el.get_text(" ", strip=True).split())
                m = MONTH_RE.match(text)
                if m:
                    current_month = m.group(1)
                    current_year = int(m.group(2))
                    current_day = 1
                continue

            if "game-name" not in classes:
                continue

            page_games += 1
            if current_year != target_year:
                continue

            game_title_text = el.get_text(" ", strip=True)
            row = el.parent
            while row and row.name == "div":
                row_text = row.get_text(" ", strip=True)
                non_title_text = row_text.replace(game_title_text, "", 1) if game_title_text else row_text
                if "Started" in non_title_text or "Finished" in non_title_text:
                    break
                row = row.parent

            if not row:
                continue

            row_text = row.get_text(" ", strip=True)
            non_title_text = row_text.replace(game_title_text, "", 1) if game_title_text else row_text
            if "Finished" in non_title_text:
                status = "Finished"
            elif "Started" in non_title_text:
                status = "Started"
            else:
                continue

            link = el.find("a", href=re.compile(r"^/games/"))
            title = link.get_text(strip=True) if link else None
            if not title:
                continue

            img = row.find("img", class_="card-img")
            image_url = img.get("src") if img else None

            outer_row = row.parent if row.parent and row.parent.name == "div" else row
            day_match = re.match(r"^\s*(\d{1,2})\b", outer_row.get_text(" ", strip=True))
            if day_match:
                current_day = int(day_match.group(1))

            try:
                date_str = (
                    datetime.strptime(
                        f"{current_year} {current_month} {current_day}", "%Y %B %d"
                    )
                    .date()
                    .isoformat()
                )
            except (ValueError, TypeError):
                date_str = f"{target_year}-01-01"

            entries.append(
                {
                    "title": title,
                    "status": status,
                    "date": date_str,
                    "image": image_url,
                }
            )

        if current_year is not None and current_year < target_year:
            break
        if page_games == 0 and page > 1:
            break
        has_next = soup.find("a", rel="next") or any(
            f"page={page + 1}" in (a.get("href") or "")
            for a in soup.select("nav.pagy a, .pagination a")
        )
        if not has_next:
            break

        page += 1
        time.sleep(0.5)

    return entries


def sync():
    username = os.getenv("BACKLOGGD_USERNAME", "TheScotBot")
    cookie = os.environ["BACKLOGGD_COOKIE"]
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("BACKLOGGD_WEBHOOK_ID", "backloggd_games_update")
    today = date.today()
    exo = exophase.load_exophase_playtime_for_year(today.year)

    cache = _load_cache()
    scraped = _scrape_journal(username, cookie, today.year)

    for item in scraped:
        key = f"{item['date']}|{item['title'].lower()}|{item['status']}"
        cache[key] = item

    _save_cache(cache)

    ytd = sorted(
        [g for g in cache.values() if g["date"].startswith(str(today.year))],
        key=lambda g: g["date"],
        reverse=True,
    )
    started = list({g["title"].lower(): g for g in ytd if g["status"] == "Started"}.values())
    finished = list({g["title"].lower(): g for g in ytd if g["status"] == "Finished"}.values())

    # Deduplicate for display: prefer Finished over Started
    display_map = {}
    for g in ytd:
        title_key = g["title"].lower()
        existing = display_map.get(title_key)
        if not existing or (existing["status"] != "Finished" and g["status"] == "Finished"):
            display_map[title_key] = g

    display_list = sorted(display_map.values(), key=lambda g: g["date"], reverse=True)

    games_breakdown = []
    for g in display_list:
        exo_entry = exo.get(exophase._norm(g["title"]))
        
        games_breakdown.append(
            {
                "name": g["title"],
                "status": g["status"],
                "date": g["date"],
                "image": g["image"],
                "minutes": exo_entry["minutes"] if exo_entry else 0,
                "playtime": exo_entry["playtime"] if exo_entry else None,
            }
        )

    payload = {
        "state": len(finished),
        "ytd_started": len(started),
        "ytd_finished": len(finished),
        "games_breakdown": games_breakdown,
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }


    requests.post(
        f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10
    ).raise_for_status()
    return (
        f"{len(started)} started, {len(finished)} finished YTD",
        {"started": len(started), "finished": len(finished)},
    )
