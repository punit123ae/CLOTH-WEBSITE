import argparse
import base64
import json
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

MAX_IMAGE = 4_000_000
JOB_KEY = re.compile(r"[a-f0-9]{48}")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def client(config):
    origin = urllib.parse.urlsplit(config["origin"])
    if (origin.scheme != "https" or not origin.hostname or origin.username is not None
            or origin.path not in ("", "/") or origin.query or origin.fragment):
        raise ValueError("Set origin to the exact HTTPS storefront origin.")
    token = config["token"]
    if not re.fullmatch(r"[a-f0-9]{64}", token):
        raise ValueError("Set a 64-character lowercase hex runner token.")
    opener = urllib.request.build_opener(NoRedirect())

    def call(action, data=None, image=False):
        url = f"https://{origin.netloc}/api/studio-runner/{action}"
        request = urllib.request.Request(url, json.dumps(data or {}).encode(), {
            "Authorization": "Bearer " + token, "Content-Type": "application/json",
        }, method="POST")
        with opener.open(request, timeout=25) as response:
            limit = MAX_IMAGE if image else 8192
            payload = response.read(limit + 1)
            if not 0 < len(payload) <= limit:
                raise ValueError("Unexpected response size.")
            return (payload, response.headers.get_content_type()) if image else json.loads(payload)
    return call


def read_output(path):
    if not path.is_file() or path.is_symlink():
        return None
    with path.open("rb") as output:
        photo = output.read(MAX_IMAGE + 1)
    return photo if 12 < len(photo) <= MAX_IMAGE and photo.startswith(b"\x89PNG\r\n\x1a\n") else None


def process(call, engine, job, timeout):
    ticket = {"job": job["job"], "lease": job["lease"]}
    if (not all(isinstance(key, str) and JOB_KEY.fullmatch(key) for key in ticket.values())
            or job["gender"] not in ("male", "female")
            or job["category"] not in ("upper", "lower", "full", "footwear")):
        raise ValueError("Invalid job response.")
    extensions = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
    with tempfile.TemporaryDirectory(prefix="form-four-") as folder:
        work = Path(folder)
        inputs = []
        try:
            for purpose in ("model", "garment"):
                image, kind = call(purpose, ticket, image=True)
                path = work / (purpose + extensions[kind])
                path.write_bytes(image)
                inputs.append(str(path))
        except (OSError, ValueError, KeyError):
            call("fail", {**ticket, "reason": "input"})
            return
        output = work / "result.png"
        call("heartbeat", ticket)
        command = [sys.executable, "-I", str(engine), "--model", inputs[0], "--garment", inputs[1],
                   "--output", str(output), "--gender", job["gender"], "--category", job["category"]]
        try:
            with subprocess.Popen(command, cwd=work, stdin=subprocess.DEVNULL) as child:
                started = time.monotonic()
                try:
                    while child.poll() is None:
                        elapsed = time.monotonic() - started
                        if elapsed >= timeout:
                            break
                        try:
                            child.wait(timeout=min(60, timeout - elapsed))
                        except subprocess.TimeoutExpired:
                            call("heartbeat", ticket)
                finally:
                    if child.poll() is None:
                        child.kill()
                        child.wait()
                succeeded = child.returncode == 0
        except urllib.error.URLError:
            raise  # A lost lease or network error must not report a result.
        except OSError:
            succeeded = False
        if not succeeded:
            call("fail", {**ticket, "reason": "engine"})
            return
        photo = read_output(output)
        if photo is None:
            call("fail", {**ticket, "reason": "output"})
            return
        call("complete", {**ticket, "data": base64.b64encode(photo).decode("ascii")})


def main():
    parser = argparse.ArgumentParser(description="Form Four single-job local dressing runner")
    parser.add_argument("--config", required=True, type=Path)
    args = parser.parse_args()
    try:
        config = json.loads(args.config.read_text(encoding="utf-8-sig"))
        engine = Path(config["engine"])
        timeout = config.get("timeout_seconds", 1800)
        if (config.get("engine_verified") is not True or not engine.is_absolute()
                or engine.suffix.lower() != ".py" or not engine.is_file()):
            raise ValueError("Configure and verify a commercially licensed local Python adapter before claiming jobs.")
        if type(timeout) is not int or not 60 <= timeout <= 7200:
            raise ValueError("timeout_seconds must be an integer from 60 to 7200.")
        call = client(config)
    except (OSError, KeyError, ValueError, TypeError):
        parser.exit(2, "Runner configuration is missing or invalid; no jobs were claimed. Check setup in README.\n")
    while True:
        try:
            job = call("claim")["job"]
            if job is None:
                time.sleep(120)
            else:
                process(call, engine, job, timeout)
        except (OSError, KeyError, ValueError, TypeError) as error:
            print(f"Runner paused after {type(error).__name__}; retrying in two minutes.", file=sys.stderr, flush=True)
            time.sleep(120)


if __name__ == "__main__":
    main()
