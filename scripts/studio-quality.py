"""Input framing and rough output checks for the local studio engine (Pillow + numpy).

The checks catch obvious failures. They do not judge photographic quality and
never replace admin review.
"""
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

GREY = (240, 240, 240, 255)
# Vertical share of the standing subject that each garment category covers.
BANDS = {"upper": (.17, .50), "lower": (.52, .92), "full": (.17, .80), "footwear": (.91, 1.0)}


def _pipeline():
    spec = importlib.util.spec_from_file_location("asset_pipeline", Path(__file__).with_name("asset-pipeline.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _open(path):
    with Image.open(path) as source:
        if source.width * source.height > 24_000_000:
            raise ValueError("Input image is too large.")
        return ImageOps.exif_transpose(source).convert("RGBA")


def _on_grey(image, size=None, left=0, top=0, fill=GREY):
    canvas = Image.new("RGBA", size or image.size, fill)
    canvas.alpha_composite(image, (left, top))
    return canvas.convert("RGB")


def prepare_person(source, output, size):
    """Full-body reference on the exact output frame, so the engine never crops it."""
    pipeline = _pipeline()
    image = _open(source)
    try:
        cut, _ = pipeline.cut(np.array(image), "model", canvas=size)
        _on_grey(cut).save(output, "PNG")
        return "aligned"
    except pipeline.AssetError:
        image.thumbnail(size, Image.Resampling.LANCZOS)
        scale = min(size[0] / image.width, size[1] / image.height)
        image = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
        edge = np.median(pipeline.border(np.array(image))[:, :3], axis=0)
        fill = tuple(int(v) for v in edge) + (255,)
        _on_grey(image, size, (size[0] - image.width) // 2, size[1] - image.height, fill).save(output, "PNG")
        return "letterboxed"


def prepare_garment(source, output, max_size):
    """Crops away empty backdrop so the garment gets the engine's reference pixels."""
    pipeline = _pipeline()
    image = _open(source)
    try:
        cut, _ = pipeline.cut(np.array(image), "garment", canvas=(max_size, max_size))
        box = cut.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        margin = round(max_size * .03)
        box = (max(0, box[0] - margin), max(0, box[1] - margin),
               min(max_size, box[2] + margin), min(max_size, box[3] + margin))
        _on_grey(cut.crop(box)).save(output, "PNG")
        return "trimmed"
    except pipeline.AssetError:  # keep the whole photograph rather than guess
        image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        _on_grey(image).save(output, "PNG")
        return "kept"


def _lab(rgb):
    c = rgb.astype(np.float32) / 255
    c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]], np.float32)
    xyz /= np.array([.95047, 1, 1.08883], np.float32)
    f = np.where(xyz > .008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def _main_colour(lab):
    """Centre and share of the most common colour (coarse histogram)."""
    keys = np.floor(lab / (14, 12, 12)).astype(np.int32)
    _, inverse, counts = np.unique(keys, axis=0, return_inverse=True, return_counts=True)
    return lab[inverse.ravel() == counts.argmax()].mean(axis=0)


def check(person, garment, render, category):
    """Issue codes for a render. person and render share the same frame."""
    pipeline = _pipeline()
    before = np.asarray(Image.open(person).convert("RGB"), np.float32)
    after = np.asarray(Image.open(render).convert("RGB"), np.float32)
    if after.std() < 8:
        return ["blank"]
    issues = []
    try:
        mask = pipeline.plain_alpha(before)[0] > .5
    except pipeline.AssetError:
        mask = None
    try:
        out_mask = pipeline.drop_specks(pipeline.plain_alpha(after)[0], "model") > .5
        rows = np.flatnonzero(out_mask.sum(axis=1) > 1)
        height = len(out_mask)
        if (rows[-1] - rows[0]) / height < .78 or rows[0] <= 1 or rows[-1] >= height - 2:
            issues.append("framing")
    except pipeline.AssetError:
        out_mask = None
        issues.append("backdrop")
    if mask is None:
        return issues
    rows = np.flatnonzero(mask.sum(axis=1) > 1)
    top, tall = rows[0], rows[-1] - rows[0]

    def band(low, high):
        region = np.zeros_like(mask)
        region[int(top + tall * low):int(top + tall * high) + 1] = True
        return region
    difference = np.abs(after - before).mean(axis=-1)
    target = band(*BANDS[category]) & mask
    if target.sum() > 100 and difference[target].mean() < 4:
        issues.append("unchanged")
    head = band(0, .12) & mask
    if head.sum() > 100 and difference[head].mean() > 24:
        issues.append("identity")
    cloth = np.asarray(Image.open(garment).convert("RGB"))
    keep = np.linalg.norm(cloth.astype(np.float32) - GREY[:3], axis=-1) > 10
    region = target & (out_mask if out_mask is not None else mask)
    if keep.sum() > 500 and region.sum() > 100 and "unchanged" not in issues:
        wanted = _main_colour(_lab(cloth[keep]))
        found = _lab(after[region].astype(np.uint8))
        # Lightness counts half: folds and shading are expected.
        distance = np.sqrt((((found - wanted) * (.5, 1, 1)) ** 2).sum(axis=-1))
        if (distance < 16).mean() < .12:
            issues.append("colour")
    return issues
