import re
import sys
from pathlib import Path

BASE_DIR = Path(__file__).parent
ENV_FILE = BASE_DIR / ".env"


def extract_cookie(curl_text: str) -> str | None:
    match = re.search(r"""-H\s+['"]cookie:\s*([^'"]+)['"]""", curl_text, re.IGNORECASE)
    if match:
        return match.group(1).strip()
    match = re.search(r"""(?:-b|--cookie)\s+['"]([^'"]+)['"]""", curl_text)
    return match.group(1).strip() if match else None


def update_env(cookie: str):
    lines = ENV_FILE.read_text().splitlines() if ENV_FILE.exists() else []
    new_line = f'STORYGRAPH_COOKIE="{cookie}"'
    updated = False

    for i, line in enumerate(lines):
        if line.startswith("STORYGRAPH_COOKIE="):
            lines[i] = new_line
            updated = True
            break

    if not updated:
        lines.append(new_line)

    ENV_FILE.write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    if sys.stdin.isatty():
        print("Paste your StoryGraph curl command, then press Enter and Ctrl+D:")
    cookie = extract_cookie(sys.stdin.read())
    if not cookie:
        print("Error: Could not find a Cookie header in that curl command.")
        sys.exit(1)

    update_env(cookie)
    print(f"Updated STORYGRAPH_COOKIE in {ENV_FILE.name} ({len(cookie)} chars).")
