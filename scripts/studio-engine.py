"""Local experimental garment editor; compatible with studio-runner.py.

Uses the separately installed stable-diffusion.cpp CLI and FLUX.2 Klein 4B.
No cloud inference, automatic downloads, credentials, or publication.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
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
    steps = config.get("steps", 4)
    if type(steps) is not int or not 4 <= steps <= 8:
        raise ValueError("steps must be 4–8 for the distilled 4B checkpoint.")
    for key in ("memory_flags", "normalize_inputs"):
        if type(config.get(key, True)) is not bool:
            raise ValueError(f"{key} must be true or false.")
    return config


def supported_flags(cli):
    """Options differ between stable-diffusion.cpp releases, so ask the installed one."""
    try:
        result = subprocess.run([cli, "--help"], capture_output=True, text=True, errors="replace",
                                timeout=30, cwd=Path(cli).parent, stdin=subprocess.DEVNULL)
    except (OSError, subprocess.SubprocessError):
        return frozenset()
    return frozenset(re.findall(r"(?<![\w-])--[a-z][a-z0-9-]+", result.stdout + result.stderr))


def memory_options(flags, safe):
    options = []
    if "--diffusion-fa" in flags:
        options.append("--diffusion-fa")  # less VRAM during sampling
    elif "--flash-attn" in flags:
        options += ["--flash-attn", "on"]
    if safe:  # second chance after a crash: slower, smaller
        for flag in ("--vae-conv-direct", "--clip-on-cpu", "--disable-auto-resize-ref-image"):
            if flag in flags:
                options.append(flag)
        if "--vae-conv-direct" not in flags and "--conv-direct" in flags:
            options += ["--conv-direct", "auto,vae=on"]
    return options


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


def prompt_for(category):
    item = CATEGORIES[category]
    keep = "trousers, shoes" if category == "upper" else "all other clothing"
    return (
        "Photorealistic full-body studio fashion photograph. Dress the person in reference image 1 "
        "in the exact " + item + " shown in reference image 2, replacing only that item. "
        "Reproduce its true colours, fabric weave and texture, print and logo placement, collar, "
        "buttons, pockets, seams, stitching, length and fit without redesigning it. "
        "The fabric drapes naturally on the body with realistic folds and soft contact shadows. "
        "Keep the same face, hair, skin, body proportions, hands, feet, natural standing pose, "
        "camera angle, framing and " + keep + " as reference image 1. "
        "Head to feet visible, even soft studio light, plain seamless light grey backdrop."
    )


def command(config, person, garment, output, category, resolution='384x576', seed=42, options=()):
    (width, height), seed = settings(resolution, seed)
    return [
        config["cli"], "--diffusion-model", config["diffusion_model"],
        "--llm", config["llm"], "--vae", config["vae"],
        "-r", str(person), "-r", str(garment), "-p", prompt_for(category),
        "--cfg-scale", "1.0", "--sampling-method", "euler",
        "--steps", str(config.get("steps", 4)), "--offload-to-cpu", "--vae-tiling", "--mmap", *options,
        "-W", str(width), "-H", str(height), "-s", str(seed), "-o", str(output),
    ]


def quality_tools(config):
    """Framing and checks need numpy; without it the plain preparation is used."""
    if not config.get("normalize_inputs", True):
        return None
    try:
        spec = importlib.util.spec_from_file_location("studio_quality", Path(__file__).with_name("studio-quality.py"))
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module
    except ImportError:
        print("numpy is not installed: inputs are not normalised and renders are not checked.")
        return None


def shrink(path, max_size):
    from PIL import Image
    with Image.open(path) as source:
        image = source.convert("RGB")
    image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
    image.save(path, "PNG")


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
        safe = os.environ.get("FORM_FOUR_SAFE") == "1"
        flags = supported_flags(config["cli"]) if config.get("memory_flags", True) else frozenset()
        options = memory_options(flags, safe)
        # The engine resizes references to the output area unless told not to;
        # only then does a smaller safe-mode reference actually save memory.
        small = "--disable-auto-resize-ref-image" in options
        tools = quality_tools(config)
        if tools:
            framing = tools.prepare_person(model, person, size)
            cropping = tools.prepare_garment(garment, cloth, 384 if small else 768)
            print(f"Reference {framing}; garment {cropping}.")
            if small:
                shrink(person, 384)
        else:
            prepare(model, person, 384 if small else 576)
            prepare(garment, cloth, 384 if small else 512)
        subprocess.run(command(config, person, cloth, result, category, resolution, seed, options),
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
        if tools:
            try:
                if small:  # compare in the output frame
                    tools.prepare_person(model, person, size)
                issues = tools.check(person, cloth, output, category)
                output.with_name(output.name + ".quality.json").write_text(json.dumps({"issues": issues}))
                print("Automatic checks: " + (", ".join(issues) or "nothing obvious"))
            except Exception as error:  # a check must never lose a finished render
                print(f"Automatic checks skipped: {error}")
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
