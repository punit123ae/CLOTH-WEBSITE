# FORM FOUR local dressing engine — experimental benchmark

This adapter uses the reference-image editing capability of FLUX.2 Klein 4B (distilled), not a specialized virtual garment fitting network. It may change a product's details; compare every result with the real garment before publishing. It is unverified on the owner's GTX 1650 (4 GB VRAM) and 8 GB system RAM. CPU offloading and 384 × 576 output reduce memory pressure but do not guarantee success. No paid API, model binaries, or automatic installations are added.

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
   {"cli":"D:/FF-AI/sd-cli.exe","diffusion_model":"D:/FF-AI/flux-2-klein-4b-Q4_0.gguf","llm":"D:/FF-AI/Qwen3-4B-Q4_K_M.gguf","vae":"D:/FF-AI/flux2-vae.safetensors","timeout_seconds":1500}
   ```
5. Run `"%LOCALAPPDATA%\FORM-FOUR\venv\Scripts\python.exe" scripts\studio-engine.py --check`. This only verifies paths, Pillow and CLI availability.
6. Use your own adult reference and actual flat garment photo; run one image at a time:
   `"%LOCALAPPDATA%\FORM-FOUR\venv\Scripts\python.exe" scripts\studio-engine.py --model "D:\FF-AI\model.png" --garment "D:\FF-AI\shirt.png" --output "D:\FF-AI\test-result.png" --gender male --category upper`
   Watch Task Manager RAM and GPU memory. If the PC becomes unresponsive or memory is exhausted, stop. The output path must be new.
7. Review candidate quality, runtime, memory and repeated runs for upper/lower/full/footwear. Footwear is an experimental instruction, not a verified fitting capability.

Run `py -3.12 scripts\test-studio-engine.py` for dependency-free argument/config unit tests.

## Connect only after verification

Follow the existing README runner configuration. Use the same isolated Python executable and absolute path to scripts/studio-engine.py for engine. Set engine_verified true only after hardware, quality, license, and unattended operation checks. Set runner timeout larger than engine timeout. Both configs must live outside Git, and the engine config must be readable by the same Windows account that runs the runner. Set the Worker token privately using Wrangler, never in Git or chat. The runner queues one job at a time and approval remains manual. No database migration or frontend deployment is required for this local adapter.

A failed benchmark is not an approved engine. Do not queue live jobs until it passes. Manual overrides remain available.
