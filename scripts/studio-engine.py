"""Local experimental garment editor; compatible with studio-runner.py.

Uses the separately installed stable-diffusion.cpp CLI and FLUX.2 Klein 4B.
No cloud inference, automatic downloads, credentials, or publication.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time

CATEGORIES = {
    "upper": "upper garment",
    "lower": "lower garment",
    "full": "full-body garment",
    "footwear": "footwear",
}
MAX_IMAGE = 4_000_000
RESOLUTIONS = {'384x576': (384, 576), '512x768': (512, 768)}


def default_config():
    return Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "FORM-FOUR" / "engine.json"


def read_config(path):
    config = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(config, dict):
        raise ValueError("Engine configuration must be an object.")
    for key in ("cli", "diffusion_model", "llm", "vae"):
        file = Path(config[key])
        if not file.is_absolute() or not file.is_file():
            raise ValueError(f"Set {key} to an existing absolute file path.")
        config[key] = str(file)
    if Path(config["cli"]).name.lower() not in ("sd-cli.exe", "sd-cli"):
        raise ValueError("Use the reviewed stable-diffusion.cpp sd-cli executable.")
    timeout = config.get("timeout_seconds", 1500)
    if type(timeout) is not int or not 60 <= timeout <= 6900:
        raise ValueError("Engine timeout must be 60–6900 seconds, below runner timeout.")
    config["timeout_seconds"] = timeout
    return config


def settings(resolution=None, seed=None):
    resolution = resolution if resolution is not None else os.environ.get('FORM_FOUR_RESOLUTION', '384x576')
    seed = seed if seed is not None else os.environ.get('FORM_FOUR_SEED', '42')
    if resolution not in RESOLUTIONS:
        raise ValueError('Resolution is not enabled on the benchmarked hardware.')
    if isinstance(seed, bool) or not str(seed).isascii() or not str(seed).isdigit() or len(str(seed)) > 10:
        raise ValueError('Seed must be an integer from 0 to 2147483647.')
    seed = int(seed)
    if not 0 <= seed <= 2147483647:
        raise ValueError('Seed must be an integer from 0 to 2147483647.')
    return RESOLUTIONS[resolution], seed


def command(config, person, garment, output, category, resolution='384x576', seed=42):
    (width, height), seed = settings(resolution, seed)
    item = CATEGORIES[category]
    prompt = (
        "Dress the person in reference image 1 with the exact " + item
        + " in reference image 2. Preserve the original garment colour, texture, "
        "buttons, collar, pockets and stitching. Keep identity, pose, background, "
        + ("trousers and shoes unchanged." if category == "upper" else "and unaffected clothing unchanged.")
    )
    return [
        config["cli"], "--diffusion-model", config["diffusion_model"],
        "--llm", config["llm"], "--vae", config["vae"],
        "-r", str(person), "-r", str(garment), "-p", prompt,
        "--cfg-scale", "1.0", "--sampling-method", "euler",
        "--steps", "4", "--offload-to-cpu", "--vae-tiling", "--mmap",
        "-W", str(width), "-H", str(height), "-s", str(seed), "-o", str(output),
    ]


def prepare(source, output, max_size):
    from PIL import Image, ImageOps
    with Image.open(source) as original:
        if original.width * original.height > 24_000_000:
            raise ValueError("Input image is too large.")
        image = ImageOps.exif_transpose(original).convert("RGBA")
        image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        background = Image.new("RGBA", image.size, (240, 240, 240, 255))
        background.alpha_composite(image)
        background.convert("RGB").save(output, "PNG")


def generate(config, model, garment, output, category, resolution='384x576', seed=42):
    from PIL import Image
    size, seed = settings(resolution, seed)
    if output.exists():
        raise ValueError("Choose a new output path; existing files are never overwritten.")
    start = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="ff-engine-") as temp:
        folder = Path(temp)
        person, cloth, result = (folder / name for name in ("person.png", "garment.png", "result.png"))
        prepare(model, person, 576)
        prepare(garment, cloth, 512)
        subprocess.run(command(config, person, cloth, result, category, resolution, seed),
                       cwd=Path(config["cli"]).parent, stdin=subprocess.DEVNULL,
                       check=True, timeout=config["timeout_seconds"])
        if not result.is_file() or result.is_symlink() or result.stat().st_size > MAX_IMAGE:
            raise ValueError("Engine did not return a valid bounded image.")
        with Image.open(result) as image:
            if image.format != "PNG" or image.size != size:
                raise ValueError("Unexpected engine output format or dimensions.")
            image.load()
            with output.open("xb") as handle:
                image.convert("RGB").save(handle, "PNG", optimize=True)
        if output.stat().st_size > MAX_IMAGE:
            output.unlink()
            raise ValueError("Output exceeds studio upload limit.")
    print(f"Generated local candidate in {time.monotonic()-start:.1f}s. Review visual accuracy before approval.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=default_config())
    parser.add_argument("--check", action="store_true", help="Check paths only; does not verify inference.")
    parser.add_argument("--model", type=Path)
    parser.add_argument("--garment", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--gender", choices=["male", "female"])
    parser.add_argument("--category", choices=CATEGORIES)
    parser.add_argument("--resolution", choices=RESOLUTIONS, help="Overrides FORM_FOUR_RESOLUTION for a manual test.")
    parser.add_argument("--seed", type=int, help="Overrides FORM_FOUR_SEED for a manual test.")
    args = parser.parse_args()
    try:
        config = read_config(args.config)
        if args.check:
            import PIL
            subprocess.run([config["cli"], "--help"], check=True, timeout=30,
                           cwd=Path(config["cli"]).parent, stdin=subprocess.DEVNULL)
            print("Paths, Pillow and executable checked. Inference remains unverified.")
            return
        if not all((args.model, args.garment, args.output, args.gender, args.category)):
            parser.error("Model, garment, output, gender and category are required.")
        size, seed = settings(args.resolution, args.seed)
        resolution = f'{size[0]}x{size[1]}'
        generate(config, args.model.resolve(), args.garment.resolve(),
                 args.output.resolve(), args.category, resolution, seed)
    except (OSError, ValueError, KeyError, TypeError, ImportError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"Local dressing failed: {type(exc).__name__}: {exc}\n")


if __name__ == "__main__":
    main()
