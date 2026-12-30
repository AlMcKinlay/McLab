import base64
import hashlib
import http.server
import json
import os
import secrets
import urllib.parse
import webbrowser
from pathlib import Path
import requests
from dotenv import load_dotenv
from utils import atomic_write_text

BASE_DIR = Path(__file__).parent
load_dotenv(BASE_DIR / ".env")

CLIENT_ID = os.environ["TRAKT_CLIENT_ID"]
REDIRECT_URI = "http://localhost:8765/callback"
TOKEN_FILE = BASE_DIR / "trakt_token.json"

# 1. Generate PKCE verifier + challenge
code_verifier = secrets.token_urlsafe(64)
code_challenge = (
    base64.urlsafe_b64encode(hashlib.sha256(code_verifier.encode()).digest())
    .rstrip(b"=")
    .decode()
)

auth_url = (
    "https://trakt.tv/oauth/authorize?"
    + urllib.parse.urlencode(
        {
            "response_type": "code",
            "client_id": CLIENT_ID,
            "redirect_uri": REDIRECT_URI,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
        }
    )
)

auth_code = None


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        global auth_code
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        auth_code = qs.get("code", [None])[0]
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Authorized! You can close this tab.")

    def log_message(self, format, *args):
        pass


server = http.server.HTTPServer(("localhost", 8765), Handler)
print(f"Opening browser to authorize...\n{auth_url}\n")
webbrowser.open(auth_url)

# Wait for the single callback request
server.handle_request()
server.server_close()

if not auth_code:
    raise SystemExit("Did not receive authorization code.")

# 2. Exchange code for token (no client_secret needed with PKCE)
r = requests.post(
    "https://api.trakt.tv/oauth/token",
    json={
        "code": auth_code,
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "grant_type": "authorization_code",
        "code_verifier": code_verifier,
    },
    timeout=15,
)
r.raise_for_status()
atomic_write_text(TOKEN_FILE, json.dumps(r.json(), indent=2))
print(f"Done! Saved token to {TOKEN_FILE.name}")
