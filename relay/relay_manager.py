#!/usr/bin/env python3
"""Local-only public TikTok LIVE mirror supervisor.

Polls the EXISTING Shouman Live site-live signal. Only public LIVE data
for Mustafa can start the relay; no phone access, credentials or content
publishing changes are required. Serves HLS on loopback only.
Requires appropriate rights to rebroadcast the content.
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import pathlib
import signal
import subprocess
import threading
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit

from tiktok_live_relay import get_public_stream_url, require_tools

STATUS_URL = "https://n8n-150-136-33-164.sslip.io/webhook/site-live"
PUBLIC_ACCOUNT = "mustafa.shouman8"
POLL_SECONDS = 15
HTTP_TIMEOUT = 12
FFMPEG_TIMEOUT_MICROS = "15000000"
STALL_SECONDS = 25
# Visitors read this small file from the gateway, so a crowd never reaches n8n.
STATUS_FILE = "live.json"
STATUS_SECONDS = 5
STATUS_MAX_FAILURES = 6
# Oracle's free outbound traffic is 10 TB a month. Everything this server sends is
# counted, and video stops at 8 TB so the bill stays at zero. News is not affected.
MONTHLY_LIMIT_BYTES = 8 * 10**12
USAGE_FILE = "traffic.json"


def signal_is_public_tiktok_live() -> bool:
    request = urllib.request.Request(
        STATUS_URL + "?src=relay", headers={"Accept": "application/json", "User-Agent": "ShoumanLiveRelay/1.0"}
    )
    with urllib.request.urlopen(request, timeout=HTTP_TIMEOUT) as response:
        data = json.load(response)
    if not isinstance(data, dict) or data.get("live") is not True:
        return False
    if str(data.get("platform", "")).lower() != "tiktok":
        return False
    url = urlsplit(str(data.get("url", "")))
    return (
        url.scheme == "https" and url.hostname in {"tiktok.com", "www.tiktok.com"}
        and url.path.lower().startswith("/@" + PUBLIC_ACCOUNT + "/")
    )


class SafeHlsHandler(http.server.SimpleHTTPRequestHandler):
    """Only playlist and transport-stream segments from a dedicated directory."""
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".m3u8": "application/vnd.apple.mpegurl",
                      ".ts": "video/mp2t"}
    def do_GET(self):
        path = urlsplit(self.path).path
        if path != "/index.m3u8" and not (
            path.startswith("/segment_") and path.endswith(".ts")
            and path[9:-3].isdigit()
        ):
            self.send_error(404)
            return
        super().do_GET()

    def do_HEAD(self):
        path = urlsplit(self.path).path
        if path != "/index.m3u8" and not (
            path.startswith("/segment_") and path.endswith(".ts")
            and path[9:-3].isdigit()
        ):
            self.send_error(404)
            return
        super().do_HEAD()

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "https://shoumanlive.com")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, format, *args):
        # Don't log viewer details or URLs.
        return


def cleanup(out: pathlib.Path) -> None:
    # Withdraw the manifest first so new clients cannot discover old segments.
    (out / "index.m3u8").unlink(missing_ok=True)
    (out / "index.m3u8.tmp").unlink(missing_ok=True)
    for pattern in ("segment_*.ts", "segment_*.ts.tmp"):
        for path in out.glob(pattern):
            path.unlink(missing_ok=True)


def publish_status(out: pathlib.Path, video: bool = True) -> None:
    """Copy the live answer to a file. The ?src=relay form always reaches n8n."""
    request = urllib.request.Request(
        STATUS_URL + "?src=relay",
        headers={"Accept": "application/json", "User-Agent": "ShoumanLiveRelay/1.0"})
    with urllib.request.urlopen(request, timeout=HTTP_TIMEOUT) as response:
        data = json.loads(response.read(20000))
    if not isinstance(data, dict) or not isinstance(data.get("live"), bool):
        raise ValueError("Unexpected live status")
    if not video:
        data.pop("relay_hls_url", None)
    temporary = out / (STATUS_FILE + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    temporary.replace(out / STATUS_FILE)


def sent_bytes() -> int:
    """Bytes sent since boot on the interface that holds the default route."""
    for line in pathlib.Path("/proc/net/route").read_text().splitlines()[1:]:
        fields = line.split()
        if len(fields) > 2 and fields[1] == "00000000":
            return int(pathlib.Path(f"/sys/class/net/{fields[0]}/statistics/tx_bytes").read_text())
    raise OSError("No default route")


class TrafficBudget:
    """Counts this calendar month's outbound traffic (UTC) across restarts."""

    def __init__(self, folder: pathlib.Path) -> None:
        self.path = folder / USAGE_FILE
        self.spent = threading.Event()
        try:
            saved = json.loads(self.path.read_text())
            self.month, self.used, self.last = (
                str(saved["month"]), int(saved["used"]), int(saved["last"]))
        except (OSError, ValueError, KeyError, TypeError):
            self.month, self.used, self.last = "", 0, 0
        self.saved_at = 0.0

    def update(self, current: int, now: float) -> None:
        month = time.strftime("%Y-%m", time.gmtime(now))
        # The counter restarts at zero after a reboot.
        added = current - self.last if current >= self.last else current
        if month != self.month:
            self.month, self.used = month, 0
        self.used += added
        self.last = current
        if self.used >= MONTHLY_LIMIT_BYTES:
            self.spent.set()
        else:
            self.spent.clear()
        if now - self.saved_at >= 30:
            self.save(now)

    def save(self, now: float) -> None:
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(json.dumps(
            {"month": self.month, "used": self.used, "last": self.last}))
        temporary.replace(self.path)
        self.saved_at = now

    def check(self) -> None:
        try:
            self.update(sent_bytes(), time.time())
        except (OSError, ValueError, IndexError):
            # Never risk a bill: without a count there is no video.
            self.spent.set()


def withdraw_status(out: pathlib.Path) -> None:
    """Without the file the gateway asks n8n directly, exactly as before."""
    for name in (STATUS_FILE, STATUS_FILE + ".tmp"):
        (out / name).unlink(missing_ok=True)


def status_loop(out: pathlib.Path, stop_event: threading.Event, budget: TrafficBudget) -> None:
    failures = 0
    while not stop_event.is_set():
        budget.check()
        try:
            publish_status(out, video=not budget.spent.is_set())
            failures = 0
        except (OSError, ValueError, urllib.error.URLError):
            failures += 1
            if failures == STATUS_MAX_FAILURES:
                withdraw_status(out)
        stop_event.wait(STATUS_SECONDS)


def launch(stream: str, out: pathlib.Path) -> subprocess.Popen:
    cleanup(out)
    cmd = [
        "ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "quiet",
        "-rw_timeout", FFMPEG_TIMEOUT_MICROS, "-i", stream,
        "-map", "0:v:0?", "-map", "0:a:0?", "-c", "copy",
        "-f", "hls", "-hls_time", "2", "-hls_list_size", "6",
        "-hls_flags", "delete_segments+omit_endlist+program_date_time+temp_file",
        "-hls_segment_filename", str(out / "segment_%06d.ts"),
        str(out / "index.m3u8"),
    ]
    return subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def stalled(out: pathlib.Path, started: float) -> bool:
    """True when the playlist has not advanced recently."""
    try:
        last = (out / "index.m3u8").stat().st_mtime
    except FileNotFoundError:
        last = 0.0
    return time.time() - max(last, started) > STALL_SECONDS


def stop(proc: subprocess.Popen | None, out: pathlib.Path) -> None:
    if proc is not None and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=6)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
    cleanup(out)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=pathlib.Path, required=True,
                        help="Dedicated writable NONPUBLIC directory for HLS")
    parser.add_argument("--port", type=int, default=8765, help="Loopback port, default 8765")
    parser.add_argument("--cleanup-only", action="store_true",
                        help="Remove stale HLS files without starting a relay or requiring ffmpeg")
    args = parser.parse_args()
    out = args.output.resolve()
    if args.cleanup_only:
        if out.exists():
            cleanup(out)
            withdraw_status(out)
        return 0
    if not 1024 <= args.port <= 65535:
        parser.error("Port must be 1024-65535")
    out.mkdir(mode=0o700, parents=True, exist_ok=True)
    if not out.is_dir():
        raise SystemExit("Output must be a directory")
    # Caddy may serve this directory directly. Clear previous output before
    # checking dependencies, opening the local listener, or polling live status.
    cleanup(out)
    withdraw_status(out)
    require_tools()
    handler = functools.partial(SafeHlsHandler, directory=str(out))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    budget = TrafficBudget(out.parent)
    budget.check()
    stop_status = threading.Event()
    status_thread = threading.Thread(target=status_loop, args=(out, stop_status, budget), daemon=True)
    status_thread.start()

    stopping = False

    def request_stop(_signum, _frame):
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, request_stop)
    signal.signal(signal.SIGINT, request_stop)
    proc = None
    started = 0.0
    failures = 0
    offline = 0
    try:
        while not stopping:
            try:
                live = signal_is_public_tiktok_live()
                failures = 0
            except (ValueError, OSError, urllib.error.URLError, json.JSONDecodeError):
                # Preserve playback during a brief status endpoint outage.
                failures += 1
                live = proc is not None and proc.poll() is None and failures < 3
            if budget.spent.is_set():
                if proc is not None:
                    print("Free monthly traffic limit reached; video stopped.", flush=True)
                    stop(proc, out)
                    proc = None
                live = False
            if live:
                offline = 0
                if proc is None or proc.poll() is not None:
                    if proc is not None:
                        stop(proc, out)
                        proc = None
                    public_source = get_public_stream_url()
                    if public_source:
                        proc = launch(public_source, out)
                        started = time.time()
                        print("Public TikTok LIVE relay started on private loopback.", flush=True)
                    else:
                        cleanup(out)
            else:
                offline += 1
                if proc is not None and offline >= 2:
                    stop(proc, out)
                    proc = None
                    print("Relay stopped; no active TikTok LIVE signal.", flush=True)
            for _ in range(POLL_SECONDS):
                if stopping:
                    break
                time.sleep(1)
                if budget.spent.is_set() and proc is not None:
                    break
                if proc is not None and (proc.poll() is not None or stalled(out, started)):
                    # Remove a dead or frozen playlist at once, then look again.
                    stop(proc, out)
                    proc = None
                    print("Source interrupted; playlist cleared, retrying.", flush=True)
                    time.sleep(8)  # Never hammer the source when it keeps failing.
                    break
    finally:
        stop(proc, out)
        stop_status.set()
        status_thread.join(timeout=HTTP_TIMEOUT + 1)
        withdraw_status(out)
        server.shutdown()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
