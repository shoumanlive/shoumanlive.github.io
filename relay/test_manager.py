"""Offline, credential-free relay supervisor tests."""
import io
import json
import pathlib
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import relay_manager as mgr
import tiktok_live_relay as src


class Response:
    def __init__(self, obj):
        self.raw = io.BytesIO(json.dumps(obj).encode("utf-8"))

    def __enter__(self):
        return self.raw

    def __exit__(self, *_args):
        self.raw.close()


class TestRelaySupervisor(unittest.TestCase):
    @patch.object(mgr.urllib.request, "urlopen")
    def test_valid_public_live_signal(self, urlopen):
        urlopen.return_value = Response({
            "live": True, "platform": "tiktok",
            "url": "https://www.tiktok.com/@mustafa.shouman8/live",
        })
        self.assertTrue(mgr.signal_is_public_tiktok_live())

    @patch.object(mgr.urllib.request, "urlopen")
    def test_other_broadcaster_rejected(self, urlopen):
        urlopen.return_value = Response({
            "live": True, "platform": "tiktok",
            "url": "https://www.tiktok.com/@otheraccount/live",
        })
        self.assertFalse(mgr.signal_is_public_tiktok_live())

    @patch.object(mgr.urllib.request, "urlopen")
    def test_offline_signal_does_not_start(self, urlopen):
        urlopen.return_value = Response({
            "live": False, "platform": "tiktok",
            "url": "https://www.tiktok.com/@mustafa.shouman8/live",
        })
        self.assertFalse(mgr.signal_is_public_tiktok_live())

    @patch.object(mgr.urllib.request, "urlopen")
    def test_facebook_does_not_start(self, urlopen):
        urlopen.return_value = Response({
            "live": True, "platform": "facebook",
            "url": "https://www.facebook.com/watch/live/?v=123",
        })
        self.assertFalse(mgr.signal_is_public_tiktok_live())

    def test_flv_is_tried_before_hls(self):
        choices = src.H264_ONLY.split("/")
        self.assertTrue(all("ext=flv" in c for c in choices[:2]))
        self.assertTrue(all("ao" in c for c in choices))

    def test_local_binding_and_cors(self):
        source = pathlib.Path(mgr.__file__).read_text()
        self.assertIn('"127.0.0.1"', source)
        self.assertIn('"https://shoumanlive.com"', source)
        self.assertIn('self.send_error(404)', source)

    def room(self, codec, status=2):
        stream = {"data": {"hd": {"main": {
            "flv": "https://cdn.example/x_hd.flv",
            "sdk_params": json.dumps({"VCodec": codec})}}}}
        return {"data": {"liveRoom": {"status": status, "streamData": {
            "pull_data": {"stream_data": json.dumps(stream)}}}}}

    def test_only_h264_and_only_while_live(self):
        self.assertEqual(src.h264_from_room(self.room("h264")), "https://cdn.example/x_hd.flv")
        self.assertIsNone(src.h264_from_room(self.room("h265")))
        self.assertIsNone(src.h264_from_room(self.room("h264", status=4)))
        self.assertIsNone(src.h264_from_room({}))

    def test_stalled_playlist_detected(self):
        import os, tempfile, time
        with tempfile.TemporaryDirectory() as folder:
            out = pathlib.Path(folder)
            now = time.time()
            self.assertFalse(mgr.stalled(out, now))
            self.assertTrue(mgr.stalled(out, now - 60))
            (out / "index.m3u8").write_text("x")
            self.assertFalse(mgr.stalled(out, now - 60))
            os.utime(out / "index.m3u8", (now - 60, now - 60))
            self.assertTrue(mgr.stalled(out, now - 90))


    def test_restart_clears_stale_files_before_dependencies_or_listener(self):
        with tempfile.TemporaryDirectory() as folder:
            out = pathlib.Path(folder)
            stale = ["index.m3u8", "index.m3u8.tmp", "segment_000001.ts", "segment_000002.ts.tmp"]
            for name in stale:
                (out / name).write_text("old")
            (out / "unrelated.txt").write_text("keep")
            def check_clean():
                self.assertTrue(all(not (out / name).exists() for name in stale))
                self.assertTrue((out / "unrelated.txt").exists())
                raise RuntimeError("ffmpeg missing")
            with patch.object(sys, "argv", ["relay_manager.py", "--output", folder]), \
                 patch.object(mgr, "require_tools", side_effect=check_clean), \
                 patch.object(mgr.http.server, "ThreadingHTTPServer") as server:
                with self.assertRaisesRegex(RuntimeError, "ffmpeg missing"):
                    mgr.main()
                server.assert_not_called()

    def test_cleanup_only_no_network_or_dependencies(self):
        with tempfile.TemporaryDirectory() as folder:
            out = pathlib.Path(folder)
            for name in ("index.m3u8", "segment_000000.ts", "segment_000001.ts.tmp"):
                (out / name).write_text("stale")
            with patch.object(sys, "argv", ["relay_manager.py", "--output", folder, "--cleanup-only"]), \
                 patch.object(mgr, "require_tools") as tools, \
                 patch.object(mgr.http.server, "ThreadingHTTPServer") as server:
                self.assertEqual(mgr.main(), 0)
                self.assertEqual(list(out.iterdir()), [])
                tools.assert_not_called()
                server.assert_not_called()


if __name__ == "__main__":
    unittest.main()
