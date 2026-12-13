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


def command(config, person, garment, output, category):
    prompt = (
        "Create a realistic full-length fashion catalogue photograph. "
        "Keep the adult person in reference image 1, including identity, face, "
        "pose, proportions and plain studio background. Replace only the "
        + CATEGORIES[category]
        + " with the exact item shown in reference image 2. Preserve its color, "
        "print, seams, fabric texture and silhouette. Keep all other clothing "
        "and shoes unchanged unless they are the selected item. "
        "Keep the person fully clothed. No added logos, text or accessories."
    )
    return [
        config["cli"], "--diffusion-model", config["diffusion_model"],
        "--llm", config["llm"], "--vae", config["vae"],
        "-r", str(person), "-r", str(garment), "-p", prompt,
        "--cfg-scale", "1.0", "--sampling-method", "euler",
        "--steps", "4", "--offload-to-cpu", "--vae-tiling",
        "-W", "384", "-H", "576", "-s", "42", "-o", str(output),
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


def generate(config, model, garment, output, category):
    from PIL import Image
    if output.exists():
        raise ValueError("Choose a new output path; existing files are never overwritten.")
    start = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="ff-engine-") as temp:
        folder = Path(temp)
        person, cloth, result = (folder / name for name in ("person.png", "garment.png", "result.png"))
        prepare(model, person, 576)
        prepare(garment, cloth, 512)
        subprocess.run(command(config, person, cloth, result, category),
                       cwd=Path(config["cli"]).parent, stdin=subprocess.DEVNULL,
                       check=True, timeout=config["timeout_seconds"])
        if not result.is_file() or result.is_symlink() or result.stat().st_size > MAX_IMAGE:
            raise ValueError("Engine did not return a valid bounded image.")
        with Image.open(result) as image:
            if image.format != "PNG" or image.size != (384, 576):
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
        generate(config, args.model.resolve(), args.garment.resolve(),
                 args.output.resolve(), args.category)
    except (OSError, ValueError, KeyError, TypeError, ImportError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"Local dressing failed: {type(exc).__name__}: {exc}\n")


if __name__ == "__main__":
    main()
