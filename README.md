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
