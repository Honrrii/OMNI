"""Serve only demo and Three.js assets on loopback, not the checkout."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
PREFIX = "/examples/rover-wheel/"
ASSETS = {PREFIX + name for name in ("index.html", "style.css", "assembly.mjs", "viewer.mjs")}
THREE = ROOT / "frontend/node_modules/three"
THREE_JS = "/frontend/node_modules/three/"


class PreviewHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        relative = unquote(urlsplit(self.path).path)
        if relative == PREFIX:
            relative += "index.html"
        if relative in ASSETS:
            asset = ROOT / relative.lstrip("/")
        elif relative.startswith(THREE_JS):
            folder = THREE.resolve()
            asset = (THREE / relative.removeprefix(THREE_JS)).resolve()
            if not asset.is_relative_to(folder) or asset.suffix != ".js":
                self.send_error(404)
                return None
        else:
            self.send_error(404)
            return None
        if not asset.is_file():
            self.send_error(404)
            return None
        self.path = "/" + asset.relative_to(ROOT).as_posix()
        return super().send_head()


if __name__ == "__main__":
    if not (THREE / "build/three.module.js").is_file():
        raise SystemExit("Install the frontend dependencies first: npm --prefix frontend ci")
    with ThreadingHTTPServer(("127.0.0.1", 8096), partial(PreviewHandler, directory=ROOT)) as server:
        print("Open http://127.0.0.1:8096/examples/rover-wheel/", flush=True)
        server.serve_forever()
