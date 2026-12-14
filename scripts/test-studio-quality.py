"""Input framing, checks, retries and command tests without model weights (Pillow, numpy)."""
import base64
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import MagicMock, patch

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
ASSETS = HERE.parent / "public" / "scene-demo"


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


quality = load("quality", "studio-quality.py")
engine = load("engine", "studio-engine.py")
runner = load("runner", "studio-runner.py")


def photo(path, name, size, height, colour=(240, 240, 240)):
    subject = Image.open(ASSETS / name).convert("RGBA")
    subject = subject.resize((round(subject.width * height / subject.height), height))
    canvas = Image.new("RGBA", size, colour + (255,))
    canvas.alpha_composite(subject, ((size[0] - subject.width) // 2, (size[1] - height) // 2))
    canvas.convert("RGB").save(path)


class InputTests(unittest.TestCase):
    def test_reference_fills_the_output_frame_and_garment_is_trimmed(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            photo(root / "m.png", "model-1.webp", (900, 900), 600)
            photo(root / "g.png", "shirt-3.webp", (1600, 1600), 600)
            self.assertEqual(quality.prepare_person(root / "m.png", root / "p.png", (512, 768)), "aligned")
            self.assertEqual(quality.prepare_garment(root / "g.png", root / "c.png", 768), "trimmed")
            person, cloth = Image.open(root / "p.png"), Image.open(root / "c.png")
            self.assertEqual(person.size, (512, 768))
            ink = np.abs(np.asarray(person, np.float32) - 240).sum(-1) > 20
            rows = np.flatnonzero(ink.sum(1) > 2)
            self.assertGreater((rows[-1] - rows[0]) / 768, .9)
            garment = np.abs(np.asarray(cloth, np.float32) - 240).sum(-1) > 20
            self.assertGreater(garment.mean(), .5)  # was 6% of the original frame

    def test_busy_reference_is_letterboxed_not_cropped(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            noise = np.random.default_rng(1).integers(0, 255, (400, 600, 3), np.uint8)
            Image.fromarray(noise).save(root / "m.png")
            self.assertEqual(quality.prepare_person(root / "m.png", root / "p.png", (384, 576)), "letterboxed")
            self.assertEqual(Image.open(root / "p.png").size, (384, 576))


class CheckTests(unittest.TestCase):
    def test_flags_blank_unchanged_recoloured_and_cropped_renders(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            photo(root / "m.png", "model-1.webp", (900, 900), 820)
            quality.prepare_person(root / "m.png", root / "p.png", (384, 576))
            before = np.asarray(Image.open(root / "p.png"), np.float32)
            body = np.abs(before - 240).sum(-1) > 20
            band = np.zeros_like(body)
            band[110:280] = True
            maroon, teal = (110, 30, 35), (20, 130, 140)
            Image.new("RGB", (200, 200), maroon).save(root / "g.png")

            def render(colour=None, shift=0):
                out = before.copy()
                if colour:
                    out[body & band] = colour
                if shift:
                    out = np.roll(out, shift, axis=0)
                    out[:shift] = 240
                Image.fromarray(out.astype(np.uint8)).save(root / "r.png")
                return quality.check(root / "p.png", root / "g.png", root / "r.png", "upper")
            self.assertEqual(render(maroon), [])
            self.assertIn("unchanged", render())
            self.assertIn("colour", render(teal))
            self.assertIn("framing", render(maroon, shift=120))
            Image.new("RGB", (384, 576), (0, 0, 0)).save(root / "r.png")
            self.assertEqual(quality.check(root / "p.png", root / "g.png", root / "r.png", "upper"), ["blank"])


class EngineSettingTests(unittest.TestCase):
    def test_only_advertised_memory_flags_are_used(self):
        self.assertEqual(engine.memory_options(frozenset(), True), [])
        old = frozenset({"--diffusion-fa", "--clip-on-cpu", "--vae-conv-direct", "--disable-auto-resize-ref-image"})
        self.assertEqual(engine.memory_options(old, False), ["--diffusion-fa"])
        self.assertEqual(len(engine.memory_options(old, True)), 4)
        self.assertEqual(engine.memory_options(frozenset({"--flash-attn"}), False), ["--flash-attn", "on"])


class RetryTests(unittest.TestCase):
    def run_job(self, plan, attempts=2):
        """plan: one entry per attempt: None crashes, a list is that render's issues."""
        with tempfile.TemporaryDirectory() as folder:
            log = Path(folder) / "log.txt"
            fake = Path(folder) / "engine.py"
            fake.write_text(f"""import json,os,sys
from PIL import Image
log={str(log)!r}
with open(log,'a') as f: f.write(os.environ['FORM_FOUR_SEED']+' '+os.environ['FORM_FOUR_SAFE']+'\\n')
step={plan!r}[len(open(log).readlines())-1]
if step is None: sys.exit(1)
out=sys.argv[sys.argv.index('--output')+1]
Image.new('RGB',(384,576),(len(step)*40+50,90,90)).save(out)
open(out+'.quality.json','w').write(json.dumps({{'issues':step}}))
""")
            call = MagicMock(side_effect=lambda action, data=None, image=False: (b"x", "image/png") if image else {})
            job = {"job": "a" * 48, "lease": "b" * 48, "gender": "male", "category": "upper",
                   "resolution": "384x576", "seed": 5}
            runner.process(call, fake, job, 120, None, attempts)
            action, data = call.call_args.args
            return action, data, log.read_text().split("\n")[:-1]

    def test_clean_render_is_not_retried(self):
        action, data, runs = self.run_job([[]])
        self.assertEqual((action, data["seed"], data["notes"], runs), ("complete", 5, [], ["5 0"]))

    def test_bad_render_gets_a_new_seed_and_the_best_is_uploaded(self):
        action, data, runs = self.run_job([["colour", "framing"], ["colour"]])
        self.assertEqual((data["seed"], data["notes"], runs), (6, ["colour"], ["5 0", "6 0"]))
        _, data, _ = self.run_job([["colour"], ["unchanged"]])
        self.assertEqual((data["seed"], data["notes"]), (5, ["colour"]))

    def test_crash_retries_the_same_seed_in_low_memory_mode(self):
        action, data, runs = self.run_job([None, []])
        self.assertEqual((action, data["notes"], runs), ("complete", ["low_memory"], ["5 0", "5 1"]))
        action, data, _ = self.run_job([None, None])
        self.assertEqual((action, data["reason"]), ("fail", "engine"))
        action, data, _ = self.run_job([["blank"], ["blank"]])
        self.assertEqual((action, data["reason"]), ("fail", "output"))


if __name__ == "__main__":
    unittest.main()
