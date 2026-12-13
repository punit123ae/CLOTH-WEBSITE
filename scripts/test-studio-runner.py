"""Offline HTTP client regression tests; no real token or network access."""
import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import MagicMock, patch

spec = importlib.util.spec_from_file_location("runner", Path(__file__).with_name("studio-runner.py"))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class RunnerClientTests(unittest.TestCase):
    def test_identifies_application_without_weakening_authentication(self):
        with patch.object(runner.urllib.request, "build_opener") as build:
            opener = build.return_value
            response = MagicMock()
            response.read.return_value = b'{"job":null}'
            opener.open.return_value.__enter__.return_value = response
            call = runner.client({"origin": "https://store.example.test", "token": "a" * 64})
            self.assertEqual(call("claim"), {"job": None})
            request = opener.open.call_args.args[0]
            self.assertEqual(request.get_header("User-agent"), "FORM-FOUR-Studio-Runner/1.0")
            self.assertEqual(request.get_header("Authorization"), "Bearer " + "a" * 64)
            self.assertEqual(request.get_method(), "POST")
            self.assertEqual(json.loads(request.data), {})
            self.assertIsInstance(build.call_args.args[0], runner.NoRedirect)

    def test_insecure_origin_and_invalid_token_rejected(self):
        for config in ({"origin": "http://store.example.test", "token": "a" * 64},
                       {"origin": "https://store.example.test", "token": "invalid"}):
            with self.assertRaises(ValueError):
                runner.client(config)


if __name__ == "__main__":
    unittest.main()
