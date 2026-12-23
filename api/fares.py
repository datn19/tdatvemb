import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlsplit

from airfare.search import enabled, search
from airfare.service import get_fares
from airfare.source import now_vn


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        args = parse_qs(urlsplit(self.path).query, keep_blank_values=True)
        lookup = "depart" in args
        if lookup:
            payload = search(args.get("dest", [""])[0], args["depart"][0], now_vn())
        else:
            payload = {**get_fares(), "googleSearch": enabled()}
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
        self.send_response(
            {"not_configured": 503, "invalid": 400, "unavailable": 502}.get(
                payload.get("error"), 200
            )
        )
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if lookup:
            if payload.get("error"):
                self.send_header("Cache-Control", "no-store")
            else:
                age = now_vn() - datetime.fromisoformat(payload["at"])
                ttl = max(1, min(900, 3600 - int(age.total_seconds())))
                self.send_header("Cache-Control", f"public, max-age={ttl}")
            self.end_headers()
            self.wfile.write(body)
            return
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
