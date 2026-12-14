# FORM FOUR local dressing engine — experimental benchmark

This adapter uses the reference-image editing capability of FLUX.2 Klein 4B (distilled), not a specialized virtual garment fitting network. It may change a product's details; compare every result with the real garment before publishing. The owner successfully ran 384 × 576 (59.3 s) and 512 × 768 (95.81 s CLI execution) on the GTX 1650 (4 GB VRAM), Ryzen 5 5600, 8 GB RAM. The higher-resolution result was closer in colour but not exact. Both runs showed host-memory warnings. CPU offloading, VAE tiling and memory mapping are used; unattended stability remains unverified. 768 × 1152 is locked. No paid API, model binaries, or automatic installations are added.

## Why this engine

FASHN VTON 1.5 is Apache-2.0, but its required human parser inherits the NVIDIA SegFormer research-only license (section 3.3). Do not use that pipeline commercially without separate clearance. FLUX.2 Klein 4B is Apache-2.0. Use the 4B distilled checkpoint, not FLUX.2 dev or 9B, and confirm the licenses and provenance of every exact binary/weight before commercial use.

Sources:
- https://github.com/NVlabs/SegFormer/blob/master/LICENSE
- https://github.com/fashn-AI/fashn-human-parser
- https://huggingface.co/black-forest-labs/FLUX.2-klein-4B
- https://github.com/leejet/stable-diffusion.cpp/blob/master/docs/models/flux2.md
- https://github.com/leejet/stable-diffusion.cpp/blob/master/docs/guides/edit.md

## Windows benchmark (no production access)

1. From https://github.com/leejet/stable-diffusion.cpp/releases choose a compatible Windows x64 Vulkan or CPU build that supports Klein 4B and repeated -r. Extract all files together, outside the project. Check the publisher and release before running.
2. Download the 4-bit distilled diffusion weights from https://huggingface.co/leejet/FLUX.2-klein-4B-GGUF/tree/main (flux-2-klein-4b-Q4_0.gguf), the Qwen3-4B-Q4_K_M.gguf text encoder from https://huggingface.co/Qwen/Qwen3-4B-GGUF/tree/main and the flux2-vae.safetensors from https://huggingface.co/Comfy-Org/Flux-2-Klein-4B/tree/main/split_files/vae. Do not use FLUX.2-dev weights. Keep license notices. These are several GB of downloads; stop if disk/RAM resources are insufficient.
3. From this repository in CMD create an isolated Python 3.12 environment outside Git:
   `py -3.12 -m venv "%LOCALAPPDATA%\FORM-FOUR\venv"`
   `"%LOCALAPPDATA%\FORM-FOUR\venv\Scripts\python.exe" -m pip install Pillow`
4. Create `%LOCALAPPDATA%\FORM-FOUR\engine.json` with actual absolute paths. JSON accepts forward slashes on Windows:
   ```json
   {"cli":"D:/FF-AI/sdcpp/sd-cli.exe","diffusion_model":"D:/FF-AI/flux-2-klein-4b-Q4_0.gguf","llm":"D:/FF-AI/Qwen3-4B-Q4_K_M.gguf","vae":"D:/FF-AI/flux2-vae.safetensors","timeout_seconds":1500}
   ```
5. Run `"%LOCALAPPDATA%\FORM-FOUR\venv\Scripts\python.exe" scripts\studio-engine.py --check`. This only verifies paths, Pillow and CLI availability.
6. Use your own adult reference and actual flat garment photo; run one image at a time:
   `"%LOCALAPPDATA%\FORM-FOUR\venv\Scripts\python.exe" scripts\studio-engine.py --model "D:\FF-AI\model.png" --garment "D:\FF-AI\shirt.png" --output "D:\FF-AI\test-result.png" --gender male --category upper`
   Watch Task Manager RAM and GPU memory. If the PC becomes unresponsive or memory is exhausted, stop. The output path must be new.
7. Review candidate quality, runtime, memory and repeated runs for upper/lower/full/footwear. Footwear is an experimental instruction, not a verified fitting capability.

Run `py -3.12 scripts\test-studio-engine.py` for dependency-free argument/config unit tests.

## Connect only after verification

Follow the existing README runner configuration. Use the same isolated Python executable and absolute path to scripts/studio-engine.py for engine. Set engine_verified true only after hardware, quality, license, and unattended operation checks. Set runner timeout larger than engine timeout. Both configs must live outside Git, and the engine config must be readable by the same Windows account that runs the runner. Set the Worker token privately using Wrangler, never in Git or chat. The runner queues one job at a time and approval remains manual. The PR #2 admin/queue integration requires additive migration 0010 and a Worker deployment; the local adapter itself requires neither. Apply the migration only after backup and tests.

A failed benchmark is not an approved engine. Do not queue live jobs until it passes. Manual overrides remain available.

## Updated adapter benchmark

Use the installed files and existing engine.json. Run the same manual command with a fresh output path and `--resolution 512x768 --seed 42`. The adapter now consumes FORM_FOUR_RESOLUTION and FORM_FOUR_SEED when called by the runner; its prompt is fixed locally rather than accepting arbitrary remote prompt text. Keep 384x576 for low-memory jobs. Do not run multiple generations simultaneously. Test each garment category and repeated jobs before scheduling automatic startup. The old approved image remains visible until a reviewed replacement is published.

## Framing, checks and retries (GTX 1650 4 GB, 8 GB RAM)

Needs `pip install numpy` in the engine environment. Without it the engine prepares inputs the old way and runs no checks.

- **Reference framing:** a model photo on a plain backdrop is centred head-to-feet on the exact output frame, on a temporary copy. A busy photo is letterboxed, never cropped. Pose and camera angle come from this photo, so use a sharp, evenly lit, relaxed full-body shot.
- **Garment detail:** by default stable-diffusion.cpp resizes each reference to roughly the output pixel area, so empty backdrop wastes detail. The garment photo is trimmed when it can be separated safely, otherwise kept whole.
- **Memory flags:** the engine reads `sd-cli --help` and only passes options the installed release lists. Normal runs add flash attention for the diffusion model. The retry after a crash also adds direct VAE convolution, text encoder on CPU and smaller references where available.
- **Automatic checks** (`<output>.quality.json`): blank image, garment area unchanged, main garment colour missing, model not fully in frame, head changed, backdrop not plain. These are coarse pixel tests. They can miss wrong prints, buttons, hands or faces and can raise false alarms. Admin review decides.
- **Retries (runner):** `render_attempts` in the runner config, 1–3, default 2. A crash retries the same seed in low-memory mode. A blank, unchanged, cropped or off-colour render retries with the next seed, and the best attempt is uploaded with its real seed. A timeout is not retried. Each attempt can take as long as a full render.

Optional engine config keys: `steps` (4–8, default 4; the distilled checkpoint is designed for 4), `memory_flags` (default true), `normalize_inputs` (default true).

## Limits of this hardware

- 512 × 768 is the largest enabled size (admin preselects it). The engine works on about 0.4 megapixels, so fine stitching, small text and tight prints will not be exact. 768 × 1152 stays locked.
- No upscaler is used: it would invent fabric detail that the garment does not have.
- A general image-editing model cannot guarantee garment accuracy, identity or pose. Reject anything that differs from the real product.
- 8 GB system RAM is the tighter limit. Close browsers and other applications while rendering.

**Not verified:** this upgrade was built without the GPU or model weights. The command line was parsed by a CPU build of stable-diffusion.cpp (from stable-diffusion-cpp-python 0.4.7) up to model loading, and the workflow was run with a stand-in renderer. Image quality, VRAM use, timing and the effect of the new prompt and flags must be benchmarked on the owner's PC. If a flag causes trouble set `memory_flags` to false; compare prompt and framing changes with the same seed.
