import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlsplit

from airfare.booking import timeline
from airfare.search import enabled, search
from airfare.service import get_fares
from airfare.source import now_vn


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        args = parse_qs(urlsplit(self.path).query, keep_blank_values=True)
        booking = "booking" in args
        lookup = "depart" in args and not booking
        if booking:
            try:
                payload = timeline(
                    get_fares(),
                    args.get("dest", [""])[0],
                    args.get("depart", [""])[0],
                    args.get("start", [None])[0],
                    args.get("end", [None])[0],
                )
            except (ValueError, TypeError):
                payload = {
                    "error": "invalid",
                    "message": "Ngày mua phải từ hôm nay đến trước ngày khởi hành.",
                }
        elif lookup:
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
        if lookup or payload.get("error"):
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
        if booking:
            self.send_header("Vercel-CDN-Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        age = now_vn() - datetime.fromisoformat(payload["generated"])
        now = now_vn()
        ttl = max(
            1,
            min(
                lifetime - int(age.total_seconds()),
                86400 - (now.hour * 3600 + now.minute * 60 + now.second),
            ),
        )
        self.send_header(
            "Vercel-CDN-Cache-Control",
            f"public, s-maxage={ttl}, stale-while-revalidate=60",
        )
        self.end_headers()
        self.wfile.write(body)
