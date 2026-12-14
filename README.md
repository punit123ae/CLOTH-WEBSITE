# FORM / FOUR — V3 Cloudflare edition

A configurable apparel storefront, Worker API, D1 catalog/accounts/orders, and Workers KV media. Not a static Pages ZIP. No Python server. Client must own the hosting account, domain and merchant account. No live online payment gateway or automatic tax/shipping service is included. Cash on delivery is supported and is disabled until configured. This is a deployment candidate, not an independently audited production release.

## 1. Windows setup

Install Node.js 22 LTS or newer from https://nodejs.org/ (use a supported LTS release). Open CMD inside the extracted directory containing `package.json`. Run:

```
npm install
npm test
```

### Local development (persistent local D1/KV)

The D1 ID is prefilled for your existing database. Replace the KV ID placeholder before running Wrangler.

Create `.dev.vars` in the project root with `SETUP_TOKEN="<your own random secret of at least 32 characters>"`. Do not commit or share it. Generate a random token using `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and copy it privately.

```
npm run db:local
npx wrangler d1 execute DB --local --file=sample-catalog.sql
npm run dev
```

The sample catalog command is optional; it is intended for visual testing only. Sample products cannot be ordered. Open the localhost URL Wrangler prints (usually http://localhost:8787), then `/admin`. Select Create first administrator, enter your local setup token, email and a unique password of 12+ characters. The setup option disappears after the owner is created. Never use the test adapter's hardcoded token in production.

If you only want a disposable preview without Wrangler, run `node tests/preview.mjs` (Node 22+), then visit http://127.0.0.1:8789. That preview is for developers, resets on restart, and is not a hosting server. Its setup token is a test fixture in tests/adapter.mjs.

## 2. Cloudflare deployment (client-owned account)

Use the client's Cloudflare account and verify billing/plan eligibility with the account owner. Workers KV has daily and storage quotas; Workers CPU-intensive password hashing may require a paid Workers plan. Check usage and limits before opening publicly. Do not use a plain drag-and-drop Pages upload.

```
npx wrangler login
npx wrangler kv namespace create form-four-media
```

This customized configuration already contains the D1 database UUID from your deployment. Keep the existing DB; do not recreate it. Replace REPLACE_WITH_KV_NAMESPACE_ID in wrangler.jsonc with the namespace ID returned by Wrangler. If Wrangler offers to edit your configuration, decline. Ensure D1 is bound as DB and KV as MEDIA. Images are served by the Worker. Run:

```
npm run db:remote
npx wrangler deploy
npx wrangler secret put SETUP_TOKEN
```

At the secret prompt paste a new unique random 32+ character token, different from the local token. Do not use the placeholder, do not place it in wrangler.jsonc, and do not expose it in screenshots. The deployment initially has an empty catalog and ordering disabled. Open the HTTPS URL printed by Wrangler, then `/admin`, create the first administrator, and verify you can sign out and sign back in. Delete the one-time setup secret:

```
npx wrangler secret delete SETUP_TOKEN
```

The database's unique admin index and API check also prevent a second bootstrap account. There is no public admin registration or default admin password. Admin password reset is not implemented: document an owner-authorized recovery process before handoff. Do not manually modify production passwords without a recovery plan.

Cloudflare dashboard > Workers & Pages > select the Worker > Domains (or Settings > Domains & Routes) > Add custom domain. Select the client's domain/subdomain in its Cloudflare zone. Cloudflare manages DNS and TLS for a custom domain. Verify HTTPS, then optionally disable workers.dev in config (`workers_dev: false`) only after custom-domain verification. Re-deploy changes using `npm run deploy`. Do not recreate the DB on every deployment.

Official docs:
- https://developers.cloudflare.com/workers/static-assets/
- https://developers.cloudflare.com/d1/get-started/
- https://developers.cloudflare.com/d1/reference/migrations/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- https://developers.cloudflare.com/kv/get-started/

## FORM FOUR AI Studio

- Apply migrations `0009_ai_studio` and `0010_ai_studio_jobs` using the existing database update process. In **Admin → AI Studio**, upload commercially cleared adult reference photos into the two permanent slots. On a real product, upload an original garment photo and choose its reference and garment category before saving. Transparent pixels are preserved; simple uniform backgrounds can be removed in-browser. Checkerboard previews are detected and left untouched; use the original transparent image rather than treating a visible checker pattern as transparency.
- Manual overrides work immediately, without a runner. With a runner configured, queue jobs in AI Studio and refresh status to see preparation/rendering stages, attempt count, seed, output size and measured generation duration. Results stay private until approved. Regeneration preserves the last approved image; restoring the original cancels any pending job. A new original product photo supersedes the studio override. Product-driven sections use approved imagery; specifically authored campaign media, editorial assets and rack cutouts stay intact.
- The queue runs on the existing Cloudflare D1 database and media uses existing KV, subject to current account quotas. There is no native Cloudflare Queues binding, third-party inference API, or recurring cloud job. Work waits in D1 while the PC is off. The runner checks every two minutes when idle, processes one job at a time, renews its lease while running, and can reclaim interrupted work after five minutes, with up to three attempts. Interrupted inference restarts from inputs, not from a GPU checkpoint. Failed jobs can be retried from admin. Old or replaced private KV assets are not automatically purged; do not use photos requiring automatic deletion.
- The model weights are not bundled; the local FLUX adapter is in scripts/studio-engine.py. **384×576 and 512×768** completed single-image tests on the target PC (Ryzen 5 5600, 8 GB RAM, GTX 1650 4 GB), but both reported memory pressure. 768×1152 remains locked. Repeated runs, garment categories and unattended stability still need verification. See docs/LOCAL-DRESSING-ENGINE.md. The worker cannot perform that hardware benchmark from its hosted environment. No results are fabricated when an adapter is absent; confirm commercial terms for model code and weights before enabling or using them.
- For authorized rollout, set Worker secret `STUDIO_WORKER_TOKEN` to a fresh random 64-character lowercase hex token. Keep JSON config outside the repo and readable only by the runner's Windows account; include `origin` (exact HTTPS storefront origin), `token`, `engine` (absolute path to a reviewed Python adapter), `engine_verified` (true only after manual review/benchmark), and optionally `timeout_seconds` (default 1800) and `render_attempts` (1–3, default 2; see docs/LOCAL-DRESSING-ENGINE.md). Run with Python 3.12 in the adapter environment: `python scripts/studio-runner.py --config <private-config-path>`. The runner passes model/garment temp-file paths and gender/category as fixed CLI arguments; resolution, seed and a garment-preservation instruction are provided as `FORM_FOUR_RESOLUTION`, `FORM_FOUR_SEED` and `FORM_FOUR_DRESSING_BRIEF` environment variables. The adapter must explicitly consume those settings and write a real PNG (up to 4 MB); the instruction is not itself a guarantee of model fidelity. Use trusted local dependencies and no paid services. `scripts/register-studio-runner.ps1` schedules one limited-account instance at Windows startup with restart-on-failure. Configure token/config ACLs locally, reboot-test offline recovery and retries, and do not put the token in task arguments or commit it.

## 3. Store owner workflow

1. Admin > Brand & collections: brand name, tagline, intro, logo, accent, collection labels, currency and contact.
2. Products & inventory: add a product, upload a JPEG/PNG/WebP (<4 MB), description, minor-unit price through the normal price field, sizes and quantities, colour and collection. Archive instead of deleting referenced products; archive can be reversed by setting the product visible. Sample products are not purchasable. Use real licensed product photos, ideally transparent-background images for the rail and lookbook.
3. Legal & support: enter actual client-approved text and applicable policies. Empty policy text is not a finished legal page.
4. Payment settings: set flat shipping in minor currency units (100 = 1 major currency unit), confirm currency, COD availability and shipping region manually. Enable cash on delivery only after legal, fulfilment, pricing and tax checks. Display prices inclusive of any applicable tax if required; there is no tax calculation engine. The current checkout does not restrict shipping countries or calculate carrier rates.
5. Place a controlled real COD order with client consent. Verify quantities, totals and the order management workflow. The owner can mark processing, shipped, delivered, and separately confirm cash collected. Cancellation restores reserved inventory; delivered orders cannot be cancelled in this workflow.
6. Keep the customer account and order data private. Arrange backups, retention, customer support, recovery, access logging, monitoring and breach response with the client before launch. D1 migrations create the schema; this package does not import V2 customer data or inventory.

## 4. What was implemented and what is not

- Unified warm editorial look, serif headlines, depth/perspective cards, animated lookbook, expandable colour studio, image-preview lab, continuous right-moving straight rail with click pause/resume. Reduced-motion users see a static rail. CSS 3D effects are not true 3D mesh models.
- Browser-first owner bootstrap, customer authentication, admin catalog and inventory editing, KV uploads, editable store branding and policies, account order history, saved items and cart, COD checkout, fulfilment and payment status tracking.
- Parameterized SQL, scrypt password hashing, hashed session tokens, HttpOnly/SameSite cookie and Secure on HTTPS, CSRF and same-origin validation, database-backed rate limits, restrictive CSP, restricted upload formats and size, order ownership and admin checks. Uploads check magic bytes, not full image decode/malware scanning; only owner can upload. Stronger password KDF configuration and production CPU measurements should be reviewed. SQLite triggers reserve inventory and check pricing atomically; product revisions prevent stale inventory edits. Daily scheduled cleanup of expired sessions/rate rows.
- Missing: card/UPI/payment-gateway integration, email verification/password recovery/order email, shipping tracking/carrier automation, tax calculation, returns/refunds automation, full security audit, load testing, and a verified Cloudflare deployment. Do not accept payments or public orders until the client approves the necessary launch checks. No card details are collected.
- Tested: 4 local Node/SQLite API test groups (bootstrap/login, authorization/CSRF, catalog/checkout/idempotency, stale stock, cancellation, delivery, recorded payment, headers). Node syntax checks. Actual D1/KV deployment not tested; adapter does not guarantee runtime compatibility. Chromium browser navigation was blocked by environment policy, so desktop/mobile layout and end-to-end interaction testing remain necessary.

## Phase 7 admin
Run `npm run db:remote` once to apply `migrations/0004_admin_v7.sql` (additive; no data reset). Until then the store and admin work, without galleries, hotspots, ordering and the extra branding fields.
