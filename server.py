#!/usr/bin/env python3
"""Local-only OddsLink proxy. No dependencies; your API key stays server-side."""
import getpass
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = 8000
SPORTS = {"nba", "nfl", "nhl", "mlb", "ncaaf", "ncaab"}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

class Handler(BaseHTTPRequestHandler):
    def allowed_host(self):
        return self.headers.get("Host") in {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}

    def send_body(self, status, body, mime="application/json; charset=utf-8"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, result):
        self.send_body(status, json.dumps(result).encode())

    def do_GET(self):
        if not self.allowed_host():
            self.send_json(403, {"error": "Invalid local host."})
            return
        path = urllib.parse.urlsplit(self.path).path
        files = {
            "/": ("index.html", "text/html; charset=utf-8"),
            "/index.html": ("index.html", "text/html; charset=utf-8"),
            "/css/style.css": ("css/style.css", "text/css; charset=utf-8"),
            "/js/app.js": ("js/app.js", "application/javascript; charset=utf-8"),
            "/assets/demo-data.js": ("assets/demo-data.js", "application/javascript; charset=utf-8"),
        }
        if path not in files:
            self.send_json(404, {"error": "Not found"})
            return
        name, mime = files[path]
        self.send_body(200, (ROOT / name).read_bytes(), mime)

    def do_POST(self):
        if self.path != "/api/odds":
            self.send_json(404, {"error": "Not found"})
            return
        allowed_origins = {f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"}
        if not self.allowed_host() or self.headers.get("Origin") not in allowed_origins:
            self.send_json(403, {"error": "Local origin required"})
            return
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            self.send_json(400, {"error": "JSON request required"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 1024:
                raise ValueError()
            body = json.loads(self.rfile.read(length))
            sport = body["sport"]
            if sport not in SPORTS:
                raise ValueError()
        except (ValueError, KeyError, TypeError):
            self.send_json(400, {"error": "Invalid sport request"})
            return
        if not API_KEY:
            self.send_json(400, {"error": "No API key supplied. Restart server.py and enter your OddsLink key."})
            return
        params = urllib.parse.urlencode({"markets": "h2h,spreads,totals", "oddsFormat": "decimal"})
        url = f"https://oddslink.app/v1/sports/{sport}/odds?{params}"
        req = urllib.request.Request(url, headers={"X-API-Key": API_KEY, "Accept": "application/json"})
        try:
            with urllib.request.build_opener(NoRedirect()).open(req, timeout=25) as res:
                data = json.load(res)
            if not isinstance(data, list):
                raise ValueError("Unexpected response")
            self.send_json(200, {"data": data})
        except urllib.error.HTTPError as e:
            self.send_json(e.code, {"error": f"OddsLink returned HTTP {e.code}. Check key, quota and plan access."})
        except (urllib.error.URLError, TimeoutError, ValueError):
            self.send_json(502, {"error": "Unable to retrieve valid data from OddsLink."})

if __name__ == "__main__":
    API_KEY = os.environ.get("ODDSLINK_API_KEY") or getpass.getpass("Paste your OddsLink API key (Enter for demo only): ").strip()
    print(f"Open http://127.0.0.1:{PORT} in your browser. Ctrl+C to stop.")
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
