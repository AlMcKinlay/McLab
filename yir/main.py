from pathlib import Path
from dotenv import load_dotenv
from notify import send_telegram
import comics
import games
import movies
import tv
import books
import youtube
import podcasts

load_dotenv(Path(__file__).parent / ".env")

MODULES = [
    ("comics", comics.sync),
    ("movies", movies.sync),
    ("tv", tv.sync),
    ("games", games.sync),
    ("books", books.sync),
    ("youtube", youtube.sync),
    ("podcasts", podcasts.sync),
]

if __name__ == "__main__":
    for name, fn in MODULES:
        try:
            result = fn()
            print(f"[{name}] Synced: {result}")
        except Exception as e:
            msg = f"YIR sync failed in [{name}]: {e}"
            print(msg)
            send_telegram(msg)
