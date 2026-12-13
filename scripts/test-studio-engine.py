"""Run without downloading model weights: python scripts/test-studio-engine.py."""
import importlib.util
from pathlib import Path
import unittest
import tempfile
import json
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("engine", Path(__file__).with_name("studio-engine.py"))
engine = importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)


class EngineTests(unittest.TestCase):
    def test_two_ordered_references_and_fixed_sampling(self):
        config = dict(cli="sd-cli.exe", diffusion_model="model.gguf", llm="text.gguf", vae="vae.safetensors")
        for category in engine.CATEGORIES:
            args = engine.command(config, "person.png", "garment.png", "result.png", category)
            refs = [args[i+1] for i, value in enumerate(args) if value == "-r"]
            self.assertEqual(refs, ["person.png", "garment.png"])
            self.assertIn(engine.CATEGORIES[category], args[args.index("-p")+1])
            self.assertEqual(args[args.index("--steps")+1], "4")
            self.assertEqual(args[args.index("-o")+1], "result.png")

    def test_benchmarked_resolution_and_seed(self):
        config = dict(cli='sd-cli.exe', diffusion_model='model.gguf', llm='text.gguf', vae='vae.safetensors')
        with patch.dict('os.environ', {'FORM_FOUR_RESOLUTION':'512x768', 'FORM_FOUR_SEED':'123456'}):
            size, seed = engine.settings()
            self.assertEqual(size, (512, 768))
            self.assertEqual(seed, 123456)
            args = engine.command(config, 'person.png', 'garment.png', 'result.png', 'upper', '512x768', seed)
            self.assertEqual(args[args.index('-W')+1], '512')
            self.assertEqual(args[args.index('-H')+1], '768')
            self.assertEqual(args[args.index('-s')+1], '123456')
            self.assertIn('--mmap', args)
        for res, seed in [('768x1152',42),('384x576',-1),('384x576',2147483648),('384x576',True)]:
            with self.assertRaises(ValueError):
                engine.settings(res, seed)

    def test_missing_config_files_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            config = Path(folder) / "config.json"
            config.write_text(json.dumps({"cli":"missing.exe"}))
            with self.assertRaises(ValueError):
                engine.read_config(config)

    def test_timeout_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            config = {}
            for key, name in (("cli","sd-cli.exe"),("diffusion_model","m.gguf"),("llm","t.gguf"),("vae","v.safetensors")):
                p = root / name
                p.touch()
                config[key] = str(p)
            config["timeout_seconds"] = 99999
            path = root / "config.json"
            path.write_text(json.dumps(config))
            with self.assertRaises(ValueError):
                engine.read_config(path)


if __name__ == "__main__":
    unittest.main()
