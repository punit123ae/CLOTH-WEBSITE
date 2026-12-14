"""Real image tests, no model weights: python scripts/test-asset-pipeline.py (needs Pillow and numpy)."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import MagicMock

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
ASSETS = HERE.parent / "public" / "scene-demo"


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


ap = load("asset_pipeline", "asset-pipeline.py")
runner = load("runner", "studio-runner.py")
BACKDROP = (240, 240, 240, 255)


def on_backdrop(name, pad=60, backdrop=BACKDROP):
    subject = Image.open(ASSETS / name).convert("RGBA")
    canvas = Image.new("RGBA", (subject.width + 2 * pad, subject.height + 2 * pad), backdrop)
    canvas.alpha_composite(subject, (pad, pad))
    truth = np.zeros((canvas.height, canvas.width), np.float32)
    truth[pad:pad + subject.height, pad:pad + subject.width] = np.asarray(subject)[..., 3] / 255
    return np.array(canvas), truth


def shape(background=BACKDROP, colour=(40, 70, 110, 255), size=(300, 400)):
    image = Image.new("RGBA", size, background)
    ImageDraw.Draw(image).rectangle([90, 80, 209, 319], fill=colour)
    return np.array(image)


class PipelineTests(unittest.TestCase):
    def test_real_garment_and_model_match_their_true_alpha(self):
        for name, kind in (("shirt-3.webp", "garment"), ("trouser-1.webp", "garment"), ("model-1.webp", "model")):
            rgba, truth = on_backdrop(name)
            alpha, backdrop, _ = ap.plain_alpha(rgba[..., :3].astype(np.float32))
            colour, alpha = ap.clean_edges(rgba[..., :3].astype(np.float32), ap.drop_specks(alpha, kind), backdrop)
            overlap = ((alpha > .5) & (truth > .5)).sum() / ((alpha > .5) | (truth > .5)).sum()
            self.assertGreater(overlap, .98, name)
            core = ~ap.grow(truth < .97, 6) & (alpha == 1)
            self.assertGreater(core.sum(), 1000)
            np.testing.assert_array_equal(colour[core], rgba[..., :3][core])  # fabric untouched
            self.assertTrue(((alpha > 0) & (alpha < 1)).any(), "edge is anti-aliased")

    def test_trim_and_alignment_are_consistent(self):
        for pad in (20, 150):
            image, report = ap.cut(on_backdrop("model-1.webp", pad)[0], "model", canvas=(384, 576))
            box = image.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
            self.assertEqual(image.size, (384, 576))
            self.assertAlmostEqual(box[3], 576 * .98, delta=2)
            self.assertAlmostEqual((box[0] + box[2]) / 2, 192, delta=2)
            self.assertAlmostEqual(box[3] - box[1], 576 * .95, delta=3)
            self.assertGreater(report["transparent"], .5)

    def test_existing_transparency_is_kept_not_resegmented(self):
        rgba = shape(background=(0, 0, 0, 0))
        image, report = ap.cut(rgba, "garment", canvas=(133, 267))
        self.assertEqual(report["method"], "existing")
        pixels = np.asarray(image)
        self.assertEqual((pixels[2, 2, 3], pixels[133, 66, 3]), (0, 255))
        self.assertEqual(tuple(pixels[133, 66, :3]), (40, 70, 110))

    def test_refuses_to_fake_transparency(self):
        checker = np.zeros((128, 128, 4), np.uint8)
        yy, xx = np.mgrid[0:128, 0:128]
        checker[..., :3] = np.where(((xx // 16 + yy // 16) % 2)[..., None], 255, 225)
        checker[..., 3] = 255
        checker[32:96, 32:96, :3] = (90, 100, 110)
        busy = np.random.default_rng(3).integers(0, 255, (200, 200, 4), dtype=np.uint8)
        busy[..., 3] = 255
        white_on_white = shape(colour=(228, 228, 228, 255))
        empty = np.full((200, 200, 4), 240, np.uint8)
        for case, message in ((checker, "checkerboard"), (busy, "not plain"), (white_on_white, "too close"), (empty, "")):
            with self.assertRaisesRegex(ap.AssetError, message):
                ap.cut(case, "garment")

    def test_never_overwrites_and_writes_nothing_on_failure(self):
        with tempfile.TemporaryDirectory() as folder:
            source, output = Path(folder) / "photo.png", Path(folder) / "cut.png"
            Image.fromarray(shape()).save(source)
            original = source.read_bytes()
            for target in (source, Path(folder) / "cut.jpg"):
                with self.assertRaises(ap.AssetError):
                    ap.process_file(source, target)
            ap.process_file(source, output)
            first = output.read_bytes()
            with self.assertRaises(ap.AssetError):
                ap.process_file(source, output)
            self.assertEqual((source.read_bytes(), output.read_bytes()), (original, first))
            with Image.open(output) as saved:
                self.assertEqual(saved.mode, "RGBA")
            flat = Path(folder) / "flat.png"
            Image.new("RGB", (100, 100), (240, 240, 240)).save(flat)
            with self.assertRaises(ap.AssetError):
                ap.process_file(flat, Path(folder) / "none.png")
            self.assertFalse((Path(folder) / "none.png").exists())

    def test_runner_uploads_a_real_cutout_or_the_untouched_render(self):
        rgba, _ = on_backdrop("model-2.webp")
        render = Image.fromarray(rgba).convert("RGB").resize((384, 576))
        for image, transparent in ((render, True), (Image.effect_noise((384, 576), 90).convert("RGB"), False)):
            sent = self.run_job(image)
            result = Image.open(__import__("io").BytesIO(sent))
            self.assertEqual(result.size, (384, 576))
            if transparent:
                self.assertEqual(result.mode, "RGBA")
                self.assertEqual(result.getpixel((2, 2))[3], 0)
            else:
                self.assertEqual(result.convert("RGB").tobytes(), image.tobytes())

    def run_job(self, render):
        import base64
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "render.png"
            render.save(source)
            engine = Path(folder) / "engine.py"
            engine.write_text("import shutil,sys\nshutil.copy(" + repr(str(source)) + ",sys.argv[sys.argv.index('--output')+1])\n")
            call = MagicMock(side_effect=lambda action, data=None, image=False: (b"x", "image/png") if image else {})
            job = {"job": "a" * 48, "lease": "b" * 48, "gender": "male", "category": "upper",
                   "resolution": "384x576", "seed": 1}
            runner.process(call, engine, job, 120, {"model": None})
            self.assertEqual(call.call_args.args[0], "complete")
            return base64.b64decode(call.call_args.args[1]["data"])


if __name__ == "__main__":
    unittest.main()
