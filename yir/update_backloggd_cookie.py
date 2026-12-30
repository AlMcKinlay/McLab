import re
import sys
from pathlib import Path

BASE_DIR = Path(__file__).parent
ENV_FILE = BASE_DIR / ".env"


def extract_cookie(curl_text: str) -> str | None:
    # Matches -H 'Cookie: ...' or -H "Cookie: ..." (case-insensitive)
    match = re.search(
        r"""-H\s+['"]cookie:\s*([^'"]+)['"]""",
        curl_text,
        re.IGNORECASE,
    )
    if match:
        return match.group(1).strip()

    # Fallback: -b '...' or --cookie '...'
    match = re.search(
        r"""(?:-b|--cookie)\s+['"]([^'"]+)['"]""",
        curl_text,
    )
    return match.group(1).strip() if match else None


def update_env(cookie: str):
    lines = ENV_FILE.read_text().splitlines() if ENV_FILE.exists() else []
    new_line = f'BACKLOGGD_COOKIE="{cookie}"'
    updated = False

    for i, line in enumerate(lines):
        if line.startswith("BACKLOGGD_COOKIE="):
            lines[i] = new_line
            updated = True
            break

    if not updated:
        lines.append(new_line)

    ENV_FILE.write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    if sys.stdin.isatty():
        print("Paste your curl command, then press Enter and Ctrl+D:")
    curl_input = sys.stdin.read()
    cookie = extract_cookie(curl_input)
    if not cookie:
        print("Error: Could not find a Cookie header in that curl command.")
        sys.exit(1)

    update_env(cookie)
    print(f"Updated BACKLOGGD_COOKIE in {ENV_FILE.name} ({len(cookie)} chars).")
