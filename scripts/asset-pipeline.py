"""Transparent asset preparation for FORM FOUR (local, offline).

Produces a real-alpha PNG from a studio photograph: clean edges, trimmed padding
and consistent alignment. Never overwrites a file, never downloads anything.

Two ways to separate the subject:
  plain  (default, no AI model) for even studio backdrops;
  model  (--model file.onnx) a U2-Net style saliency model you supply.
If the result cannot be trusted, it fails and writes nothing.
"""
import argparse
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageOps

MAX_PIXELS = 24_000_000
MAX_UPLOAD = 4_000_000
CANVAS = {"garment": (960, 1200), "model": (768, 1152)}
TOLERANCE = 14.0  # RGB distance from the fitted backdrop still counted as backdrop


class AssetError(ValueError):
    """The photograph cannot be cut out honestly; keep the original."""


def load(path):
    with Image.open(path) as source:
        if source.width * source.height > MAX_PIXELS:
            raise AssetError("Input image is too large.")
        return np.array(ImageOps.exif_transpose(source).convert("RGBA"))


def border(array, width=2):
    return np.concatenate([
        array[:width].reshape(-1, array.shape[-1]), array[-width:].reshape(-1, array.shape[-1]),
        array[:, :width].reshape(-1, array.shape[-1]), array[:, -width:].reshape(-1, array.shape[-1])])


def has_transparency(rgba):
    alpha = rgba[..., 3]
    return (alpha < 16).mean() > .005 and (border(rgba)[:, 3] < 16).mean() > .2


def painted_checkerboard(rgba):
    """Detects a transparency *preview* saved as opaque pixels."""
    def edge(line):
        neutral = (line[:, 3] > 245) & (np.ptp(line[:, :3].astype(int), axis=1) < 12) & (line[:, :3].min(axis=1) > 145)
        values = np.where(neutral, line[:, :3].astype(int).sum(axis=1) // 3, -1000)
        cuts = np.flatnonzero(np.abs(np.diff(values)) >= 9) + 1
        starts = np.concatenate([[0], cuts])
        lengths = np.diff(np.concatenate([starts, [len(values)]]))
        for i in range(1, len(starts) - 5):
            v = values[starts[i:i + 6]]
            n = lengths[i:i + 6]
            if (v.min() < 0 or abs(v[0] - v[1]) < 12 or not 3 <= n[0] <= 64):
                continue
            if all(abs(v[k] - v[k % 2]) < 9 and abs(n[k] - n[0]) <= max(2, n[0] * .25) for k in range(6)):
                return True
        return False
    return ((edge(rgba[0]) or edge(rgba[-1])) and (edge(rgba[:, 0]) or edge(rgba[:, -1])))


def components(mask):
    """4-connected components from horizontal runs. Returns labels and areas."""
    height, width = mask.shape
    padded = np.zeros((height, width + 2), dtype=np.int8)
    padded[:, 1:-1] = mask
    change = np.diff(padded, axis=1)
    rows, starts = np.nonzero(change == 1)
    ends = np.nonzero(change == -1)[1]
    parent = list(range(len(rows)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    first = np.searchsorted(rows, np.arange(height + 1))
    for y in range(1, height):
        a, a_end, b, b_end = first[y - 1], first[y], first[y], first[y + 1]
        while a < a_end and b < b_end:
            if starts[a] < ends[b] and starts[b] < ends[a]:
                ra, rb = find(a), find(b)
                if ra != rb:
                    parent[max(ra, rb)] = min(ra, rb)
            if ends[a] < ends[b]:
                a += 1
            else:
                b += 1
    labels = np.zeros(mask.shape, dtype=np.int32)
    names, areas = {}, [0]
    for i in range(len(rows)):
        root = find(i)
        label = names.setdefault(root, len(names) + 1)
        if label == len(areas):
            areas.append(0)
        labels[rows[i], starts[i]:ends[i]] = label
        areas[label] += int(ends[i] - starts[i])
    return labels, np.array(areas)


def grow(mask, steps):
    out = mask.copy()
    for _ in range(steps):
        step = out.copy()
        step[1:] |= out[:-1]
        step[:-1] |= out[1:]
        step[:, 1:] |= out[:, :-1]
        step[:, :-1] |= out[:, 1:]
        out = step
    return out


def spread(colour, known, steps):
    """Carries trusted foreground colours outward into the edge band."""
    colour, known = colour.copy(), known.copy()
    colour[~known] = 0
    for _ in range(steps):
        total = np.zeros_like(colour)
        count = np.zeros(known.shape, dtype=np.float32)
        for axis, shift in ((0, 1), (0, -1), (1, 1), (1, -1)):
            neighbour = np.roll(known, shift, axis)
            total += np.roll(colour, shift, axis) * neighbour[..., None]
            count += neighbour
        fresh = ~known & (count > 0)
        colour[fresh] = total[fresh] / count[fresh][:, None]
        known |= fresh
    return colour, known


def fit_backdrop(rgb):
    """Robust plane fit of the border colour, so soft studio gradients are fine."""
    height, width, _ = rgb.shape
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    basis = np.stack([np.ones_like(xx), xx / width, yy / height], axis=-1)
    a, b = border(basis), border(rgb)
    keep = np.linalg.norm(b - np.median(b, axis=0), axis=1) < 45
    for _ in range(3):
        if keep.sum() < 30:
            raise AssetError("Backdrop is not plain. Use a model or an even studio backdrop.")
        coefficients = np.linalg.lstsq(a[keep], b[keep], rcond=None)[0]
        error = np.linalg.norm(b - a @ coefficients, axis=1)
        keep = error < TOLERANCE
    if keep.mean() < .82:
        raise AssetError("Backdrop is not plain. Use a model or an even studio backdrop.")
    return basis @ coefficients


def plain_alpha(rgb):
    backdrop = fit_backdrop(rgb)
    distance = np.linalg.norm(rgb - backdrop, axis=-1)
    like = distance < TOLERANCE
    labels, areas = components(like)
    outer = np.unique(border(labels[..., None], 1))
    background = np.isin(labels, outer[outer > 0])
    # Enclosed gaps (between arm and body) only when indistinguishable from the backdrop.
    inner = np.setdiff1d(np.arange(1, len(areas)), outer)
    holes = 0
    for label in inner[areas[inner] > like.size * .001]:
        values = distance[labels == label]
        if values.mean() < 5 and values.std() < 2.5:
            background |= labels == label
            holes += 1
    subject = ~background
    edge = subject & grow(background, 1)
    if edge.sum() and (distance[edge] < TOLERANCE * 1.7).mean() > .3:
        raise AssetError("Subject is too close to the backdrop colour for a clean edge.")
    return subject.astype(np.float32), backdrop, holes


def model_alpha(rgb, path):
    import onnxruntime
    options = onnxruntime.SessionOptions()
    options.log_severity_level = 3
    session = onnxruntime.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])
    entry = session.get_inputs()[0]
    size = entry.shape[2] if isinstance(entry.shape[2], int) else 320
    image = Image.fromarray(rgb.astype(np.uint8))
    small = np.asarray(image.resize((size, size), Image.Resampling.LANCZOS), dtype=np.float32)
    small = (small / max(small.max(), 1) - (.485, .456, .406)) / (.229, .224, .225)
    output = session.run(None, {entry.name: small.transpose(2, 0, 1)[None].astype(np.float32)})[0]
    mask = output[0, 0]
    if mask.min() < 0 or mask.max() > 1:  # logits
        mask = 1 / (1 + np.exp(-mask))
    low, high = float(mask.min()), float(mask.max())
    if high < .5:
        raise AssetError("The model found no clear subject.")
    mask = (mask - low) / max(high - low, 1e-6)
    full = Image.fromarray((mask * 255).astype(np.uint8)).resize(image.size, Image.Resampling.BICUBIC)
    return np.asarray(full, dtype=np.float32) / 255


def box_mean(array, radius):
    pad = np.pad(array, radius + 1, mode="edge")[:-1, :-1]
    total = pad.cumsum(0, dtype=np.float64).cumsum(1)
    n = 2 * radius + 1
    return ((total[n:, n:] - total[:-n, n:] - total[n:, :-n] + total[:-n, :-n]) / (n * n)).astype(np.float32)


def guided(guide, alpha, radius, eps=1e-4):
    """Guided filter: moves a coarse mask edge onto the edge in the photograph."""
    mg, ma = box_mean(guide, radius), box_mean(alpha, radius)
    slope = (box_mean(guide * alpha, radius) - mg * ma) / (box_mean(guide * guide, radius) - mg * mg + eps)
    return box_mean(slope, radius) * guide + box_mean(ma - slope * mg, radius)


def clean_edges(rgb, alpha, backdrop):
    """Soft, decontaminated edge. Pixels inside the subject are left byte-identical."""
    solid = alpha > .5
    reach = max(2, round(max(alpha.shape) / 500))
    interior = ~grow(~solid, reach)
    band = grow(solid, 1) & ~interior
    foreground, known = spread(rgb, interior, reach + 2)
    band &= known
    out_alpha = alpha.copy()
    out = rgb.copy()
    if backdrop is not None:
        direction = foreground[band] - backdrop[band]
        length = (direction * direction).sum(axis=1)
        mixed = np.clip(((rgb[band] - backdrop[band]) * direction).sum(axis=1) / np.maximum(length, 1), 0, 1)
        # Where the edge and backdrop colours nearly match, keep the hard mask.
        mixed = np.where(length > 500, mixed, alpha[band])
        out_alpha[band] = mixed
        clean = (rgb[band] - (1 - mixed[:, None]) * backdrop[band]) / np.maximum(mixed[:, None], .05)
        clean = np.where(mixed[:, None] > .35, clean, foreground[band])
        out[band] = np.where(mixed[:, None] < .98, np.clip(clean, 0, 255), rgb[band])
    else:
        partial = band & (alpha < .9)
        out[partial] = foreground[partial]
    out_alpha[out_alpha < .04] = 0
    out_alpha[out_alpha > .96] = 1
    return out, out_alpha


def drop_specks(alpha, kind):
    labels, areas = components(alpha > .15)
    if len(areas) < 2:
        raise AssetError("No subject was found.")
    share = .05 if kind == "model" else .015
    keep = np.flatnonzero(areas >= areas.max() * share)
    kept = grow(np.isin(labels, keep[keep > 0]), 2)
    return np.where(kept, alpha, 0)


def check(alpha):
    solid = alpha > .9
    coverage = (alpha > .5).mean()
    if not .03 <= coverage <= .85:
        raise AssetError(f"Unreliable mask: subject covers {coverage:.0%} of the frame.")
    soft = ((alpha > .1) & (alpha < .9)).sum() / max(solid.sum(), 1)
    if soft > .18:
        raise AssetError("Unreliable mask: too much of the subject is semi-transparent.")
    sides = {"top": alpha[0], "bottom": alpha[-1], "left": alpha[:, 0], "right": alpha[:, -1]}
    touched = [name for name, line in sides.items() if (line > .5).mean() > .02]
    if len(touched) >= 3:
        raise AssetError("Unreliable mask: the subject runs off three or more sides.")
    return [f"Subject touches the {name} edge of the photograph; it may be cropped." for name in touched]


def align(image, kind, canvas):
    """Trims empty padding, then places the subject consistently on a fixed canvas."""
    box = image.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    subject = image.crop(box)
    width, height = canvas
    fill_w, fill_h = (.96, .95) if kind == "model" else (.90, .90)
    scale = min(width * fill_w / subject.width, height * fill_h / subject.height)
    size = (max(1, round(subject.width * scale)), max(1, round(subject.height * scale)))
    if size != subject.size:
        subject = subject.resize(size, Image.Resampling.LANCZOS)
    left = (width - size[0]) // 2
    top = height - size[1] - round(height * .02) if kind == "model" else (height - size[1]) // 2
    result = Image.new("RGBA", canvas, (0, 0, 0, 0))
    result.paste(subject, (left, top))
    return result, scale


def cut(rgba, kind="garment", model=None, canvas=None):
    if kind not in CANVAS:
        raise AssetError("Kind must be garment or model.")
    rgb = rgba[..., :3].astype(np.float32)
    holes, backdrop = 0, None
    if has_transparency(rgba):
        method, out, alpha = "existing", rgb, rgba[..., 3].astype(np.float32) / 255
    elif painted_checkerboard(rgba):
        raise AssetError("This is a painted checkerboard preview, not transparency. Export the real transparent file.")
    else:
        if model:
            method, alpha = "model", model_alpha(rgb, model)
            guide = rgb @ np.array([.299, .587, .114], dtype=np.float32) / 255
            alpha = np.clip(guided(guide, alpha, max(2, round(max(guide.shape) / 300))), 0, 1)
            alpha = np.where(alpha < .08, 0, np.where(alpha > .9, 1, alpha)).astype(np.float32)
            try:
                backdrop = fit_backdrop(rgb)
            except AssetError:
                backdrop = None
        else:
            method = "plain"
            alpha, backdrop, holes = plain_alpha(rgb)
        alpha = drop_specks(alpha, kind)
        out, alpha = clean_edges(rgb, alpha, backdrop)
    warnings = check(alpha)
    if method == "model" and backdrop is not None:
        edge = (alpha > .5) & grow(alpha <= .5, 1)
        if edge.any() and (np.linalg.norm(rgb[edge] - backdrop[edge], axis=1) < TOLERANCE).mean() > .3:
            warnings.append("Low contrast with the backdrop; inspect the edges closely.")
    out = np.where(alpha[..., None] > 0, out, 0)
    image = Image.fromarray(np.dstack([out, alpha * 255]).round().astype(np.uint8))
    image, scale = align(image, kind, canvas or CANVAS[kind])
    if scale > 1.6:
        warnings.append("The subject was enlarged; use a larger photograph for sharper detail.")
    final = np.asarray(image)[..., 3]
    return image, {"method": method, "size": list(image.size), "scale": round(float(scale), 3),
                   "transparent": round(float((final == 0).mean()), 4), "holes": holes, "warnings": warnings}


def process_file(source, output, kind="garment", model=None, canvas=None):
    source, output = Path(source), Path(output)
    if output.suffix.lower() != ".png":
        raise AssetError("Write the cut-out as a .png file.")
    if output.exists():
        raise AssetError("Choose a new output path; existing files are never overwritten.")
    image, report = cut(load(source), kind, model, canvas)
    with output.open("xb") as handle:
        image.save(handle, "PNG", optimize=True)
    if output.stat().st_size > MAX_UPLOAD:
        output.unlink()
        raise AssetError("Cut-out exceeds the 4 MB upload limit; use a smaller --canvas.")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--kind", choices=CANVAS, default="garment")
    parser.add_argument("--model", type=Path, help="Optional U2-Net style ONNX model you have licensed.")
    parser.add_argument("--canvas", help="WIDTHxHEIGHT, default 960x1200 (garment) or 768x1152 (model).")
    args = parser.parse_args()
    try:
        canvas = None
        if args.canvas:
            canvas = tuple(int(v) for v in args.canvas.lower().split("x"))
            if len(canvas) != 2 or not all(64 <= v <= 2400 for v in canvas):
                raise AssetError("Canvas must be between 64 and 2400 pixels per side.")
        print(json.dumps(process_file(args.input, args.output, args.kind, args.model, canvas)))
    except Exception as error:  # report, never write a doubtful asset
        parser.exit(1, f"Asset preparation failed: {error}\n")


if __name__ == "__main__":
    sys.exit(main())
