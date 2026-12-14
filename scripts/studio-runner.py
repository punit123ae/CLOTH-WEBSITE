import argparse
import base64
import importlib.util
import json
import os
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
            "User-Agent": "FORM-FOUR-Studio-Runner/1.0",
        }, method="POST")
        with opener.open(request, timeout=25) as response:
            limit = MAX_IMAGE if image else 8192
            payload = response.read(limit + 1)
            if not 0 < len(payload) <= limit:
                raise ValueError("Unexpected response size.")
            return (payload, response.headers.get_content_type()) if image else json.loads(payload)
    return call


def read_output(path, resolution):
    if not path.is_file() or path.is_symlink():
        return None
    with path.open("rb") as output:
        photo = output.read(MAX_IMAGE + 1)
    if not (24 <= len(photo) <= MAX_IMAGE and photo.startswith(b"\x89PNG\r\n\x1a\n")):
        return None
    expected = tuple(map(int, resolution.split("x")))
    try:
        from PIL import Image
        from io import BytesIO
        with Image.open(BytesIO(photo)) as image:
            if image.format != "PNG" or image.size != expected:
                return None
            image.load()
    except (OSError, ValueError, ImportError):
        return None
    return photo


def cutout_candidate(output, resolution, settings):
    """Returns a transparent copy of the render, or None to keep the opaque render."""
    try:
        spec = importlib.util.spec_from_file_location("asset_pipeline", Path(__file__).with_name("asset-pipeline.py"))
        pipeline = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(pipeline)
        target = output.with_name("cutout.png")
        report = pipeline.process_file(output, target, "model", settings.get("model"),
                                       tuple(map(int, resolution.split("x"))))
    except Exception as error:  # the untouched render is still reviewable
        print(f"Transparency skipped; uploading the opaque render: {error}", flush=True)
        return None
    for warning in report["warnings"]:
        print("Cut-out warning: " + warning, flush=True)
    return read_output(target, resolution)


def process(call, engine, job, timeout, cutout=None):
    ticket = {"job": job["job"], "lease": job["lease"]}
    if (not all(isinstance(key, str) and JOB_KEY.fullmatch(key) for key in ticket.values())
            or job["gender"] not in ("male", "female")
            or job["category"] not in ("upper", "lower", "full", "footwear")
            or job.get("resolution") not in ("384x576", "512x768")
            or type(job.get("seed")) is not int or not 0 <= job["seed"] <= 2147483647):
        raise ValueError("Invalid job response.")
    extensions = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
    with tempfile.TemporaryDirectory(prefix="form-four-") as folder:
        work = Path(folder)
        inputs = []
        try:
            call("heartbeat", {**ticket, "stage": "preparing"})
            for purpose in ("model", "garment"):
                image, kind = call(purpose, ticket, image=True)
                if kind not in extensions:
                    raise ValueError("Unsupported image type from server.")
                path = work / (purpose + extensions[kind])
                path.write_bytes(image)
                inputs.append(str(path))
        except urllib.error.URLError:
            raise  # Network loss must leave the lease recoverable for the next runner cycle.
        except (OSError, ValueError, KeyError):
            call("fail", {**ticket, "reason": "input"})
            return
        output = work / "result.png"
        call("heartbeat", {**ticket, "stage": "rendering"})
        command = [sys.executable, "-I", str(engine), "--model", inputs[0], "--garment", inputs[1],
                   "--output", str(output), "--gender", job["gender"], "--category", job["category"]]
        print(f"Starting local job: {job['category']} {job['resolution']} seed {job['seed']}", flush=True)
        child_env = os.environ.copy()
        child_env.update({
            "FORM_FOUR_RESOLUTION": job["resolution"],
            "FORM_FOUR_SEED": str(job["seed"]),
            "FORM_FOUR_DRESSING_BRIEF": (
                "Replace only the requested garment on the supplied adult model. Preserve exact source garment "
                "colour, fabric texture, weave, print, pattern, buttons, pockets, collar, seams and stitching. "
                "Keep the model identity, face, body, pose, proportions, background, lighting and all unaffected "
                "clothing unchanged. Do not beautify, recolour, redesign, add accessories, or alter the scene. "
                "Use the garment image as the sole source of garment appearance."
            ),
        })
        try:
            with subprocess.Popen(command, cwd=work, stdin=subprocess.DEVNULL, env=child_env) as child:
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
                        if os.name == 'nt':
                            # Stop the native inference child as well as its Python adapter.
                            try:
                                subprocess.run([str(Path(os.environ.get('SystemRoot', r'C:\Windows')) / 'System32' / 'taskkill.exe'), '/PID', str(child.pid), '/T', '/F'], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15, check=False)
                            except (OSError, subprocess.SubprocessError):
                                pass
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
        photo = read_output(output, job['resolution'])
        if photo is None:
            call("fail", {**ticket, "reason": "output"})
            return
        if cutout is not None:
            call("heartbeat", ticket)
            photo = cutout_candidate(output, job["resolution"], cutout) or photo
        call("complete", {**ticket, "data": base64.b64encode(photo).decode("ascii")})
        print("Candidate uploaded for admin review.", flush=True)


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
        cutout = None
        if config.get("cutout", True) is not False:
            model = config.get("cutout_model")
            if model is not None and not (Path(model).is_absolute() and Path(model).is_file()):
                raise ValueError("cutout_model must be an existing absolute path.")
            cutout = {"model": model}
        call = client(config)
    except (OSError, KeyError, ValueError, TypeError):
        parser.exit(2, "Runner configuration is missing or invalid; no jobs were claimed. Check setup in README.\n")
    print("FORM FOUR runner started. Checking the queue every two minutes when idle.", flush=True)
    while True:
        try:
            job = call("claim")["job"]
            if job is None:
                time.sleep(120)
            else:
                process(call, engine, job, timeout, cutout)
        except urllib.error.HTTPError as error:
            print(f"Runner paused after HTTP {error.code}; retrying in two minutes.", file=sys.stderr, flush=True)
            time.sleep(120)
        except (OSError, KeyError, ValueError, TypeError) as error:
            print(f"Runner paused after {type(error).__name__}; retrying in two minutes.", file=sys.stderr, flush=True)
            time.sleep(120)


if __name__ == "__main__":
    main()
