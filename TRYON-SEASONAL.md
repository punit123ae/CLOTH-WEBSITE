# Seasonal couple — no paid API

Merged into the current main branch, retaining its four bundled editorial photographs, diagonal conveyor, wipe effect, admin V7, and section 04. No FASHN API key or hosted provider is required. All compatible photographed catalogue pieces can be selected; realistic fitting requires a stored preview for the chosen season/model.

## Database
Apply additive migration 0006 using `npm run db:remote` before deploying, or use the existing admin Apply database update button after deployment. Back up production D1 first. The storefront retains its bundled editorial photos when the try-on tables are absent. Cloudflare usage is subject to quotas and billing.

## Add previews
In Products, use Manage couple photographs to replace the bundled scenes with licensed matching source photographs if desired. Edit a saved product and open Try-on previews. Choose season and side, download the model crop and actual product photo, generate or photograph a correctly aligned crop, and upload the result. Changing source photos invalidates previously saved previews. Visitors can dress both models with saved crops; missing previews are explicitly reported. Existing paired product photos, if present, are separately labeled. No live generation is performed.

## Optional offline generation
Install open-source FASHN VTON v1.5 and its weights following https://github.com/fashn-AI/fashn-vton-1.5 on appropriate hardware. Run `python tools/generate_tryon.py --couple autumn.webp --garment coat.png --side left --category tops --weights /path/to/weights --output autumn-left.png`. Check the image before publishing. Inference uses local compute and electricity, not a paid API. Neither model weights nor generated catalogue previews are bundled. Local inference, production migration, and live browser rendering require separate verification.
