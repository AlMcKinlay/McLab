from datetime import date, datetime
from pathlib import Path
import json
import os
import re
import time
import requests
from bs4 import BeautifulSoup
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
CACHE_FILE = BASE_DIR / "books_cache.json"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) "
    "Gecko/20100101 Firefox/162.0"
)
# Matches "Finished 12 Oct 2026" or "Finished October 12, 2026" etc.
DATE_PATTERNS = [
    (re.compile(r"Finished\s+(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})"), ("%d %b %Y", "%d %B %Y")),
    (re.compile(r"Finished\s+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})"), ("%b %d, %Y", "%B %d, %Y", "%b %d %Y", "%B %d %Y")),
]


def _load_cache():
    if CACHE_FILE.exists():
        try:
            return json.loads(CACHE_FILE.read_text())
        except json.JSONDecodeError:
            return {}
    return {}


def _save_cache(cache):
    atomic_write_text(CACHE_FILE, json.dumps(cache, indent=2))


def _parse_finished_date(text: str) -> str | None:
    for pattern, formats in DATE_PATTERNS:
        m = pattern.search(text)
        if not m:
            continue
        raw = m.group(1)
        for fmt in formats:
            try:
                return datetime.strptime(raw, fmt).date().isoformat()
            except ValueError:
                continue
    return None


def _scrape_books(username, cookie, target_year):
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-GB,en;q=0.9,en-US;q=0.8",
        "Cookie": cookie,
    }

    entries = []
    page = 1

    while True:
        url = f"https://app.thestorygraph.com/books-read/{username}"
        r = requests.get(
            url,
            headers=headers,
            params={"year": target_year, "page": page},
            timeout=15,
        )
        if r.status_code == 403:
            raise RuntimeError(
                "StoryGraph returned 403 (cookie expired or blocked by Cloudflare). "
                "Refresh it with update_storygraph_cookie.py."
            )
        r.raise_for_status()

        lower_html = r.text.lower()
        if (
            "cf-challenge" in lower_html
            or "just a moment" in lower_html
            or "/users/sign_in" in r.url
            or 'action="/users/sign_in"' in lower_html
        ):
            raise RuntimeError(
                "StoryGraph cookie expired or hit Cloudflare. "
                "Refresh it with update_storygraph_cookie.py."
            )

        soup = BeautifulSoup(r.text, "html.parser")
        panes = soup.find_all("div", class_="book-pane")
        if not panes:
            break

        page_count = 0
        for pane in panes:
            book_id = pane.get("data-book-id")
            title_el = pane.select_one(".book-title-author-and-series h3 a")
            title = title_el.get_text(strip=True) if title_el else None
            if not title:
                continue

            img = pane.select_one(".book-cover img")
            image_url = img.get("src") if img else None

            finished_date = _parse_finished_date(pane.get_text(" ", strip=True))
            if finished_date is None:
                print(f"  [books] Warning: could not parse finished date for '{title}'")
            elif not finished_date.startswith(str(target_year)):
                continue

            entries.append({
                "id": book_id or title.lower(),
                "title": title,
                "date": finished_date or f"{target_year}-01-01",
                "image": image_url,
            })
            page_count += 1

        next_link = soup.select_one("a[rel='next'], a.next_page, .pagination a[aria-label='Next']")
        if not next_link or page_count == 0:
            break

        page += 1
        time.sleep(0.5)

    return entries


def sync():
    username = os.getenv("STORYGRAPH_USERNAME", "thescotbot")
    cookie = os.environ["STORYGRAPH_COOKIE"]
    ha_url = os.environ["HA_URL"]
    webhook_id = os.getenv("STORYGRAPH_WEBHOOK_ID", "storygraph_books_update")
    today = date.today()

    cache = _load_cache()
    scraped = _scrape_books(username, cookie, today.year)

    for item in scraped:
        cache[item["id"]] = item

    _save_cache(cache)

    ytd = sorted(
        [b for b in cache.values() if b["date"].startswith(str(today.year))],
        key=lambda b: b["date"],
        reverse=True,
    )

    payload = {
        "state": len(ytd),
        "ytd_read": len(ytd),
        "books_breakdown": [
            {
                "name": b["title"],
                "date": b["date"],
                "image": b["image"],
            }
            for b in ytd
        ],
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }

    requests.post(
        f"{ha_url}/api/webhook/{webhook_id}", json=payload, timeout=10
    ).raise_for_status()
    return (
        f"{len(ytd)} read YTD",
        {"read": len(ytd)},
    )
