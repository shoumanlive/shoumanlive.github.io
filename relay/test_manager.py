"""Offline, credential-free relay supervisor tests."""
import io
import json
import pathlib
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import relay_manager as mgr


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

    def test_local_binding_and_cors(self):
        source = pathlib.Path(mgr.__file__).read_text()
        self.assertIn('"127.0.0.1"', source)
        self.assertIn('"https://shoumanlive.com"', source)
        self.assertIn('self.send_error(404)', source)


if __name__ == "__main__":
    unittest.main()
