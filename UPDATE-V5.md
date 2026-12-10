# FORM / FOUR V5 — Objects in Motion

This is an in-place update for the deployed V3.1 (KV) or V4 store. It includes the V4 migration and public assets for stores that have not installed V4 yet. **The archive intentionally omits wrangler.jsonc, .dev.vars, node_modules, secrets and sample-catalog.sql** so it does not overwrite deployment configuration or seed/reset existing data. Do not extract into an empty project; extract into the existing Cloudflare project directory.

## Deployment (Windows CMD)
1. Back up the project directory and export the D1 database to a private location (contains business/customer data). Keep credentials private.
2. Extract the archive into the existing project folder, replacing matching files. Keep the current wrangler.jsonc and package.json.
3. Run `npm run db:remote` (V4 migration will be applied if missing; if already applied there are no new schema changes). Confirm if prompted.
4. Run `npx wrangler deploy`. Once successful, refresh storefront and /admin with Ctrl+F5. No new database, namespace, setup token, or R2 subscription is needed.
5. Admin > Products & inventory > Show all samples. This restores only existing sample records. If they were permanently deleted, the original sample-catalog.sql can reinsert them; it is not necessary for hidden products. Sample pieces are display-only and not eligible for checkout.

## Changes
- Filter by visibility, collection, sample, low stock, sold out; sort catalog; select displayed items (max 90 per selected action).
- Show/hide samples in a single admin-only request; restore all, hide all, delete all; per-row show/hide/delete; selected deletion requires typed confirmation. Never-ordered items are deleted; ordered items are archived and retained for inventory restoration and history. Images remain in KV.
- Duplicate opens a new hidden product with zero stock, editable before save. Catalog CSV export of displayed rows, formula-prefix escaping. Search and filter orders, export displayed order summaries without customer addresses, search customers. Existing dashboard lists are capped at 500 orders/customers, not lifetime analytics.
- Canvas perspective projection, hero/product tilt, scroll reveals, fly-to-bag animation, right-moving infinite rail with speed control and pause on product open; reduced-motion preference honored. No third-party runtime or paid animation service. Garment assets are still 2D photos/illustrations, not true 3D meshes.
- Existing image cleanup and paired-model preview retained. Plain-background removal is heuristic and virtual styling is illustrative unless an actual paired photo is uploaded.

## Tests and limitations
`npm test` in the full project with Node 22.13+ runs the SQLite-adapter and image tests. All 8 passed during creation. JS syntax checks passed. Browser navigation blocked by environment policy, so visual and live Cloudflare testing remain necessary. No production account was accessed or changed by this update. Live online payments, email recovery, legal review and client-specific media remain pending from prior releases. Keep checkout disabled until ready for real orders.
