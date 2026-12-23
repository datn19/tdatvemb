import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from api.fares import handler


class Local(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path == "/api/fares":
            return handler.do_GET(self)
        return super().do_GET()


if __name__ == "__main__":
    app = partial(Local, directory=str(Path(__file__).parent / "public"))
    ThreadingHTTPServer(
        ("0.0.0.0", int(os.getenv("PORT", "3000"))), app
    ).serve_forever()
