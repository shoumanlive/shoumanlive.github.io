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
import pathlib
import shutil
import subprocess
import sys
import time
from urllib.parse import urlsplit

TIKTOK = "https://www.tiktok.com/@mustafa.shouman8/live"


def require_tools() -> None:
    for tool in ("yt-dlp", "ffmpeg"):
        if shutil.which(tool) is None:
            raise RuntimeError(f"Missing required command: {tool}")


def get_public_stream_url() -> str | None:
    """Ask yt-dlp for a publicly available live URL, without credentials."""
    try:
        result = subprocess.run(
            ["yt-dlp", "--no-playlist", "--no-warnings", "--get-url", "-f", "best", TIKTOK],
            text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            timeout=45, check=False,
        )
    except subprocess.TimeoutExpired:
        print("TikTok public live lookup timed out.", file=sys.stderr)
        return None
    if result.returncode != 0:
        print("TikTok live unavailable or publicly inaccessible: "
              + result.stderr.strip()[-250:], file=sys.stderr)
        return None
    for line in result.stdout.splitlines():
        candidate = line.strip()
        u = urlsplit(candidate)
        if u.scheme == "https" and u.hostname and not u.username and not u.password:
            return candidate
    return None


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
