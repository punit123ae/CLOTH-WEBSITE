# FORM FOUR — repository instructions

## Mission and working agreement
- This is the FORM FOUR apparel storefront, repo `punit123ae/CLOTH-WEBSITE`. Work from the actual checked-out Git revision, not an old ZIP or a remembered implementation. Owner prefers finished working code, concise summaries and narrow, reversible changes.
- Read `docs/CODEX-PROJECT.md` for project history and the current roadmap. Use the matching repo skill for visual restoration or safe releases. These documents are instructions, not proof of current implementation; inspect source first.
- Before editing, check `git status --short`, current branch and recent commits; preserve all user/Claude/Codex changes. Read the relevant HTML, JS, CSS, backend and tests. Scope the requested feature; do not silently revamp other sections.
- Implement rather than merely audit when asked to fix. For complex tasks keep a short plan and record acceptance checks. Work in small verifiable increments. Do not claim tests or deployment succeeded without evidence.
- No paid external APIs, mandatory credits, new recurring jobs, billable services, production dependency changes or billing configuration changes without explicit approval. Verify provider availability, API contract, commercial-use permission and costs before proposing integration. Do not scrape or copy unlicensed third-party artwork. No fake AI results.
- Never read out, print, upload or commit secrets, `.dev.vars`, tokens, passwords, production DB exports or customer information. Do not expose admin data publicly. Keep production bindings, existing data and authentication intact. Use synthetic test data.
- Do not push, deploy, change remote databases, or enable live ordering unless explicitly requested. Prefer reviewable diffs; if the user explicitly requests main, use a normal fast-forward push after checks; no force-push. Keep GitHub push and actual Cloudflare deployment separate.

## Architecture
- Native HTML/CSS/JavaScript frontend in `public/`; Worker API in `src/worker.mjs`, schema updates in `src/schema.mjs`, image-source integration in `src/photos.mjs`.
- Cloudflare Workers static assets + D1 binding `DB` + KV binding `MEDIA`; `wrangler.jsonc` points at existing deployment. Do not recreate these resources or change IDs casually. No local Python server in production.
- `public/index.html`, `app.js`, `shared.js`, `style.css` are common storefront files. Per-section code is in `hero-v5.css`, `motion-v5.js`, `shop-v5.*`, `lookbook-v5.*`, `studio-v5.*`, `rail-v5.*`.
- Admin: `admin.html`, `admin.js`, `admin-media.js`, `admin-samples.js`, `admin-v7.css`, `image-tools.js`. Reuse existing product editors, API, images and storage; don't make a parallel admin or duplicate catalogue.
- Product records include real images, collection, garment kind, stock, price (minor units), visibility, extras/gallery/hotspots where supported. Reuse existing product-detail and bag actions. Samples stay non-orderable. Do not remove collection names or historic fields just because a visual section was removed.

## Design constraints
- Premium editorial fashion experience: strong typography, refined depth and motion, clean imagery, minimal controls. Follow the supplied V1/V2 reference exactly when asked to restore a section, not merely a similar aesthetic.
- Compare original markup, CSS dimensions, font stack, asset paths, animation curves, interaction and screenshots before changing the visual. Use only owned/licensed images. Be explicit if original external images are unavailable; do not silently substitute unrelated photos.
- The couple/virtual-try-on feature was deliberately removed. Do not restore it, its UI, API, cron or external artwork unless separately and explicitly requested. Preserve its historical DB data without exposing it.
- Current next priority is the moving clothing rack (Section 04). When asked, restore V1/V2 rack appearance, integrate actual uploaded active products, make new products appear automatically, and reuse product inspection/size/bag flow. Keep Lookbook, Colour Studio, Shop, Hero and admin unaffected.
- Mobile and desktop: respect reduced motion, keyboard operation, touch/drag, focus, layout, image proportions, pointer-event layering. Avoid constant expensive canvas/animation work offscreen. Test long names, empty catalogue, hidden products and broken images.

## Verification
- Node.js 22+ (supported LTS). `npm ci` for lockfile-based install; `npm test` runs `node --test tests/*.test.mjs`.
- `node --check` for changed `.js`/`.mjs` files. `npm run db:local` and `npm run dev` for local Worker development. `node tests/preview.mjs` is a disposable local preview, not production.
- For visual changes actually open a local browser; check desktop (1440px) and mobile (390px), screenshots, console errors and network failures. If browser unavailable, mark visual tests unverified. Use no real customer/order data.
- Validate origin/CSRF/auth, stock and order state, media access, sample restrictions, D1 compatibility, data preservation and old routes when relevant. Migrations additive and backward compatible; preserve migration history and test clean + upgraded DB. Do not run `npm run db:remote` or `npm run deploy` unless approved, with backup and rollback strategy.
- Final report: changed files, behavior, real commands and results, visual evidence if relevant, remaining limits, migration/deploy steps and commit SHA only if actually pushed. Do not infer production health from mocks or syntax checks.

## Design documentation
- For visual work, read DESIGN.md and MOTION.md when relevant. Treat their current-state sections as observations and proposed directions as optional, never as feature authorization.


## Windows development environment and workflow
- This workspace runs on Windows. Use `npm.cmd` and `npx.cmd` for npm tooling; do not change PowerShell execution policy or use policy-bypass flags.
- Verified toolchain: Node.js 26.15.0, Python 3.12.0, npm/npx 11.21.3, standalone FFmpeg 9.1, GitHub CLI installed and authenticated. Recheck current versions and authentication locally when needed; never print tokens or credential-store contents.
- Global Playwright CLI is `C:\Users\Admin\AppData\Roaming\npm\playwright-cli.cmd` (verified 0.1.26). Global npm modules are under `C:\Users\Admin\AppData\Roaming\npm\node_modules`; Playwright browsers are under `C:\Users\Admin\AppData\Local\ms-playwright`. Set `PLAYWRIGHT_BROWSERS_PATH` to that browser directory when required. Prefer the existing global install; do not reinstall tools just because the project has no local Playwright package.
- Awwwards MCP and Context7 MCP have been verified available. Use Awwwards for design-reference research when relevant and Context7 for current documentation on libraries, frameworks, SDKs, APIs, CLIs and cloud services. Tool connectivity and results can change; report unavailable tools or empty results instead of inventing research.

## Synchronization, approvals, and verification
- At the start of every development task, inspect `git status --short`, branch, recent commits, unmerged index entries and relevant diffs. Preserve all existing work, including untracked artifacts. Never use reset, clean, forced checkout, force-push, or discard user changes.
- Before editing, check whether the current branch is safely synchronized with its intended remote base. Prefer read-only `git ls-remote` first. Fetch only when needed and only with narrowly scoped network approval. Fast-forward only when the worktree is clean and histories are not divergent; if local work, divergence or conflicts exist, preserve the checkout and report the situation before proceeding. Never resolve existing conflicts by choosing or deleting a side without authorization.
- Network access can be restricted by the execution sandbox (for example, DNS resolution may fail). If a required, authorized, read-only network operation is blocked, request narrowly scoped elevated approval for that command only. Never disable sandbox security, relax execution policy, or use elevation to bypass unrelated controls. Do not expose credentials in output.
- Load the relevant installed skills for each task and follow repository/project instructions. For visual research use Awwwards MCP when available; use Context7 for relevant current technical documentation.
- For visual changes, run the actual global Playwright CLI against the local preview at desktop 1440px and mobile 390px. Capture screenshots, inspect both images, and check relevant console/network failures before claiming visual success. If browser launch or capture fails, report the exact limitation and mark visual verification unverified.
- Use `npm.cmd test` for the repository regression suite before committing. Run syntax and focused checks for changed areas as appropriate. Never claim completion, test success, browser success, synchronization or deployment without fresh evidence.
- Commit only when requested or otherwise authorized. Push only when the user explicitly requests it, after tests and review; use a normal fast-forward push and never force-push. Deployment remains separate and requires explicit authorization.
