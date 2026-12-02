"""Open the new dashboard on this computer with REAL data from the wearable, without flashing it.

    1. Join the Wi-Fi network VEYRA-01.
    2. python tools/run_dashboard.py            # opens http://localhost:8080
       python tools/run_dashboard.py --device http://192.168.4.1 --port 8080

It serves site/index.html and passes the four existing API calls to the device unchanged. Nothing is simulated or
stored: if the device does not answer, the dashboard says so. Only this computer can reach it (127.0.0.1).
No packages needed (Python 3.8+)."""
import argparse
import json
import os
import urllib.error
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site")
GET_API, POST_API = {"/api/state"}, {"/api/checkin", "/api/profile", "/api/time"}
TIMEOUT = 5                                                   # below the page's own 6 s
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))      # never through a system proxy


class H(BaseHTTPRequestHandler):
    device = ""

    def _send(self, code, body, ctype="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(body)
        except ConnectionError:
            pass

    def _file(self, code, name):
        with open(os.path.join(SITE, name), "rb") as f:
            self._send(code, f.read(), "text/html; charset=utf-8")

    def _forward(self, data=None):
        req = urllib.request.Request(self.device + self.path, data=data)
        if data is not None:
            req.add_header("Content-Type", "application/json")
        try:
            with OPENER.open(req, timeout=TIMEOUT) as r:
                self._send(r.status, r.read(), r.headers.get("Content-Type", "application/json"))
        except urllib.error.HTTPError as e:
            self._send(e.code, e.read())
        except (OSError, ValueError) as e:                    # not on the hotspot, off, timeout, cut-off reply
            self._send(504, json.dumps({"error": f"device did not answer: {e}"}).encode())

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            return self._file(200, "index.html")
        if self.path in GET_API:
            return self._forward()
        if self.path.startswith("/api/"):
            return self._send(404, b'{"error":"not found"}')
        self._file(404, "404.html")

    def do_POST(self):
        # JSON only: a page on another site cannot send that here without a CORS permission, which is never given
        if self.path not in POST_API or not (self.headers.get("Content-Type") or "").startswith("application/json"):
            return self._send(404, b'{"error":"not found"}')
        self._forward(self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 4096)))

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--device", default="http://192.168.4.1")
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--no-open", action="store_true")
    a = ap.parse_args()
    H.device = a.device.rstrip("/")
    srv = ThreadingHTTPServer(("127.0.0.1", a.port), H)
    try:
        with OPENER.open(H.device + "/api/state", timeout=TIMEOUT) as r:
            print(f"Device {json.load(r)['device']} is answering at {H.device}")
    except Exception as e:
        print(f"The device is not answering at {H.device} ({e}). Join the VEYRA-01 Wi-Fi; the page will connect by itself.")
    url = f"http://localhost:{a.port}/"
    print(f"Dashboard: {url}   (Ctrl+C to stop)")
    if not a.no_open:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
