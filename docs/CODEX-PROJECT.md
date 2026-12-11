# FORM FOUR project handoff
Snapshot: 2026-12-11. GitHub `punit123ae/CLOTH-WEBSITE`, verified main `0c284f518c0c94ccc87ed542abebe5fbb79558ad` (couple/try-on removed, catalogue and rail preserved). Recheck HEAD before work; this is not a live status feed.

## Owner goals
- A premium apparel store hosted remotely, not dependent on the owner's PC. Maintain current Cloudflare deployment (`form-four-store.punitmotwani25.workers.dev`); `/admin` is the existing dashboard.
- Use actual product photos and automatic catalogue updates. Admin should remain straightforward for adding/removing/hiding products, photo editing/background removal, gallery, samples, inventory and orders. Verify specific capabilities in source before claiming completion.
- Prefer exact visual fidelity to supplied original design, not generic ecommerce templates or unrelated replacements. Do not sacrifice usability for animation. The user has repeatedly rejected redesigns that ignored source references.
- The original V1 and V2 archives are separate reference inputs. Ask the owner to attach/provide them when needed. Do not assume the current repo contains their original artwork or source. Exact original images may have been linked externally and rights were unverified.

## Roadmap (working labels, not certified completion)
1. Homepage hero — existing implementation; preserve unless requested.
2. Shop/catalogue — existing implementation; preserve filters, product detail, saved items and bag.
3. Couple/virtual try-on — intentionally removed from production source by owner request. Do not revive.
4. Interactive Lookbook — existing `lookbook-v5.*`; improvements pending owner request.
5. Colour Studio — existing `studio-v5.*`; improvements pending owner request.
6. Moving clothing rack — next priority. Use V1/V2 reference, preserve original movement, hanger alignment, typography and interactions. Actual products drive the rack; avoid fake garment artwork.
7. Admin dashboard — existing v7 and media/sample modules; keep stable.
8. Realistic sample product management — existing sample functions; no unlicensed photo imports or paid provider by default.
9. Ecommerce — improve existing flows only on request. Current README specifies cash on delivery (disabled until configured), no live payment gateway or tax/shipping integration. Don't activate payments or collect new sensitive data without approval.
10. Security/performance/testing — ongoing work; full production audit not certified.

## Important history
- Free try-on experiments relied on an unverified external service and remote artwork; the owner rejected visual approximations. The feature is now removed; historical database fields/migrations remain to avoid destructive changes.
- Current schema migrations 0001 through 0006 are recorded in the repository. 0006 is historical try-on data, not a requirement to revive the feature. No migration 0007 is assumed.
- Latest removal commit was verified on GitHub; full regression and live deployment were not verified in that interaction.

## Local workflow
Use package.json scripts and README, rather than guessing commands. `npm ci`, `npm test`, `npm run db:local`, `npm run dev`. For quick disposable browser checks `node tests/preview.mjs`. Local development uses private local setup secrets; never copy them into commits or prompts. Production deployment needs separate authorization and account/billing verification.
