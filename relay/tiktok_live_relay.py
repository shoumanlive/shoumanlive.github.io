#!/usr/bin/env python3
"""Public TikTok LIVE -> local HLS, for an operator-run Shouman Live test.

Only the public Mustafa live URL is used; no account login, cookies, DRM
circumvention, proxy rotation, or other access-control bypass. This script does
NOT change the website or server configuration and does NOT publish a stream.
Run it only for a broadcast you are authorized to re-stream.

Prerequisites on Oracle: Python 3.9+, current yt-dlp CLI, ffmpeg.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import shutil
import subprocess
import sys
import time
import urllib.request
from urllib.parse import urlsplit

TIKTOK = "https://www.tiktok.com/@mustafa.shouman8/live"
# Same public lookup the existing live alert already uses. No login or cookies.
ROOM_API = ("https://www.tiktok.com/api-live/user/room/?aid=1988&app_name=tiktok_web"
            "&app_language=en&uniqueId=mustafa.shouman8&sourceType=54")
# TikTok may also offer H.265, which many browsers cannot play in HLS/TS.
# FLV first: on the 2026-12-23 live TikTok's HLS address returned 504 while FLV worked.
H264_ONLY = ("b[ext=flv][vcodec^=h264][format_id!$=ao]/b[ext=flv][vcodec^=avc][format_id!$=ao]"
             "/b[vcodec^=h264][format_id!$=ao]/b[vcodec^=avc][format_id!$=ao]")


def require_tools() -> None:
    for tool in ("yt-dlp", "ffmpeg"):
        if shutil.which(tool) is None:
            raise RuntimeError(f"Missing required command: {tool}")


def safe_https(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    u = urlsplit(value.strip())
    if u.scheme == "https" and u.hostname and not u.username and not u.password:
        return value.strip()
    return None


def h264_from_room(data: dict) -> str | None:
    """Pick the H.264 rendition from TikTok's public room response, if live."""
    room = ((data.get("data") or {}).get("liveRoom") or {})
    if room.get("status") != 2:
        return None
    try:
        streams = json.loads(room["streamData"]["pull_data"]["stream_data"])["data"]
    except (KeyError, TypeError, ValueError):
        return None
    for name in ("hd", "origin", "uhd", "sd", "ld"):
        main = (streams.get(name) or {}).get("main") or {}
        try:
            codec = str(json.loads(main.get("sdk_params") or "{}").get("VCodec", ""))
        except ValueError:
            continue
        if codec.lower() in {"h264", "avc"}:
            url = safe_https(main.get("flv")) or safe_https(main.get("hls"))
            if url:
                return url
    return None


def from_yt_dlp() -> str | None:
    try:
        result = subprocess.run(
            ["yt-dlp", "--no-playlist", "--no-warnings", "--get-url", "-f", H264_ONLY, TIKTOK],
            text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            timeout=45, check=False,
        )
    except subprocess.TimeoutExpired:
        print("TikTok public live lookup timed out.", file=sys.stderr)
        return None
    if result.returncode != 0:
        print("yt-dlp found no public H.264 live: " + result.stderr.strip()[-250:],
              file=sys.stderr)
        return None
    return next((u for u in map(safe_https, result.stdout.splitlines()) if u), None)


def from_room_api() -> str | None:
    request = urllib.request.Request(ROOM_API, headers={
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Referer": TIKTOK})
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return h264_from_room(json.load(response))
    except (OSError, ValueError, AttributeError) as exc:
        print(f"Public room lookup failed: {type(exc).__name__}", file=sys.stderr)
        return None


def get_public_stream_url() -> str | None:
    """Find a publicly available H.264 live URL, without credentials."""
    return from_yt_dlp() or from_room_api()


def clean_hls(output: pathlib.Path) -> None:
    output.mkdir(parents=True, exist_ok=True)
    for item in output.glob("segment_*.ts"):
        item.unlink(missing_ok=True)
    (output / "index.m3u8").unlink(missing_ok=True)
    (output / "index.m3u8.tmp").unlink(missing_ok=True)


def run_sample(source: str, output: pathlib.Path, seconds: int) -> int:
    """Remux to HLS, using stream copy to avoid transcoding/CPU surprises."""
    clean_hls(output)
    command = [
        "ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "warning",
        "-rw_timeout", "15000000", "-i", source,
        "-map", "0:v:0?", "-map", "0:a:0?", "-c", "copy",
        "-f", "hls", "-hls_time", "3", "-hls_list_size", "5",
        "-hls_flags", "delete_segments+omit_endlist+program_date_time+temp_file",
        "-hls_segment_filename", str(output / "segment_%05d.ts"),
        str(output / "index.m3u8"),
    ]
    process = subprocess.Popen(command)
    print(f"Local test started (PID {process.pid}); maximum {seconds} seconds.")
    print(f"Private manifest path: {output / 'index.m3u8'}")
    try:
        return process.wait(timeout=seconds)
    except subprocess.TimeoutExpired:
        print("Test duration reached; stopping ffmpeg.")
        process.terminate()
        try:
            process.wait(timeout=8)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        return 0
    finally:
        # Never leave a stale live playlist online after the relay stops.
        clean_hls(output)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--probe", action="store_true",
                        help="Only check public live availability (default).")
    parser.add_argument("--test", action="store_true",
                        help="Run a short LOCAL HLS relay; does not serve it publicly.")
    parser.add_argument("--seconds", type=int, default=90,
                        help="Maximum sample duration, 10-300 seconds (default: 90).")
    parser.add_argument("--output", type=pathlib.Path, default=pathlib.Path("./hls-test"),
                        help="Local output folder; use a nonpublic directory.")
    args = parser.parse_args()
    require_tools()
    if not 10 <= args.seconds <= 300:
        parser.error("--seconds must be between 10 and 300")
    source = get_public_stream_url()
    if not source:
        print("No accessible PUBLIC TikTok LIVE right now. Existing website fallback remains.")
        return 2
    print("Public live extraction succeeded (source URL intentionally not logged).")
    if args.test:
        return run_sample(source, args.output.resolve(), args.seconds)
    print("Probe only. No video was downloaded, streamed, or served.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, RuntimeError) as exc:
        print(f"Relay prerequisite failure: {exc}", file=sys.stderr)
        sys.exit(1)
