# FORM FOUR — session handoff

## Latest: Admin working-day layer (2026-12-16)

- New `public/admin-v8.js` / `admin-v8.css` (loaded last in `admin.html`) wrap the existing admin functions; no Worker, database or endpoint changes, and `admin.js` only changed to stop a stray literal "null" appearing in the product form.
- Dashboard: "Needs your attention" from live data only (orders waiting to be processed, delivered orders without cash recorded, low stock, live products without photos, AI Studio results awaiting approval or failed). Each row opens the right filtered page. Empty state says nothing needs attention.
- Orders: status chips with live counts (also filter the existing table); order drawer shows a progress strip.
- Product editor: sticky live storefront preview (arched shop plate and rack thumbnail) that follows name, price, colour, collection, visibility and the main / cutout images in the draft.
- AI Studio: queue board with live counts (waiting, processing, ready for approval, failed), per-job stage and elapsed time, refresh every 8 seconds while a job is active; "Open" selects that product in the existing form. Existing upload, queue, approve and restore controls are unchanged.
- Accessibility and states: skip link, labelled main, focus moves to the page heading on navigation, `aria-busy` while loading, load failure shows an alert card with Try again, 40-44px targets on phones.
- Mobile: bottom tab bar (Home, Orders, Products, Studio, Menu) with live order badge.
- Verified: `npm test` (45), headless Chromium at 1440px and 390px against the scene-fixture preview (owner created with the test token): navigation focus, order chips, product edit and save (changed name persisted), live preview update, AI Studio queue board (runner not configured in the fixture, so only the empty state was seen), simulated API failure and retry. The order progress strip was exercised by calling `orderDrawer()` with a hand-made order object because the fixture has no orders. Queue rows with real jobs, and the local runner, were not exercised. No screenshot review of Campaign Studio. Not deployed; no production data touched.
- Not done: Campaign Studio, Collections, Inventory and Payments pages keep their existing layouts.

## One shared product view and fuller hanging garments (2026-12-16)

- `public/product-view.js` / `product-view.css` is now the only product view (homepage, Wardrobe, Fitting Room): swatches, sizes, quantity, loupe zoom, shop/arrow-key navigation through the filtered list (homepage passes `{list}`; elsewhere none). The copy in `shop-v5.js` / `shop-v5.css` and the `.qv` styles were removed. `window.FormFourProductView.show(p,{list})` is the entry point; `window.detail` still works.
- Wardrobe rail: garments are wider with a gentler turn (about 32deg instead of 77deg, no edge-on slivers), cloth lags the hanger with a second pendulum and slight skew, and a lighting sheen and fold shading are masked to the garment's own outline (`--garment` mask). New "See it worn" button (`wardrobe-worn.js`): an iris opens from the hanger into the piece's approved studio photograph; the button hides if that photograph fails to load. Escape or the close button returns focus to the trigger.
- Verified: `npm test`, headless Chromium at 1440px, 390px and reduced motion; real Fitting Room flow (Inspect look, expand piece, Product details opens the shared view); homepage arrow-key navigation. In the fixture the phone "worn" image is a broken test file, so on mobile the button correctly hides; the open-and-close flow was exercised on desktop and reduced motion. Pexels blocked; no real phone or Safari.
- Not deployed; no database changes.

## Wardrobe and Fitting Room art direction (2026-12-15)

- New `public/scenes-art.css` (both pages) and `public/product-view.js` (replaces `window.detail` on both pages; same layout as the homepage view: colour swatches, size chips, quantity, buy bar, Shipping/Returns/Privacy from store settings). Added loupe zoom: hover follows the pointer on desktop, tap or the Zoom button on touch and keyboard; the sheet is a bottom sheet on phones. Homepage keeps its own copy in `shop-v5.js` (not yet shared; consider merging).
- Wardrobe: ink masthead, bone paper, outlined italic index numeral, light cone and floor glow tinted by the selected garment, ink fittings chapter with a tone disc that drifts with the pointer, arched product plates. Fitting Room: outlined italic look numeral, pointer-steered light cone, tone-tinted side panel. Existing rail swing, lineup transitions, swipe gestures and bag flows untouched.
- Verified: `npm test`, headless Chromium at 1440px and 390px on both pages: product view opens from the Wardrobe inspect button, zoom, add to bag, no console errors, no horizontal overflow. In the Fitting Room the inspect button is hidden in the fixture, so the view was opened by calling `detail()`. Pexels images blocked; no real phone or Safari.
- Not done: Wardrobe rail garments are still slim by design of the rotating hangers; no change to the AI Studio, admin or backend. Not deployed.

## Art direction across all chapters (2026-12-15)

- New `public/art.css` / `art.js` (loaded after home.*): one system for every chapter after the opening: bone paper and ink bands, outlined italic section numerals 01-06 with scroll drift, big serif headlines with a masked rise reveal, pleat dividers, arched product plates (new pieces, shop), ink Collections / Colour studio / footer with a brass disc. Hanging Room, Lookbook and shop internals are restyled only at the section level; their components are untouched.
- From branch `v0/storefront-refinement` (14ac616), selectively taken: SVG heart icons for save buttons (`heart.svg`, `heart-filled.svg` plus the CSS mask rules) and the shorter atelier scroll (36vh per piece). Not taken: its index.html/home.js changes (older, would undo the opt-in rooms and iris story). Branch left unmerged.
- Verified: `npm test`, headless Chromium at 1440px and 390px (every chapter), reduced motion (headlines visible, no clip), save toggle, atelier height 5580px to 3492px. Pexels images blocked in build environment; collection card photographs therefore showed alt text in screenshots. No real phone or Safari test.
- Not redone: Wardrobe and Fitting Room pages, admin, the opt-in atelier/rotating-edit internals. Not deployed.

## Art direction pass, opening + first two sections (2026-12-15)

- Opening: a pleated drape parts over the page once per session (skippable; skipped with reduced motion or a hash link). It replaces the old brand opening (`.atelier-opening` hidden). Hero is now a bone-paper stage: oversized FORM / FOUR type that slides apart on scroll, a tone-coloured disc and pleat field that follow the selected garment, and a hand-drawn thread line, all original CSS/SVG in `home.js` / `home.css`. Real studio models still stand on top; custom admin campaigns still replace it.
- Section two: manifesto sits in a pinned scene; an iris opens from the centre and turns the paper page into the dark Rooms section, with the words lit through it (`.ff-m`). Reduced motion shows static text.
- Verified: `npm test`, headless Chromium frames at 1440px and 390px (drape, settled hero, scroll, iris at 35% and 70%). Pexels images blocked in the build environment; no real phone or Safari test. "AI-generated" signature art was not produced (no image model here); the artwork is procedural.
- Not yet redone in this style: sections after the story (rail, categories, shop, lookbook, footer). Not deployed.

## Storefront refinement (2026-12-15)

- Homepage: removed the abstract textile sculpture (`atelier.js` and its 3 tests) and the closing image band. The admin `closing_title` setting now drives the footer headline.
- The suspended atelier and rotating edit are opt-in (the "Two more ways to look" band, nav, footer, `#showroom` / `#runway` links), each with a close button.
- One product view for every homepage entry point (`window.detail` in `shop-v5.js`): colour swatches, size chips, sticky add-to-bag sheet on phones, Shipping / Returns / Privacy disclosures from store settings. Wardrobe and Fitting Room keep the older `detail()`.
- Collection cards show real thumbnails and counts (hidden when a collection is empty).
- Pause buttons for the ticker and campaign film; dialog is named and keeps focus when its content changes; add-to-bag flight now lands on the phone dock.
- Verified: `npm test` (45), headless Chromium at 1440px and 390px plus reduced motion, with the scene fixture. Pexels images were blocked. No physical device or Safari test.
- Still open from docs/COMPLIANCE-AUDIT.md (left for Codex): forced account at checkout, privacy notice at account/order data collection, security and legal items.
- Not deployed; no database changes.

## Cinematic homepage (2026-12-14)

- New `public/home.css` / `home.js`: full-screen menu, phone dock, hide-on-scroll header, opening scene from approved studio photographs, manifesto and three-room scroll story, draggable product rail (up to 10 pieces), new footer, self-hosted OFL fonts. New pieces now sit above the atelier.
- An owner's custom campaign image or video always replaces the generated opening. Without approved studio imagery the licensed stock hero remains. Story and opening use real products only.
- The manifesto line and the footer line "Made to be worn, not kept." are new copy, hard-coded; owner should confirm them.
- References and licences: docs/DESIGN-REFERENCES.md.
- Verified: `npm test`, headless Chromium with the scene fixture (desktop, laptop, tablet, phones including 320px and landscape, reduced motion, empty catalogue, custom campaign, interactions). Pexels images were blocked in the build environment. Not tested on a physical device or Safari.
- Wardrobe, Fitting Room, Hanging Room, AI Studio, transparency pipeline and backend unchanged (`tests/adapter.mjs` now serves fonts). Not deployed; no database changes.
- Possible next step: the homepage is still very long (several older showcase sections repeat the catalogue); consider trimming with the owner.

## AI Studio render quality (2026-12-14)

- `studio-engine.py`: new prompt, low-VRAM flags only when `sd-cli --help` lists them. `studio-quality.py` (new): full-body reference framing, garment trimming, coarse output checks.
- `studio-runner.py`: up to `render_attempts` (default 2) with low-memory crash retry and new-seed quality retry.
- Worker accepts fixed check codes and the used seed (no migration). Admin: garment / reference / result side by side, zoom, download, four-point checklist before approval, 512×768 preselected.
- Verified: `npm test`, `scripts/test-*.py`, local upload → approve flow with a stand-in `sd-cli`. **No real FLUX render has been run with these changes.**
- **Owner action:** pull on the runner PC, `pip install numpy`, restart the runner, then compare one job per category against the real garment and watch memory. Deploy when ready for the admin/Worker changes (the new runner also works with the old Worker).
- Limits and settings: docs/LOCAL-DRESSING-ENGINE.md. Not deployed; no database changes.

## Transparent asset pipeline (2026-12-14)

- New `scripts/asset-pipeline.py` (docs/ASSET-PIPELINE.md): real-alpha PNG, edge cleanup, trim and alignment; refuses doubtful images; never overwrites.
- `studio-runner.py` uploads the cut-out for approval, or the untouched render if it fails.
- Admin: transparency check and light/dark/checker review, original garment alongside, preview before publishing manual images, "Make cutout from main photo". Browser cleanup now anti-aliases edges.
- Verified: `npm test`, Python tests in `scripts/`, and a local upload → queue → runner → review → approve → storefront loop with a stand-in render.
- **Owner action:** pull on the runner PC, `pip install numpy` in its venv, restart the runner. Not yet run on Windows or with real FLUX output.
- Not deployed; no database changes. Admin changes need a deployment to go live.

## Fitting Room presentation (2026-12-14)

- Backdrop, floor and large look number follow the selected product's colour; wall shadows, floor reflections, spring lineup motion with depth, close-up cross-fades, larger serif typography.
- Phones: swipe in lineup and close-up, pull the summary bar up for pieces, drag the sheet handle down to close.
- A look whose approved photograph fails to load is now removed from the lineup.
- Verified with the scene fixture in headless Chromium (desktop, phone, tablet, landscape, reduced motion, empty, single, long name). Not tested on a physical phone. Not deployed.
- Wardrobe, Hanging Room and backend unchanged. Still pending: Hanging Room and Lookbook browser verification.

## Wardrobe motion (2026-12-14)

- `public/wardrobe-rail.js` (new): spring-driven rail with drag/swipe momentum, pendulum swing, depth, shadows and cloth movement on the selected garment; depth carousel at 680px and below. Broken images drop their hanger.
- Tone backdrop follows the selected product's colour; fitting transitions, swipe and pointer parallax; scroll reveals. Reduced motion disables movement.
- Verified with `tests/scene-fixture.mjs` in headless Chromium (desktop, phone, tablet, landscape, reduced motion, empty catalogue). Not tested on a physical phone. Not deployed.

The notes below are older history and may be outdated.

Snapshot: 2026-12-13. Branch `main`, HEAD `acbf5e1` (matches `origin/main` at handoff time).
Working tree: `public/campaign-experience.css` modified, `HANDOFF.md` untracked. Nothing committed, pushed or deployed.

## Completed changes

A contrast/cascade pass on the campaign storefront. All fixes are scoped to `campaign-experience.css`; no JS, Worker, D1, admin, dependency or asset changes.

1. **Lookbook section restored to its dark theme.** `experience.css`'s `.store .lookbook.section{background:#dcd4c7}` was beating `.campaign-store .lookbook`, leaving ivory headings on beige (~1.3:1). Selector is now `.campaign-store .lookbook.section`, so the section renders dark `#261b14` and the `02` watermark is visible.
2. **Textile "From the collection" names made readable.** `#textilePieces .hero-card span` inherited dark ink from base `.hero-card span`; added `color:var(--ivory)`.
3. **Hero index label made readable.** `hero-v5.css`'s `.hero-index span{color:#201e1b}` hid "THE FORM FOUR WARDROBE" on the dark hero. Added `.campaign-store .hero-index span:first-child{color:inherit;font-weight:400}`.
4. **Shop mobile "Filters" button made readable.** `.campaign-store .outline` forced ivory text on the light shop surface. Added shop-scoped ink color plus an ink hover state.
5. **Mobile new-arrivals names no longer truncated.** `.arrival-meta` becomes a two-column grid on mobile; names wrap fully, price stays right-aligned.

## Modified files

- `public/campaign-experience.css` — 8 insertions, 5 deletions (uncommitted).
- `HANDOFF.md` — this file.

## Verification performed

- `npm.cmd test` → **40/40 passed**, 0 failed (run twice after the CSS edits).
- Playwright Chrome at **1440×900** and **390×844**, against `node tests/preview.mjs` (port 8789): inspected hero, Lookbook, Shop, Textile and New Arrivals screenshots after the fixes.
- Scripted contrast scan over all visible homepage text → **0 flagged elements** (excluding gradient/media false positives).
- Mobile overflow check → `scrollWidth 390 = innerWidth 390`.
- Mobile filter interaction → `aria-expanded="true"`, `#shopPanel` opens.
- Computed colors verified: Textile name `rgb(244,238,229)`, Lookbook heading `rgb(244,238,229)` on `rgb(38,27,20)`, shop filter ink on paper.

Temporary screenshots were reviewed and deleted. No browser server is left running.

## Pending work and limits

- **Hanging Room is intentionally empty in the local preview.** `shared.js` `sceneCatalogue()` only accepts `/uploads/<48 hex>` and `/studio-image/<48 hex>` assets; the sample catalogue has neither. This is data-dependent, not a code regression. It needs verification with real catalogue uploads in a local D1 fixture — never production data.
- Not visually verified: Wardrobe, Fitting Room, admin dashboard, checkout flow.
- Text over photography was reviewed by eye, not by an automated accessibility tool.
- No screen-reader or 200% zoom pass was run in this session.
- Production deployment and live data remain untouched and unverified.

## Design references reviewed

- v0 **E-commerce** template category: https://v0.app/templates/ecommerce
- Premium Luxury E-commerce (editorial/magazine-style, Framer Motion): https://v0.app/templates/premium-luxury-e-commerce-template-Umx1e3VQmpL
- Thudarum luxury menswear (video hero, ticker, cart animation): https://v0.app/templates/GbCIenQlUAw
- GZ.STORE (collage hero, marquee, bold typography): https://v0.app/templates/gz-store-bold-gen-z-e-commerce-template-Y20i3BkT3nq

## Important decisions

- **Adapt, do not clone.** The existing V1/V2 identity and real catalogue were preserved. The storefront already implements the strongest applicable reference ideas (cinematic hero, ticker, shoppable Lookbook, product inspect/size/bag).
- Fixed the actual layering defects first rather than adding another visual layer. The root cause was campaign CSS losing specificity to earlier `experience.css` / `hero-v5.css` rules.
- No new dependency, API, cron job, payment or billing change.
- The removed couple/virtual-try-on feature remains removed.
- Windows tooling: `npm.cmd`, `npx.cmd`, global `playwright-cli.cmd`. Preview: `node tests/preview.mjs` on port 8789.

## Next implementation increment

**Verify the three product rooms with real uploaded assets, then polish the Hanging Room empty/loading state.**

1. Build a synthetic local D1 fixture containing products with valid `/uploads/...` pair images and `/studio-image/...` worn images (no production data, no secrets).
2. Open Hanging Room, Wardrobe and Fitting Room at 1440px and 390px; check rack motion, hanger alignment, inspect/size/bag flow, empty catalogue, hidden products and broken images.
3. Fix only verified gaps. Keep the local sample catalogue's empty-state copy as the acceptable fallback.

Fallback increment if real assets are unavailable: Lookbook interaction polish (crossfade between looks, keyboard hotspot behavior, mobile caption spacing) — scoped to `lookbook-v5.*` and `experience.css`.

Do not commit, push, deploy or run `npm run db:remote` without explicit approval.

## 2026-12-16 — security/privacy increment 1

Based on `0d8e78e` (latest admin layer). Preserves the storefront, rooms, product window, admin layouts and AI Studio generation pipeline.

- New additive migration `0011_admin_session_activity.sql`: 15-minute server-side idle expiry for owner sessions, four-hour absolute expiry unchanged. Real admin interaction/authorized POSTs renew the idle timestamp; polling and read-only asset requests do not. Old admin sessions are invalidated when 0011 is applied. Re-sign in. Existing schema without 0011 retains the old absolute timeout; the admin upgrade button supports the migration, but apply the migration before a future Worker deployment to enforce the new control from launch. No production migration/deployment performed.
- Generic media is owner-only until linked by an active product/gallery/branding or published campaign. Removed or archived-only links stop permitting guest GET/HEAD. Existing shared/cached copies cannot be revoked; current responses use no-store even for published uploads. Existing uploaded bytes and database records are preserved.
- New customer accounts need nonblank privacy text; checkout additionally requires nonblank terms, shipping and returns. The information is shown at collection and the bag displays the configured shipping/total. Existing sign-in and order history remain available. **Owner must populate truthful reviewed text via Legal & support before opening registration or ordering.** There is no automatic legal-policy generation, no marketing opt-in or claimed legal certification.
- Before: 45 local tests pass. After: 50 tests pass; syntax checked. Browser check attempted, Chromium executable missing; browser UI, device and live deployment still not verified. No dependency or binding changes. No paid services.
- Next: admin MFA with owner enrollment/recovery plan, benchmark versioned password hashing on Worker, bounded image validation, customer data access/correction/deletion/retention, age policy, optional consent only where applicable, local licensed campaign assets, full dependency/history scan and isolated staging verification. See compliance report update.

## 2026-12-16 — security/privacy increment 2

Based on `e8ff277`. Owner confirms India-only testing project, INR, planned returns/exchanges, COD plus future online payments. No real orders or paid provider authorized.

- Additive `0012_privacy_requests.sql` and admin upgrade support: private customer access/correction/erasure/grievance request queue under Admin > Legal & support, with owner replies and customer withdrawal of pending requests. No automatic deletion, correction, refunds or changes to order history. Owner must establish real request handling and retention before real use. Account access via password-confirmed JSON export (own profile, orders and privacy requests; no credentials or infrastructure data, bounded at 500 records per category with assisted access fallback).
- Account > Privacy & your data / Browser storage clears the current device's bag and wishlist; not a marketing consent control. Customer/admin requests rendered through text DOM APIs. India-only country validated on checkout and shown in delivery form. No live settings changed. No optional trackers added.
- Internal India test-project policy drafts: `docs/TEST-STORE-POLICY-DRAFTS.md`. Do not publish placeholder merchant policies. Existing blank-policy registration and checkout gates remain; actual merchant facts, reviewed policy text and operational decisions are still required before real ordering.
- Tests 50/50 before; 57/57 after. Local Node/SQLite/KV fixture tests and syntax/source wiring, no real browser or Cloudflare verification (Chromium executable unavailable here). No new dependencies, production migration, deployment, paid services or real data. Apply migrations 0011 and 0012 and test on isolated staging before deployment.

## 2026-12-16 — India delivery and returns

Based on `f44e46e`. The owner requested state/UT-wide delivery with optional PIN exceptions, selected-PIN mode, shopper availability checking, seven-day return/exchange requests, and bank refunds.

- Admin > Delivery coverage lists 36 states/UTs. Choose Entire state / Selected PINs only / Not delivering. Per-state searchable, paginated PIN list supports Allow, Exclude and Reset. Changing enabled modes preserves explicit rules; remove disables the state and clears specific rules. The bundled 18,839 unique PINs (18,890 state/PIN pairs, 51 conflicting PINs) are a licensed frozen reference, not an exhaustive or live India Post/carrier lookup. Conflicting PINs require explicit owner verification. See `docs/PIN-DIRECTORY.md`. No external location or PIN requests; shoppers enter a PIN on product pages, in the bag, or during checkout.
- Additive `0013_delivery_coverage.sql`: all states initially off until the owner enables them. Checkout requires directory-matched state/PIN and enabled coverage, rechecked atomically with the existing inventory reservation. Old completed orders and idempotent retries remain accessible. Existing local tests choose a synthetic Maharashtra destination, never change production. New orders are not opened automatically.
- Additive `0014_returns.sql`: captures delivery event time for future deliveries, then permits item/quantity return or exchange requests and tracks pending, approved, received, rejection/withdrawal, exchange completion, fictional refund completion. Seven days from recorded delivery for ordinary fit/change-of-mind requests; specific problems/other circumstances and historical deliveries without timestamps require manual review. Owner can view requests in Admin > Returns & exchanges. No stock restocking, dispatch, refund or payment transfer is automatically performed. Item value is a reference, not a finalized refund amount.
- Bank details: disposable preview/test adapter enables `REFUND_TEST_MODE=1` only in mock environment. Shopper can submit **only fixed fictional bank details** after approval. No real account or IFSC numbers are accepted or stored; only a demo-submission flag. Owner may simulate payout after marking receipt and COD collection. Deployed Worker has test mode off unless explicitly configured by owner; no live bank payout/provider is implemented. Do not enable test-mode flags in a real store.
- 57/57 before, 64/64 after local regression tests; source syntax verified. Browser/device and real D1/worker not verified (Chromium executable missing). No deployment, live policy changes, production migration, payment activation, real financial/customer data or paid integration. Apply migrations 0011–0014 and configure coverage with verified shipping rules before an approved future deployment.

## Shipping charges (2026-12-16)

- Migration `0015_shipping.sql`: `shipping_rules` table, `orders.charges` column, and a replaced `order_guard` trigger. Run `npm run db:local` / `db:remote` before use; without it checkout uses the flat fee.
- `src/shipping.mjs`; `GET delivery/quote`, `GET|POST admin/shipping`; admin form under Payments; checkout shows the breakdown before confirmation. Free delivery applies at or above the threshold and does not waive the COD charge.
- Verified: `npm test` only. No browser or mobile check. Not deployed.
- Still to do: order tracking, return/replacement shipment tracking, invoices and merchant details. Order history does not yet itemise delivery and COD charges.

## Order tracking, invoices, checkout fixes (2026-12-16)

- Fixed: checkout `submit`/`cost`/`refresh` were block-scoped inside `try` and unreachable by the submit handler.
- Checkout now rejects the order atomically if shipping rules or the flat fee change after pricing (`shipping_revision`).
- Migrations: apply `0015` then `0016` (`0016` backfills only `placed` and recorded delivery events).
- Tracking (`src/tracking.mjs`, `public/tracking.js`): order stages incl. confirmed, packed, out for delivery, returned; courier/number/https link; pickup and replacement legs. Order history and admin order drawer show timelines and itemised delivery/COD.
- Invoices: `/api/invoice?order=ID[&download=1]`, printable HTML, not a tax invoice, no GST fields. Merchant details under Payments.
- Verified: `npm test`; `python3 tests/ui-checkout.py` (checkout, order history, admin tracking update; 1440px and 390px; no page errors).
- Not verified: other browsers, screen readers, invoice print layout, return tracking screens in a browser, real D1. Privacy data export does not include tracking events. Not deployed.

### Integration verification (2026-12-16)

- Independently reviewed the cumulative Claude ZIP against the delivery/returns baseline `36ecf11`. Fixed the outstanding customer data-export gap: password-confirmed exports include only the customer's own shipment events, courier references and itemised order charges, with bounded export sizes and assisted-export fallback. Also reject tracking links containing embedded credentials; show the current tracking stage even for orders with limited historical events.
- Shipping migration `0015` replaces the historical flat-fee trigger; the complete upgrade requires `0016` for atomic shipping revision checks. Pricing and shipping-rule writes fail closed in the intermediate schema. New tests cover the upgrade with existing orders, cross-account export isolation and concurrent flat-fee changes. Apply both migrations to a disposable local database first. Production migration/deployment requires separate approval.
- Independent local SQLite regression suite: **72 passed, 0 failed**; JS syntax checked. Claude reported desktop/mobile browser smoke tests on the supplied ZIP, but the integration environment has no Playwright Chromium executable, so browser tests could not be independently rerun after the final changes. Real D1, real devices, invoice print layout and return/exchange UI remain unverified. Tracking is manually recorded, not courier-synchronised; returned is a timeline milestone, with underlying fulfilment status retained for existing refund and return workflows. Printable order summaries are not tax invoices. No actual refunds, payments, courier requests, production changes or paid services.

## Readability, tracking UI, guest checkout, notifications (post-06d6fca)

Local only. Not committed, not deployed, no production data touched. 78 automated tests pass (72 existing + 6 new in `tests/notifications-guest.test.mjs`).

**Added / changed**
- `public/readable.css` (new): dialog-scoped AA colour tokens. The dark campaign theme sets a pale `--muted` (#b8aa9a) that made modal text ~1.8:1 on paper; outline/plain buttons were ivory on paper (~1.1:1). Fixed with `#modal`-scoped colours, 16px inputs, AA placeholders, visible focus rings.
- `public/ecommerce.css` (new, also loaded by admin): availability states (✓/✕ plus colour, not colour alone), ledger-style charge breakdown, status badges, window banners, tracking timeline, notification list.
- Checkout: charges shown as a ledger (Items, Delivery, Cash on delivery charge, Estimated delivery, Total) with an availability banner; returns form states the seven-day window and shows errors inline (`role=alert`); order history has loading, empty and retry states.
- Tracking (`public/tracking.js` rewritten): horizontal/vertical timeline for order, return pickup and replacement legs, timestamps, courier + link, `aria-current`, screen-reader state text. `GET /api/tracking` now also returns `legs` with only the applicable next steps.
- Admin tracking editor: per-leg "Mark <next step>" buttons (cancel asks for confirmation), courier fields hidden once a leg is finished. The old duplicate "Mark processing/shipped" buttons were removed from the order drawer (they could skip "packed"). The legacy `admin/order` endpoint is unchanged.
- Order summary (`src/tracking.mjs`): A4 print stylesheet, repeating table header, rows and totals never split across pages, merchant block, courier details, Items/Delivery/COD/Total. No discount row (the store has no discounts) and no tax fields; it says it is not a tax invoice.
- Guest checkout: `POST guest/start` creates a customer session with a placeholder `guest-<hex>@guest.invalid` account (no real email stored, rate limited, needs published privacy policy, refused for signed-in users). `POST guest/claim` converts it to a real account (email/password validated, existing emails refused with 409), keeping orders. Orders stay owner-only. Session and admin views show "Guest checkout". `scheduled` deletes guest users with no orders and expired sessions.
- Notifications: migration `0017_notifications.sql` (additive). SQL triggers create notifications only from real `order_events`, `shipments`, `return_requests` rows; nothing is back-filled. `GET notifications` and `POST notifications/read` (owner only, validated ids/all). Account button shows an unread count; Account > Notifications lists and marks read. Retention 180 days. No external messages.
- `tests/ui-audit.mjs`, `tests/ui-audit-walk.mjs`: local browser audit harness (contrast, overflow, console/network errors). Not part of `npm test`.

**Verified in a browser (local Chromium, synthetic data)** at 1440, 820, 390 and 844x390 landscape: bag, checkout (available and unavailable PIN), order placed, order history through all tracking stages, return form, approved return, notifications, guest choice and guest checkout, admin home/orders/order drawer/payments/products/AI Studio. No horizontal overflow, no console errors; only expected 400s for the unavailable-PIN quote. Contrast scan: 0 failing text nodes on all these screens except the bag modal at 820/844 widths, where the scanner reads the dialog at opacity 0 during its opening animation; the screenshot and computed colours (#1d1713 on #eee5da, about 14:1) are fine. A4 print: a 22-line order exported to a 3-page A4 PDF with repeated headers and unsplit totals.

**Not verified**
- Real phones, Safari/Firefox, screen readers (labels/roles added, not tested with AT), real Cloudflare D1, reduced-motion screenshots of the new screens (the pulse is gated by `prefers-reduced-motion`).
- Homepage hero text contrast on image/gradient backgrounds (scanner skips gradients); not reviewed this pass.
- Wardrobe and Fitting Room dialogs share the modal so get the same fixes, but their pages were not re-walked.
- Tracking steps for return pickup in admin were tested through the API tests, not clicked in a browser.

**Remaining limitations**
- Guest orders are reachable only while the browser session lasts unless the guest creates an account; there is no emailed order lookup by design.
- Apply `0017_notifications.sql` before deploying; the endpoints return an empty list without it.
- No discount codes exist, so summaries have no discount line.

## Server wiring for accounts, discounts, inventory (2026-12-17)
- Wired `account.mjs` / `discounts.mjs` into the Worker: account and guest-recovery routes, `checkout/quote`, discount at checkout, invoice discount line, discounted refund value, size guide/care, saved addresses in privacy export, out-of-stock exchange approval returns 409.
- Test adapter applies 0018 and uses an in-memory mail outbox. One notification fixture gained L stock.
- `npm test` passes (Node/SQLite only). No browser check, no deployment.
- Pending: load `account.js` / `admin-discounts.js` in the HTML pages, coupon field in checkout, 0018 in `schema.mjs` (admin upgrade button) and `REQUIRED`, shopping/search, stock indicators, contrast review.
- Apply migration 0018 (after 0017) before any deploy.

## Storefront screens (2026-12-17)
- Loaded `account.js` and `admin-discounts.js`; added profile, recovery, forgot-password entry points, coupon field and discount line, size filter, card sizes/low stock, fit/size guide/care editing, admin Discounts page, restock button. Fixed the dark header wordmark.
- Local Chromium at 1280 and 390 px, synthetic data: admin creates a discount; guest applies it, orders and recovers the order with the code; registered customer saves a profile. No page errors.
- Not browser-tested: address save/delete, verification and reset screens, restock button, product info editor, size filter. Full contrast review of hero, Wardrobe, Fitting Room and Hanging Room is still open. External stock photos could not load offline.

### Migration 0018 upgrade
- Back up D1, apply 0015–0017 first, then run `migrations/0018_accounts_discounts_inventory.sql` once with `wrangler d1 execute <DB> --remote --file=...`. It is not safe to re-run and is not in the admin "Apply database update" button.
- Tested on a fresh in-memory SQLite database only, not real D1 or a populated copy. No real mail provider exists; verification and reset work only with the test outbox.

## Shop-first homepage (2026-12-18)
- Approved design: short permanent cinematic hero, with a single skippable 1.5-second session intro and six-second silent brand-artwork loop; no default catalogue-dependent model/garment scene. The actual shop grid, search, filters, product-detail and bag actions follow the hero immediately. Editorial rooms remain below.
- See `docs/OPENING-SHOP-FIRST.md` for implementation, media provenance, custom campaign behavior and playback fallbacks. The generated silk image and animated-still film are self-hosted. No new external service, secret, dependency, database migration, admin route or Worker binding.
- Automated verification: 98 tests passed, including shop placement, permanent hero, campaign fallback, motion preferences, media serving and the pre-existing backend regressions. The owner reviewed the standalone mock-data preview; actual desktop/mobile browser visual verification is pending because this environment's Chromium executable was missing. The preview is not a production checkout.
- Next work: fresh security/production audit and browser regression checks with synthetic data. Revisit previous outstanding privacy, inventory/payment/order and access-control checks against the current source; do not assume prior mock results prove live behavior. No migration is required specifically for this frontend change. Deploy only with separate authorization.

### Retail-first simplification (2026-12-18, review pending)
- Replaces the autoplay silk hero and blocking opening with a compact, still-photography banner. The original generated material study is a permanent, non-product decorative asset at `public/opening-assets/retail-editorial.webp`; no outside stock photos or video are loaded. Published campaign stills and their focal points are still supported. Uploaded campaign videos and category campaign data remain saved but no longer render on this homepage.
- Catalogue follows immediately. Removed manifesto/three-room story, stock-image “Find your form,” ticker, duplicate arrivals and large closing headline. Previous rooms are opt-in via footer links/deep links; wardrobe and fitting-room routes retained. Filters collapse until requested.
- Bag and checkout presentation is revised in shared `app.js` and `retail.css`, also loaded on wardrobe/fitting pages. Existing server quotes, availability, guest/account, discount, order, payment mode and policy gates remain authoritative; no new payment method, database, migration or deployment changes. Quote changes disable submit until re-quoted.
- Visual references: Dribbble lazy kar / LazyInterface “Ecommerce app design mobile app” (item thumbnails, quantities and summary hierarchy), plus minimal fashion storefront concepts. Original layout and palette, not a replica.
- Automated tests include opening/photo fallback, no compulsory content, room selection, bag and quote summary. Desktop/mobile Chromium visual verification remains pending because the local browser executable is missing. Review offline preview before pushing.
