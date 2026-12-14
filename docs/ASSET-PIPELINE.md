# Transparent asset pipeline

`scripts/asset-pipeline.py` turns a studio photograph into a real-alpha PNG: clean edges, trimmed padding, consistent placement. It runs locally, never downloads anything and never overwrites a file. If it cannot separate the subject reliably it fails and writes nothing.

## Setup (runner PC)

Use the existing isolated environment:

    "%LOCALAPPDATA%\FORM-FOUR\venv\Scripts\python.exe" -m pip install Pillow numpy

Without numpy the runner still works but uploads the opaque render and says so in its log.

## Manual use

    python scripts\asset-pipeline.py --input shirt.jpg --output shirt-cut.png --kind garment
    python scripts\asset-pipeline.py --input look.png --output look-cut.png --kind model

Garments are centred on 960 × 1200. Models stand on a shared baseline on 768 × 1152. Upload the result through the product editor (rack cutout) or AI Studio manual override.

- **plain** (default): even studio backdrops only. No AI model. Busy backgrounds, painted checkerboards and subjects too close to the backdrop colour are refused.
- **existing**: a file that already has transparency is only trimmed and aligned.
- **model**: add `--model C:\path\u2net.onnx` for busy backgrounds (`pip install onnxruntime`).

## Runner and approval

After a render the runner makes the cut-out at the job resolution and uploads it for review. If the cut-out fails, the untouched opaque render is uploaded instead. Optional runner config keys: `"cutout": false` disables it; `"cutout_model": "C:/path/u2net.onnx"` uses a model. Nothing publishes without admin approval. The review screen measures the real alpha and shows it on checker, light and dark backdrops.

## Licences

| Component | Licence |
|---|---|
| Pillow | MIT-CMU |
| numpy | BSD-3-Clause |
| onnxruntime (optional) | MIT |
| U²-Net weights (optional) | Apache-2.0 per its author, with a caveat below |

U²-Net was trained on DUTS. Its author says the released weights share the repository licence but that users should check training-data terms ([issue 208](https://github.com/xuebinqin/U-2-Net/issues/208)). Decide whether that is acceptable before commercial use; plain mode has no such question. IS-Net general-use is not recommended: its DIS5K training data is [non-commercial](https://huggingface.co/datasets/not-lain/DIS5K/resolve/main/DIS5K%20Dataset%20Terms%20of%20Use.pdf). Do not use BRIA RMBG weights without a paid licence.

Tested weights: `u2net.onnx` from the [rembg v0.0.0 release](https://github.com/danielgatis/rembg/releases/tag/v0.0.0), SHA-256 `8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491`.

## Measured (cloud Linux, not the owner's PC)

- 18 project cut-outs composited on grey, gradient, sage and noisy backdrops: plain mode mean mask overlap 99.6–99.7% on accepted images (worst 98.5%); it refused 0, 2, 5 and 2 low-contrast cases respectively. U²-Net accepted all 72, mean 99.6–99.8%. Composites are easier than real studio photos.
- 8 sample photographs with busy or uneven backdrops: plain mode refused all 8; U²-Net produced cut-outs for all 8, with visibly soft or wrong edges on the white-on-white tee and a mannequin shot.
- One 768 × 1152 job: plain 0.4 s / 64 MB peak; U²-Net 1.7 s / 793 MB peak.

## Limits

Contact shadows may survive. Gaps enclosed by the subject are removed only when they match the backdrop almost exactly. Fine hair and sheer fabric need a manual cut-out. Always inspect edges before approving.
