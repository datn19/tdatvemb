import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler

from airfare.service import get_fares
from airfare.source import now_vn


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        payload = get_fares()
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "public, max-age=30, must-revalidate")
        lifetime = 900 if payload["mode"] == "live" else 120
        age = now_vn() - datetime.fromisoformat(payload["generated"])
        ttl = max(1, lifetime - int(age.total_seconds()))
        self.send_header(
            "Vercel-CDN-Cache-Control",
            f"public, s-maxage={ttl}, stale-while-revalidate=60",
        )
        self.end_headers()
        self.wfile.write(body)
