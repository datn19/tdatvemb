import json
from http.server import BaseHTTPRequestHandler

from airfare.service import get_fares


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        payload = get_fares()
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "public, max-age=30, must-revalidate")
        ttl = 900 if payload["mode"] == "live" else 120
        self.send_header(
            "Vercel-CDN-Cache-Control",
            f"public, s-maxage={ttl}, stale-while-revalidate=60",
        )
        self.end_headers()
        self.wfile.write(body)
