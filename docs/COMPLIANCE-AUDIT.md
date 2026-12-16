# FORM FOUR — consolidated legal, privacy, regulatory and website compliance audit

**Review date:** 14 December 2026
**Reviewed revision:** main, 92809d1a7be743d34ea51fae544454db345bf718 (same as origin/main at the earlier audit check)
**Scope:** read-only source/document review, public legal-source research and a disposable local preview using synthetic data. No production access, automated security scan, deployment, purchase, or application change was performed.
**Purpose:** engineering and owner action plan, not a legal opinion or certification. Applicability depends on seller identity, establishment, customer locations, turnover, audience, order status, data flows and service contracts.

## Executive summary

The earlier 18-lock review did not establish a complete secret scan or production security posture. This report keeps those limits explicit. The principal confirmed implementation gaps are: no visible privacy/terms/returns/shipping notice at the reviewed revision; no self-service customer rights/deletion route; account creation is required to place a COD order; admin accounts have no MFA or idle-session expiry; and uploaded draft/campaign media is served from a public route. The public browser preview also showed the privacy/terms modal's “To be configured” fallback and a focus escape from the modal. Whether these defects violate a particular law depends on where and how the store operates; some India obligations apply now, with significant DPDP duties phased for 13 May 2027.

No newsletter, SMS, push, tracking pixel, ad network, recurring subscription, payment gateway, or tax/shipping integration was found in the reviewed source. Conditional obligations are described so they can be checked before those features or markets are enabled. Existing privacy settings and checkout-disabled default reduce current exposure, but do not prove the deployed site's current configuration.

### Evidence labels

- **Confirmed defect:** directly evidenced by source or recorded local preview.
- **Applicable obligation:** legal requirement if the stated jurisdiction and scope conditions are met.
- **Conditional requirement:** applies only if a trigger such as target market, establishment, data category, child audience, provider use, advertising or turnover is met.
- **Recommendation:** risk-reduction or quality measure; not represented as a standalone legal mandate.
- **Owner action:** requires business facts, contracts, records, rights clearance, operational decisions, counsel or Cloudflare account evidence not available from this repository.

Severity is engineering triage, not a legal finding: **Critical** immediate severe exposure; **High** material security/privacy/compliance risk; **Medium** meaningful gap with mitigations or a trigger; **Low** limited risk; **Info** due diligence or applicability question.

## Reconciled 18-lock security review

This consolidates the prior review at the same revision; no active tests are repeated. Where a row is unverified, absence of repository evidence proves neither a vulnerability nor safety.

| # | Lock and result | Severity | Evidence and affected source | Recommended action |
|---|---|---|---|---|
| 1 | API keys and secrets — **PARTIAL** | Medium | [.gitignore:5-12](../.gitignore#L5) ignores environment files, local databases, exports, key and certificate patterns. [src/photos.mjs:30,35,44](../src/photos.mjs#L30) uses provider keys server-side. Limited path/pattern inspection found no confirmed exposed secret; it was not a full dedicated secret scan. | Keep credentials in runtime secret storage; rotate any credential ever committed; require reviewed secret scanning in CI and a full Git-history scan before claiming clean. Never put values in output. |
| 2 | Environment files and ignore rules — **PASS (repository rules only)** | Low | [.gitignore:5-12](../.gitignore#L5) covers .dev.vars, .env*, private keys and local data/output. This verifies ignore patterns, not actual Cloudflare environment separation or whether a file was previously committed. | Keep local/runtime credentials out of Git; verify deployed secret inventory and environment bindings in Cloudflare owner review. |
| 3 | Admin authentication and authorization — **PARTIAL** | High | [src/worker.mjs:22-25,93,99](../src/worker.mjs#L22) hashes session tokens, uses HttpOnly/SameSiteStrict cookies, requires HTTPS Secure, enforces admin role and an absolute 4-hour admin lifetime. [migrations/0001_store.sql:3](../migrations/0001_store.sql#L3) stores expiry but no last activity or MFA state. No admin MFA, recovery workflow or idle timeout was found. | Add phishing-resistant or TOTP MFA with recovery controls; add last-activity idle expiry and revoke-all-sessions controls; test CSRF, session rotation and recovery. |
| 4 | Customer data isolation — **PASS (source paths reviewed)** | Medium | [src/worker.mjs:85](../src/worker.mjs#L85) scopes order reads to authenticated user_id; :87 exposes contact/order data only from admin route. Session and admin gates are visible in :93. | Preserve checks; add cross-account order-ID and admin-denial regression tests. Cloudflare D1 permissions and production roles remain unverified. |
| 5 | Server-side validation and SQL safety — **PASS (reviewed routes)** | Medium | [src/worker.mjs:93,99,101,140](../src/worker.mjs#L93) validates origin/CSRF/session, input bounds, upload size/signature, checkout address, stock and prices; SQL uses bound parameters; schema triggers support atomic stock/price integrity. | Maintain bound SQL and server repricing; add adversarial boundary tests for every route and migration. No formal taint analysis of every path is claimed. |
| 6 | Password hashing strength, including scrypt — **PARTIAL** | Medium | [src/worker.mjs:14-15](../src/worker.mjs#L14) uses random 16-byte salts and scrypt N=16384, r=8, p=1. OWASP's current scrypt parameter table recommends N=2^17, r=8, p=1. No plaintext storage was observed. | Version the hash format, benchmark Worker limits, increase parameters where practical, and rehash on successful login. |
| 7 | XSS protection — **PASS (reviewed render paths)** | Medium | [src/worker.mjs:19](../src/worker.mjs#L19) sets CSP and nosniff; CSP disallows objects and framing. [public/shared.js:3](../public/shared.js#L3) uses textContent in the reviewed escaping helper. CSP includes unsafe-inline for styles. | Keep untrusted content on text/DOM-safe sinks; reduce inline-style allowances if compatible; add XSS regression tests for catalog, campaign and errors. |
| 8 | Login rate limiting and brute-force protection — **PASS (application controls)** | Medium | [src/worker.mjs:21,99](../src/worker.mjs#L21) uses hashed IP/scope rate-limit keys and auth/per-account login limits. Limits depend on D1 availability and distributed behavior. | Verify concurrency/failure behavior; alert on elevated failures without credential logs. Cloudflare edge rules are owner-side and unverified. |
| 9 | API authentication and authorization — **PASS (reviewed routes)** | High | [src/worker.mjs:76-90,93](../src/worker.mjs#L76) gates admin/AI/analytics endpoints and validates session, origin and CSRF for state changes; customer order access is scoped. | Preserve default deny; add route/role matrix tests, including HEAD/OPTIONS and new endpoints. |
| 10 | CORS configuration — **PASS (reviewed API behavior)** | Medium | [src/worker.mjs:19,93](../src/worker.mjs#L19) uses same-origin policy with exact Origin checks for state-changing requests; no permissive wildcard CORS was observed in reviewed routes. | Keep origins explicit and test cross-origin requests. Confirm custom domain and preview configuration. |
| 11 | Security headers — **PASS (source configuration)** | Low | [src/worker.mjs:19,146](../src/worker.mjs#L19) sets CSP, nosniff, frame denial, referrer and permissions policies, no-store for sensitive responses, and HTTPS HSTS. | Confirm deployed responses; consider CSP nonce/hash strategy and HSTS includeSubDomains only after subdomain review. |
| 12 | Production debug exposure — **PASS (source paths reviewed)** | Low | [src/worker.mjs:99](../src/worker.mjs#L99) uses generic auth errors; no stack traces or debug route found in reviewed production handlers. [wrangler.jsonc:14-30](../wrangler.jsonc#L14) disables preview URLs. | Verify deployed settings and ensure logs exclude passwords, tokens, addresses and uploaded content. |
| 13 | Dependency vulnerabilities using npm audit — **PASS (point-in-time)** | Medium | At prior review, npm audit --json returned zero advisories for the lockfile at this revision. Time-bound; does not evaluate non-npm assets, malicious packages, licenses or runtime reachability. | Re-run in CI and before release; inspect lockfile changes and reachability; retain dated results. |
| 14 | Dead code and obsolete endpoints — **PARTIAL** | Low | [src/worker.mjs:106](../src/worker.mjs#L106) and historical schema/data retain couple/try-on media for preservation; project instructions say feature was deliberately removed. Limited route review found no public try-on endpoint. | Keep routes/UI absent; retire orphaned code only after data/migration review. Do not delete historical data without retention review. |
| 15 | File upload security — **PARTIAL** | Medium | [src/worker.mjs:101,145](../src/worker.mjs#L101) caps uploads at 4 MB and checks type signatures, but does not decode/re-encode, bound dimensions/duration or scan malware. Public /uploads/<hash> serves accepted assets unauthenticated. | Decode/re-encode images; enforce dimensions, duration and resource limits; quarantine; define draft privacy; add abuse quotas. |
| 16 | Cloudflare D1/KV access and permissions — **UNVERIFIED** | High | [wrangler.jsonc:14-21,27-30](../wrangler.jsonc#L14) declares D1/KV bindings and cron but does not show account roles, production secrets, backups, logs, environment isolation or deployed ACLs. | Owner verifies least privilege, production/preview separation, secret inventory, backup/restore and audit logs; retain redacted evidence. |
| 17 | Complete Git-history secret scanning — **UNVERIFIED** | High | Earlier check was limited pattern/path review; repository has 73 commits and is not shallow. No complete history scanner ran. No secret value is reproduced here. | Run approved secret scanning across every ref/full history in controlled environment, review findings privately, rotate exposed credentials and document scope. This lock is not complete. |
| 18 | Overall security assessment — **PARTIAL** | High | Sound source controls exist, but no MFA/idle admin expiry, incomplete upload processing, public draft-media exposure, and unverified Cloudflare/history posture remain. No production access or active scan occurred. | Resolve high risks and complete owner-side verification before enabling public checkout or treating deployment as production-ready. |


## Data map, privacy and customer rights

### Data and flow evidenced in the repository

| Data | Source and processing evidence | Privacy consequence |
|---|---|---|
| Account email and password hash | [public/shared.js:11](../public/shared.js#L11), [public/app.js:71](../public/app.js#L71), [src/worker.mjs:99](../src/worker.mjs#L99) | Account access requires email/password. No email verification, password reset or customer account deletion route was found in reviewed route inventory. |
| Orders and contact/delivery details | [public/app.js:70](../public/app.js#L70), [src/worker.mjs:85,87,140](../src/worker.mjs#L85) | Checkout gathers name, street, city, postal code, phone and country; server stores address snapshot and customer order; admin view can access order/customer data. |
| Basket and saved product IDs | [public/app.js:7](../public/app.js#L7) | Browser localStorage keys ff2-bag and ff2-saved are first-party functional storage. They are not account consent or marketing consent. |
| Session and CSRF data | [src/worker.mjs:22-25](../src/worker.mjs#L22), [migrations/0001_store.sql:3](../migrations/0001_store.sql#L3) | Token is stored hashed server-side; browser cookie is HttpOnly, Secure on HTTPS and SameSiteStrict. Admin absolute expiry is four hours; customer absolute expiry 24 hours. No idle expiry. |
| Client network metadata | [public/index.html:61-80,114-130,202](../public/index.html#L61) | Default Pexels images load from images.pexels.com, so a user's IP, request metadata and browser network data are disclosed to that provider. Attribution/non-endorsement text appears with the image. No analytics or ad tracking was observed in the tested local home page. |
| Product/admin media | [src/worker.mjs:101,145](../src/worker.mjs#L101), [src/ai-studio.mjs:90,130](../src/ai-studio.mjs#L90) | Generic uploads are public by content hash; AI Studio has rights attestation and an approval step, but no user-facing data/retention terms were found. |
| AI Studio / local image generation inputs | [src/ai-studio.mjs:90,130](../src/ai-studio.mjs#L90), [docs/LOCAL-DRESSING-ENGINE.md](LOCAL-DRESSING-ENGINE.md) | Source documents describe local inference / owner-selected models, no paid AI API and manual approval. No hosted inference was evidenced in the reviewed source. Actual deployed model, prompts, uploaded image inputs and logs require owner verification. |

### Confirmed gaps and legal distinction

- **Confirmed defect — High:** privacy, terms, returns and shipping settings in [migrations/0002_settings.sql:12-20](../migrations/0002_settings.sql#L12) are blank. [public/app.js:78](../public/app.js#L78) renders “To be configured.” when settings are empty; [public/admin.js:88,486-487](../public/admin.js#L88) also surfaces missing policy text. Prior local preview observed the fallback. The exact live state is unverified.
- **Confirmed defect — High:** no customer export, access/correction request, account closure, erasure request or support-ticket route was found in the reviewed route/source inventory. A displayed contact address may be configured, but is not by itself a documented request workflow.
- **Confirmed design issue — Medium:** checkout path requires account creation/sign-in: [public/app.js:68,71](../public/app.js#L68). Account-required checkout can be a forced-action dark pattern when a guest checkout is reasonably available; whether it is legally prohibited depends on applicable rules and justification.
- **Confirmed privacy design issue — Medium:** privacy notice is not shown at the point account/order data is collected in the reviewed UI. A privacy modal fallback is not a notice.
- **Owner action:** decide the actual merchant/legal entity, markets, purposes, lawful bases, processors, international transfers, retention schedule, rights contact and complaint route. Publish accurate notice and consumer terms before live ordering. Do not invent policy text or consent records.
- **Owner action:** ensure support contact details work, monitor requests, verify identity proportionately, respond within required timelines and preserve only data that must be kept for tax, fraud, dispute or statutory purposes.
- **Recommendation:** separate order fulfilment from optional marketing; never treat checkout phone/email or account registration as opt-in to marketing. Do not use consent banners for strictly functional first-party basket/session storage if no optional cookies are active; reassess as integrations change.

### Retention and deletion

[src/worker.mjs:146](../src/worker.mjs#L146) has scheduled cleanup for expired sessions and rate-limit rows. [src/worker.mjs:106](../src/worker.mjs#L106) limits media cleanup to 20 records per invocation and preserves historical couple/try-on assets; [README.md:69](../README.md#L69) notes replaced private AI assets are not automatically purged. No published retention schedule or customer deletion workflow was located. This is a **confirmed governance/implementation gap**, not proof that all stored data is currently retained forever.

Set a documented schedule for abandoned sessions, rate limits, temporary uploads, AI inputs/outputs, abandoned baskets, customer accounts, order/address records, logs, backups and support correspondence. Implement deletion/expiry jobs that are bounded, observable, retryable and tested against D1/KV; ensure backup expiry and legal holds are addressed. Keep order records only for an identified legal/business need and explain exceptions to erasure. Owner must identify backup/log retention and Cloudflare service retention from actual contracts/settings.

## Children, age eligibility, consent and withdrawal

The reviewed registration and checkout collect email/password and delivery details, with no age gate or age-related notice: [public/shared.js:11](../public/shared.js#L11), [public/app.js:70-71](../public/app.js#L70). No child-directed marketing, profiling or age-verification vendor was found. Source does not establish whether FORM FOUR targets children, receives child data, or knows a customer's age.

### India

DPDP defines a child as under 18. The official commencement notification phases principal processing duties in after 18 months, on **13 May 2027**; the DPDP Rules are phased too, so confirm commencement per provision. If processing children's data within scope after relevant provisions commence, the Data Fiduciary must obtain verifiable parental consent and follow child-specific restrictions on tracking/behavioral monitoring and targeted advertising, subject to prescribed exemptions. Apparel alone does not prove a child-directed service.

Contract Act capacity generally requires majority; the Majority Act generally sets majority at 18. **Owner/counsel action:** decide who may hold an account/place an order and state minimum age and guardian ordering rules. Do not collect identity documents or birth dates by default without necessity and lawful basis. A delivery recipient may be a minor even if the purchaser is an adult.

Current SPDI Rules cover sensitive personal data, including passwords, and prescribe privacy policy, collection-purpose/consent and reasonable security practice requirements for covered processing. Applicability during DPDP transition requires counsel review. The current missing privacy policy and password processing therefore merit prompt assessment, not waiting until 2027.

### Other markets

- **United States — COPPA:** applies to child-directed services and operators with actual knowledge of collecting personal information online from a child under 13. If triggered: notice, verifiable parental consent, parental review/deletion and minimization. It is not a general under-18 rule or a universal age-gate requirement. [FTC COPPA Rule](https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa), [FTC FAQ](https://search.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions).
- **EU/EEA — GDPR Art. 8:** for an information society service offered directly to a child, where consent is the lawful basis, the digital-consent threshold is 16 by default; Member States may lower it to no less than 13. Consumer/contract capacity is separate. [GDPR Article 8](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32016R0679).
- **UK — Children’s Code:** may apply to services likely to be accessed by under-18s, even if not targeted. Assess best interests, high-privacy defaults, minimization, location, profiling and transparency with UK counsel. [ICO Age Appropriate Design Code](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-code/).
- **All markets:** do not add a blanket age gate as a substitute for applicability analysis. Minimize data, avoid child profiling/targeted ads, and provide child-appropriate transparency where required. Parental-consent implementation is not present.

### Consent, withdrawal and cookies

No optional analytics/marketing consent flow is visible, but no optional tracker was found in the tested local preview. First-party bag/session storage appeared functional. UK PECR exempts storage strictly necessary for a service explicitly requested. A banner is not automatically required for essential storage; reassess before adding analytics, ads, personalization, embeds or marketing.

Where consent is the chosen legal basis, use an affirmative, specific choice, equally easy withdrawal, and stop processing based on consent after withdrawal. Keep consent separate from terms, account and purchase. Consent does not replace notice, security, minimization or retention. For India DPDP, implement notice, withdrawal, rights and grievance paths by the relevant commencement. Under GDPR/UK GDPR, document lawful bases/consent where used and provide applicable access, objection and erasure rights.

Official sources: [India DPDP Act](https://www.meity.gov.in/static/uploads/2024/02/Digital-Personal-Data-Protection-Act-2023.pdf), [DPDP commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf#page=2), [DPDP Rules and corrigendum](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa), [India SPDI Rules](https://meity.gov.in/sites/upload_files/dit/files/GSR313E_10511%281%29.pdf), [ICO cookies guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/), [European Commission GDPR territorial scope](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/application-gdpr_en).

## India e-commerce and all 13 dark-pattern categories

The 2023 CCPA Dark Patterns Guidelines cover platforms systematically offering in India and address advertisers/sellers. Checks below reflect repo evidence, not a live production checkout. Admin-configured price/inventory can change behavior.

| # | Category | Result and evidence | Action |
|---|---|---|---|
| 1 | False urgency | **Not observed.** No fabricated timer/popularity found. [public/shop-v5.js:19](../public/shop-v5.js#L19) “Only N left” derives from stock; accuracy depends on inventory freshness. | Keep scarcity claims tied to live stock; no resettable fake countdown. |
| 2 | Basket sneaking | **Not observed.** [public/app.js:68](../public/app.js#L68) shows selected items; no preselected add-on found. Shipping is configurable. | Extras must be opt-in and priced before confirmation. |
| 3 | Confirm shaming | **Not observed.** No guilt/fear decline copy found. | Keep refusal neutral. |
| 4 | Forced action | **Confirmed design risk — Medium.** [public/app.js:68,71](../public/app.js#L68) requires registration/sign-in before checkout. Can force unnecessary personal-data disclosure. | Offer guest checkout unless a documented proportionate need prevents it; never bundle marketing consent. |
| 5 | Subscription trap | **Not applicable.** No recurring subscription/cancellation flow found. | Reassess before recurring billing. |
| 6 | Interface interference | **No deceptive purchase interference observed.** Local preview showed modal focus escaping, an accessibility defect rather than evidence of deceptive design. | Make choices equally clear and test accessible checkout. |
| 7 | Bait and switch | **Not observed.** [src/worker.mjs:140](../src/worker.mjs#L140) reprices/checks stock; sample item is non-orderable in [public/app.js:62](../public/app.js#L62). | Keep item/variant/price consistent; get consent before substitutions. |
| 8 | Drip pricing | **Conditional risk — Medium.** Bag says “shipping calculated at checkout” [public/app.js:68](../public/app.js#L68); exact configured fee appears before final order action [public/app.js:70](../public/app.js#L70). If mandatory, late disclosure may be problematic. | Show mandatory charges and total as early as determinable; explain delivery-area variation. |
| 9 | Disguised advertisement | **Not observed.** No sponsored placement or paid ranking found. Pexels attribution/non-endorsement appears. | Label paid placements and disclose influencer material connections if introduced. |
| 10 | Nagging | **Not observed.** No repeated marketing/consent prompt seen in local home preview. | Do not repeatedly solicit rejected choices. |
| 11 | Trick wording | **No confirmed instance.** Shipping wording may leave timing unclear; no deceptive decline label found. | Explain price, timing, returns and delivery plainly. |
| 12 | SaaS billing | **Not applicable.** No SaaS or automatic renewal found. | Reassess if paid membership/service starts. |
| 13 | Rogue malware | **Not observed.** No deceptive install or malicious software behavior evidenced. | Keep distribution/update mechanisms transparent. |

Sources: [CCPA Dark Patterns Guidelines 2023](https://consumeraffairs.nic.in/sites/default/files/The%20Guidelines%20for%20Prevention%20and%20Regulation%20of%20Dark%20Patterns%2C%202023.pdf#page=8), [CCPA misleading advertisements and endorsements 2022](https://consumeraffairs.nic.in/sites/default/files/CCPA_Notification.pdf).

## Jurisdiction and regulatory applicability matrix

This is a trigger matrix, not an assertion that the store currently operates in every country. The owner must confirm legal entity, customer locations, targeted sales, turnover, product sourcing and data flows. Cross-border sales can trigger privacy, consumer, marketing, product-label, tax and accessibility obligations.

| Jurisdiction / rules | Applicability trigger | Evidence/gap | Owner action |
|---|---|---|---|
| **India — DPDP Act 2023 / Rules 2025** | Processing digital personal data in India, subject to scope/exemptions. Core duties phased to 13 May 2027; verify each provision’s date. | Account, password, address, phone/order data. No notice, rights/deletion workflow, retention schedule or child controls found. | Map purposes, roles, processors/transfers; implement notice, lawful basis/consent/withdrawal, rights/grievances, security, retention and child controls before applicable dates. |
| **India — SPDI Rules 2011 / IT Act** | Covered body corporate processing sensitive personal data such as passwords during transition. | Password authentication and missing privacy policy. | Counsel assesses present transitional scope; establish privacy policy, purpose/consent and reasonable security practice. CERT-In incident directions/log obligations also require scope review. |
| **India — Consumer Protection / E-Commerce Rules 2020** | E-commerce entity or marketplace offering in India; exact duties vary by entity type. | Merchant identity, grievance officer, complaint acknowledgement/redress, return/refund/shipping and pre-purchase info are not evidenced. Policy settings blank. | Identify entity type; publish legal name/contact/grievance officer and complaint workflow; disclose delivery, payment, refund, exchange, warranty/cancellation and seller information before order. |
| **India — 2026 E-Commerce amendment** | Gazette amendment effective **1 Jan 2027**, for covered entities. | Not effective at review date. Includes annual dark-pattern self-audit/prominent certificate and other seller/listing/pre-purchase disclosures. | Prepare evidence-backed annual audit/certificate and disclosures before effective date; counsel confirm exact coverage. |
| **India — Legal Metrology packaged goods/garments** | Pre-packaged garments sold in India, depending on package and channel. | Package labels, MRP, origin, importer/manufacturer details not established from source. | Verify garment-specific declarations, FAQ and packaging/product page duties. |
| **India — 2026 import-country amendment** | Imported goods in India; effective **1 Jul 2027** per Gazette. | Supplier/origin sourcing unknown. | If imported, maintain country-of-origin data and implement required display/filter by date; otherwise document non-applicability. |
| **India — contract, majority, advertising** | Indian sales, minor purchasers, promotional claims. | Account age not gathered; COD only. Claims require substantiation. | Set purchaser/guardian policy; accurate stock, price, quality and delivery claims; recipient minor does not establish purchaser capacity. |
| **India — RPwD Rules accessibility** | Coverage depends on entity/service and prescribed accessibility standard; private retailer scope needs counsel. | Modal focus bug, motion controls and broad AT checks incomplete. | Counsel confirms legal scope. Use WCAG 2.2 AA as engineering baseline regardless. |
| **EU/EEA — GDPR and ePrivacy** | EU establishment or offering/monitoring people in EU; ePrivacy storage rules via member-state law. | Personal data processed; no notice/rights route found; Pexels third-party requests. Optional trackers not observed. | Confirm targeting; lawful basis, notice, processor contracts/transfers, rights, retention/breach procedures; consent before non-essential tracking where required. |
| **EU — Consumer Rights, textiles, EAA** | Distance sales; textiles marketed there; EAA since 28 Jun 2025 may cover e-commerce service (microenterprise service-provider exemption and national details). | Return/cancellation/merchant details blank; fibre labels/accessibility not established. | If selling: pre-contract disclosure, withdrawal/exception and conformity process, fibre/language labels; counsel confirms EAA scope/exemption and accessibility duties. |
| **EU — AI Act / DSA** | AI duties depend on provider/deployer, use and output; DSA for intermediary roles, not automatically own-brand storefronts. | Docs suggest internal creative tooling; no customer-facing AI/intermediary features found. | Inventory models and public outputs; assess real-person/synthetic-content transparency; reassess DSA only if platform functions added. |
| **UK — UK GDPR / PECR** | UK establishment or offering goods/services to UK; PECR cookies and electronic marketing. | No notice/rights flow; no optional tracker observed; Pexels requests disclose metadata. | Provide notice/rights and processor transfer controls; assess optional cookies; obtain channel-compliant marketing consent and unsubscribe. |
| **UK — Children’s Code / consumer / OSA** | Children’s Code for likely-accessed services processing child data; consumer rules for UK sales. OSA for covered user-to-user/search services. | Child audience unresolved; policies blank; no user content/messaging platform found. | Assess code; show seller, price, delivery, returns/cancellation; OSA likely out of scope on current evidence, revisit if user-content feature appears. |
| **US — state privacy / COPPA / FTC** | State laws have different nexus, threshold and exemptions. COPPA if child-directed or actual knowledge of under-13 collection. FTC Act unfair/deceptive practices. | US targeting/turnover unknown; no ad/tracking feature found. | Map state nexus, rights and thresholds. California threshold is adjusted, not universal: cited $26.625m for 2025-26 and $28.48875m from Jan 1 2027 for 2027-28. Assess COPPA if triggered. |
| **US — accessibility** | ADA website exposure depends on legal interpretation/circuit; DOJ guidance says public-facing businesses have web accessibility obligations. | Modal focus issue; no full AT review. | Counsel assesses; remediate practical barriers. WCAG 2.2 AA is a target, not asserted as sole legal test. |
| **Canada — PIPEDA/provincial laws/CASL** | PIPEDA for international/interprovincial commercial data or federal organizations; provincial equivalents can govern. CASL for commercial electronic messages. | Province/market unknown; no marketing sender found. | Map provinces/flows, access/correction, safeguards and retention; secure CASL consent, sender identification and unsubscribe before promotions. |
| **Australia — Privacy Act/ACL/Spam Act** | Privacy Act thresholds/exceptions and reforms; ACL for consumer sales; Spam Act for marketing. | Market, turnover and seller scope unknown. | Assess current privacy scope/reforms, APP notice/rights, consumer guarantees/pricing, consent and unsubscribe. |
| **Brazil — LGPD/consumer law** | Processing in Brazil, offering there or data collected there. | Market not established. | If targeted, implement lawful basis, notices/rights, roles/transfers/incidents and local consumer terms/language. |
| **Singapore — PDPA/consumer/Spam Control** | Processing individuals’ data or relevant operations; separate marketing rules. | Market unknown; no marketing found. | If targeted, DPO, purpose notice/consent, rights, protection/retention, breach response, cross-border safeguards and marketing compliance. |
| **UAE — Federal PDPL and local regimes** | Federal scope; DIFC/ADGM have separate regimes, exclusions matter. | Establishment/market unknown. | Identify Emirate/free zone and applicable controller duties before sales/data processing. |
| **Other destinations** | Local privacy, consumer, marketing, product, tax and accessibility law based on targeting/sales. | Shipping countries/geoblocking not located. | Publish supported countries and map duties before enabling each destination. |

### Upcoming and recently commenced measures

1. **India, 1 Jan 2027:** prepare for covered entities’ annual dark-pattern self-audit and displayed certificate plus amended disclosure requirements.
2. **India, 13 May 2027:** prepare for DPDP core duties, while checking provision-specific commencement and Rules.
3. **India, 1 Jul 2027:** implement packaged-goods country-of-origin filter/display if imported items are sold.
4. **California, 1 Jan 2027:** use the applicable inflation-adjusted thresholds if CCPA otherwise applies.
5. **EU AI Act:** phased duties and any amendments depend on role/use; check the consolidated law and Commission timeline before releases. Internal local image generation is not automatically high-risk.
6. Published does not mean effective. Maintain a counsel-reviewed calendar and re-check official commencement before launch.

## Assets, fonts, templates and AI model licensing

This is a provenance inventory, not a legal clearance. A license for a source image does not prove model training rights, model-output rights, privacy/likeness rights or redistribution permissions.

| Asset class | Repository evidence | Finding / owner action |
|---|---|---|
| Self-hosted fonts | public/fonts with OFL notices; HANDOFF describes Instrument Sans/Serif as self-hosted OFL. | **Evidence present.** Preserve each font's OFL copyright and Reserved Font Name rules; verify exact files/notice matches. |
| Pexels defaults | [docs/CAMPAIGN-ASSETS.md:5-15](CAMPAIGN-ASSETS.md#L5) lists default Pexels imagery/source; [public/index.html:61-80,114-130,202](../public/index.html#L61) shows remote images and attribution/non-endorsement. | Pexels license permits many uses subject to restrictions, but does not by itself establish model/property releases or rights to imply endorsement. Owner should retain each source URL, download/asset record and release/risk decision; don't use identifiable people to imply product endorsement. [Pexels License](https://www.pexels.com/license/), [Terms](https://www.pexels.com/terms-of-service/). |
| Openverse / Commons / Met sample items | [src/photos.mjs:5-12](../src/photos.mjs#L5), [sample-catalog.sql:18-47](../sample-catalog.sql#L18) contain eight CC0/public-domain sample entries and attribution. | **Metadata exists for sample set.** Validate individual source record, public-domain status/CC0 scope, attribution and no third-party rights. Samples remain non-orderable. |
| Public product/media binaries | public contains 74 media files as counted during prior audit; per-file creator, model release, source/license manifest not complete. | **Unverified.** Build asset register for every binary: creator, source URL, date, license/version, releases, modifications, product usage and territory; quarantine unverified assets from commercial use. |
| Visual research captures/templates | [docs/VISUAL-REFERENCES.md:148-153](VISUAL-REFERENCES.md#L148) lists 24 captures/recordings and says research evidence/no general reuse license; Landdding capture omitted because of terms; 60fps terms restrict systematic copying/rehosting. | **Owner/legal action — Medium:** publicly committed screenshots/videos can still be copyrighted. Confirm terms and permitted retention/distribution; remove or replace captures if repo publication exceeds allowed use. Do not copy third-party artwork, code, templates or videos into storefront. |
| npm package licenses | package-lock metadata included MIT, Apache-2.0, dual MIT/Apache, LGPL-only packages and optional native Sharp/libvips components. | npm audit does not audit license obligations. Generate and review full direct/transitive SBOM/license inventory; check notice/source-offer obligations and shipped-vs-dev/optional dependencies. Verify LGPL relinking/notice obligations with counsel. |
| Python tooling | docs describe Pillow (MIT-CMU), NumPy (BSD), onnxruntime (MIT); requirements are not pinned/locked. | Pin versions/hashes and preserve notices; verify deployment vs local-tool use and downstream model/data licenses. |
| Segmentation/background models | [docs/ASSET-PIPELINE.md](ASSET-PIPELINE.md) says U²-Net author-reported Apache-2.0, DUTS training data caveat; IS-Net DIS5K training data is non-commercial; do not use BRIA RMBG absent paid license. | **Conditional.** Verify exact downloaded weights, source/hash, license and commercial training-data grant; do not deploy non-commercial DIS5K weights commercially. |
| AI Studio/local dressing models | [docs/LOCAL-DRESSING-ENGINE.md](LOCAL-DRESSING-ENGINE.md) identifies FLUX.2 Klein 4B distilled, Qwen3 4B text encoder and Flux VAE; external stable-diffusion.cpp CLI downloads; no model binaries bundled. FASHN VTON is Apache but parser SegFormer research-only license is a blocker. | **Unverified per-weight.** Record exact checkpoint/revision/hash/model-card license, text encoder/VAE license, code license, training data terms, allowed commercial use and redistribution. Exclude research-only parser from commercial runtime absent permission. Don't use FLUX dev/9B or paid models where project rules prohibit. |
| AI inputs/outputs and likeness | [src/ai-studio.mjs:90,130](../src/ai-studio.mjs#L90) checks rights attestation and admin approval. [HANDOFF.md:13-20](../HANDOFF.md#L13) says no real FLUX render; stand-in was used. | Attestation/approval are controls, not proof of rights or output accuracy. Establish uploader warranty, consent/releases, permitted purpose, takedown/contact, output review, AI disclosure where required, and deletion schedule. No customer likeness/product-accuracy result is verified. |

### AI transparency and customer presentation

AI Studio appears to be internal/admin tooling on reviewed routes, with rights acknowledgement and approval; no customer-facing try-on or AI feature was found, consistent with its removal. Do not describe output as a true try-on or product-accurate preview absent validated model performance. If generated synthetic content is shown as real product photography or depicts an identifiable person, assess local advertising, privacy, likeness and AI transparency rules. EU AI Act transparency duties may apply to certain deepfakes/synthetic outputs and roles. Label clearly when applicable, preserve provenance, and never imply a person endorses the product without consent.

## Accessibility review

This is a source/limited local-browser review, not an accessibility conformance audit. Target WCAG 2.2 AA as a practical baseline; India rule applicability for a private retailer needs legal scope analysis. A single 390×844 home preview showed no horizontal overflow but did reveal a keyboard interaction defect.

| Area | Evidence/result | Severity and recommendation |
|---|---|---|
| Dialog focus | Local privacy modal preview moved active focus to BODY while modal was open. Source modal is [public/app.js:78](../public/app.js#L78). | **Confirmed defect — Medium:** keep focus inside modal, make background inert, expose accessible name/role, restore focus on close; test Escape, Tab and screen reader. See [WAI-ARIA APG dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). |
| Continuous motion | [public/index.html:84](../public/index.html#L84), [public/style.css](../public/style.css) use an 18-second infinite ticker; reduced-motion styles disable it, but no pause UI for other users was observed. | **Potential WCAG 2.2.2 issue — Medium:** add pause/stop control for automatically moving content lasting over five seconds unless essential. |
| Campaign video | [public/index.html:64](../public/index.html#L64), [public/campaign.js:42-44,67-68](../public/campaign.js#L42) supports muted looping custom video and viewport play/pause; no user pause control observed. Reduced-motion suppresses playback. | **Conditional WCAG issue — Medium:** expose pause/stop and captions/transcript when meaningful audio/content is added; do not autoplay motion without respecting user preference. |
| Semantics/labels | Native landmarks/headings/labels in [public/index.html:42,57,214](../public/index.html#L42) and label helper [public/shared.js:9](../public/shared.js#L9). | Positive source evidence only; verify all interactive controls, errors, modal names and status announcements. |
| Alternatives/contrast | Product names/meaningful alt text and decorative empty alt observed in source. | Contrast, text resize/200% zoom, forced colors, focus appearance and image alternatives across pages were not fully tested. |
| Keyboard/touch/motion | Rail has pause/keyboard affordance in [public/index.html:172-175](../public/index.html#L172), [public/rail-v5.js](../public/rail-v5.js). Reduced-motion rules exist. | Test keyboard, touch/drag alternative, focus order, 44px target practicality and reduced-motion across all sections and admin. |
| Responsive behavior | Home preview at 390×844 had no horizontal overflow. | Product, checkout, account, admin and error states at 390 and desktop 1440 remain unverified. |
| Automated/assistive testing | No automated accessibility scan or full screen-reader test was run. | Run manual keyboard and screen-reader checks plus automated checks in isolated staging; automated score alone is not conformance evidence. |

Aim for WCAG 2.2 AA with manual keyboard and screen-reader coverage across storefront, account, checkout, admin and error states.


## Marketing and advertising

No newsletter/SMS/WhatsApp/email sender, push, loyalty/referral/review solicitation, ad network, tracking pixel or sponsored ranking was found in reviewed source. This is a scoped source finding, not an assurance that no external business tool operates.

Before enabling marketing:

- Record channel, recipient source, purpose and lawful basis/consent; collect separate affirmative marketing preference. Do not use order or account contact details as implied permission.
- Include sender identity, unsubscribe/revocation and suppression list; make opt-out prompt and effective.
- **India:** commercial SMS/voice is subject to TRAI TCCCPR sender/registered entity, consent/preference and template requirements; verify the exact channel and current DLT process. [TRAI advice for senders](https://trai.gov.in/advice-senders).
- **UK/EU:** PECR/ePrivacy channel rules require consent or a qualifying soft opt-in for electronic mail, with sender identification and opt-out; GDPR lawful basis still applies. [ICO direct marketing email guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-direct-marketing-using-electronic-mail/how-do-we-comply-with-the-pecr-electronic-mail-marketing-rules/).
- **Canada:** CASL requires consent (express or valid implied), identification and functional unsubscribe for commercial electronic messages. [CRTC CASL FAQ](https://crtc.gc.ca/eng/com500/faq500.htm).
- **US:** comply with CAN-SPAM for commercial email, FTC Act advertising truthfulness and endorsement disclosure. [FTC CAN-SPAM guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business), [FTC endorsements/reviews](https://www.ftc.gov/business-guidance/advertising-marketing/endorsements-influencers-reviews).
- **Australia and other markets:** obtain market-specific consent, identification, unsubscribe and privacy review before sending. Verify claims, discounts, reviews, influencer connections and sponsored placements; do not fabricate scarcity, testimonials or reference pricing.

## Prioritized remediation plan

### P0 — before enabling live orders or public customer acquisition

1. **Owner + legal:** identify seller entity, launch markets, merchant type, checkout status, age/customer audience, processors, actual data flows and tax/product responsibilities.
2. **Legal/privacy notice and consumer terms:** replace blank settings and “To be configured” fallback with reviewed, accurate privacy, delivery/shipping, return/refund/cancellation, terms, merchant/contact and complaint information. Publish before collecting live order data. Add point-of-collection privacy notice.
3. **Data rights and retention:** establish request channel and operational workflow for access/correction/deletion/withdrawal where applicable; document retention exceptions for orders/tax/disputes and verify backups/logs. Delete or expire transient AI assets per schedule.
4. **Admin assurance:** require MFA for all administrator accounts, add idle expiry/revocation and recovery controls; confirm least-privilege Cloudflare access and production/preview binding separation.
5. **Checkout disclosure and account choice:** display total and shipping costs early; review whether account creation can be optional; separate any optional marketing selection.
6. **Public media/privacy decision:** confirm which upload classes are public. Do not put drafts, customer uploads or private AI inputs on the public hashed upload route; make private assets access-controlled and expiry managed.

### P1 — before broad launch and by upcoming statutory dates

7. **Uploads:** decode/re-encode images, bound pixel dimensions and video duration, enforce type/size/quotas, isolate processing and define moderation/malware response. Test malicious and malformed synthetic files.
8. **Accessibility:** contain/restore dialog focus; add pause/stop for ticker and campaign motion; audit labels/errors/contrast/reflow and keyboard/screen-reader flows. Include admin and checkout.
9. **India deadlines:** prepare 1 Jan 2027 e-commerce amendment self-audit/disclosure if covered; implement DPDP measures before core duties on 13 May 2027; add imported-origin data/filter by 1 Jul 2027 if applicable.
10. **Assets/models:** establish per-file provenance/release/license register; verify every model weight, encoder, VAE, parser and training-data commercial rights. Remove or isolate items without provable license. Evaluate public research captures' terms.
11. **Password/session hardening:** benchmark scrypt N=2^17 and adopt versioned upgrade-on-login if Worker limits permit; test throttling and session invalidation.

### P2 — ongoing assurance

12. Run full-history secret scanning under approved scope, plus ongoing push/CI secret detection. Review privately; rotate any detected credentials. Current audit does not close lock 17.
13. Generate an SBOM and direct/transitive license report; monitor npm advisories in CI and before releases; pin Python tooling/models by version/hash.
14. Recheck laws and official effective dates for each added market, payment/marketing/AI feature, and product sourcing change.
15. Maintain regression tests for tenant isolation, admin denials, CSRF/origin, checkout repricing/stock, upload limits, data deletion and accessibility.
16. Conduct authorized production configuration review separately (Cloudflare roles, secrets, backups, logs, deployed headers and current policies). No production evidence is present here.

## Classification of conclusions

### Confirmed implementation defects / gaps

- Empty legal policy settings and placeholder policy fallback; local browser observed fallback.
- No self-service customer rights/deletion workflow found in reviewed routes.
- Account required to proceed to checkout.
- No admin MFA, recovery flow or idle-session expiry; only absolute admin lifetime.
- Public unauthenticated upload delivery; upload validation lacks decode/re-encode and media resource checks.
- No documented retention policy; README says private AI assets are not automatically purged.
- Modal focus escapes while open; continuous ticker and campaign video lacked pause controls in reviewed UI.
- Per-file provenance/license evidence is incomplete; exact AI weight licenses not established.

These are engineering/product facts at the reviewed revision. They are **not each a concluded statutory violation** absent applicability and operational facts.

### Applicable/conditional legal obligations

- India SPDI and current consumer/e-commerce requirements may apply now depending on business scope; policy gaps need counsel promptly.
- India DPDP duties apply according to phased commencement; core duties scheduled 13 May 2027.
- 2027 India E-Commerce amendment and import-origin amendment apply only to covered entities/listings/imported goods.
- Child privacy, cookie/ePrivacy, state privacy, accessibility, AI transparency and marketing rules are conditional on audience, geography, data, feature and entity thresholds in the matrix.

### Recommendations, not legal conclusions

MFA/idle timeout, stronger scrypt, guest checkout, earlier shipping total, image re-encoding, WCAG 2.2 AA, SBOM and full-history secret scanning reduce material risk. Some may become necessary to meet a particular duty or contract, but this report does not characterize all as independently mandated.

### Owner-side evidence needed

Legal entity and establishment; enabled/targeted countries; turnover and size exemptions; adult/minor audience; checkout live state and actual shipping/tax/pricing; privacy purpose/lawful-basis and processor inventory; data residency/transfer and backup/log retention; Cloudflare access roles; real AI model/checkpoint hashes and licenses; asset releases/source proofs; product packaging/import provenance; customer support/grievance handling; actual marketing systems; accessibility scope; and insurance/contract requirements.

## Review method, checks and limits

- Repository reviewed at main commit 92809d1a7be743d34ea51fae544454db345bf718; earlier check reported this equal to origin/main and worktree clean. Source line references in this report are for that revision; verify again if branch has advanced.
- Prior read-only source checks covered authentication, authorization, validation/SQL, checkout, upload, AI Studio, dependencies, D1/KV configuration, docs and route inventory.
- Prior local regression run: npm test passed **48/48** using synthetic SQLite adapter. Prior npm audit JSON returned **0 advisories**. Results are point-in-time and were not rerun for this documentation-only continuation.
- Prior disposable local browser preview used synthetic data at 390×844; recorded privacy placeholder and dialog focus escaping, Pexels remote network requests, local storage keys, and no horizontal overflow on home. It did not cover all pages, admin, actual production domain, assistive tech, or every viewport.
- No Strix scan or other automated security scan was run. Strix MCP was unavailable (zero tools). No full-history secret scan was run. No Cloudflare account/configuration, production D1/KV, live customer/order records, secrets or deployed policies were accessed. No production security conclusion is implied.
- Public official-source research below is current as of the review date; legal text and commencement may change. Confirm exact scope and effective date with qualified counsel for the merchant and destinations.

## Official sources

### India

- [Digital Personal Data Protection Act 2023 — MeitY](https://www.meity.gov.in/static/uploads/2024/02/Digital-Personal-Data-Protection-Act-2023.pdf)
- [DPDP commencement notification, 13 Nov 2025 — Gazette/MeitY](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf#page=2)
- [DPDP Rules 2025 and corrigendum — MeitY](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa)
- [SPDI Rules 2011 — MeitY](https://meity.gov.in/sites/upload_files/dit/files/GSR313E_10511%281%29.pdf)
- [Consumer Protection (E-Commerce) Rules 2020 — Department of Consumer Affairs](https://consumeraffairs.nic.in/sites/default/files/E%20commerce%20rules_0.pdf)
- [E-Commerce amendment Gazette 2026](https://egazette.gov.in/WriteReadData/2026/276125.pdf?v=20261209043727)
- [CCPA Dark Patterns Guidelines 2023](https://consumeraffairs.nic.in/sites/default/files/The%20Guidelines%20for%20Prevention%20and%20Regulation%20of%20Dark%20Patterns%2C%202023.pdf#page=8)
- [CCPA misleading advertisement and endorsement guidelines 2022](https://consumeraffairs.nic.in/sites/default/files/CCPA_Notification.pdf)
- [Legal Metrology garment amendment](https://consumeraffairs.nic.in/sites/default/files/uploads/legal-metrology-acts-rules/2022%203rd%20amendment%20in%20PCR%20Garments.pdf), [official FAQ](https://consumeraffairs.nic.in/sites/default/files/file-uploads/latestnews/LM_FAQs.pdf)
- [Import country-of-origin amendment Gazette 2026](https://egazette.gov.in/WriteReadData/2026/272105.pdf#page=2)
- [Indian Contract Act 1872](https://www.indiacode.nic.in/bitstream/123456789/2187/2/A187209.pdf#page=13), [Majority Act 1875](https://www.indiacode.nic.in/bitstream/123456789/15299/1/majorityact.pdf#page=2)
- [CERT-In directions under IT Act section 70B](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
- [Rights of Persons with Disabilities Rules and documents](https://depwd.gov.in/en/document-category/acts/), [2023 ICT accessibility standard](https://divyangjan.depwd.gov.in/upload/uploadfiles/files/RPwD%20%28Amendment%29%20Rules%2C%202023%20-%20Accessibility%20standards%20on%20ICT%20products%20and%20Services_compressed.pdf)

### Other jurisdictions and standards

- [FTC COPPA Rule](https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa), [FTC COPPA FAQ](https://search.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)
- [EU GDPR Article 8](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32016R0679), [European Commission territorial scope guidance](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/application-gdpr_en), [ePrivacy Directive](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32002L0058)
- [ICO Children’s Code](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-code/), [ICO cookies guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/), [ICO direct marketing guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-direct-marketing-using-electronic-mail/how-do-we-comply-with-the-pecr-electronic-mail-marketing-rules/)
- [EU Consumer Rights Directive](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32011L0083), [Textile labelling Regulation](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32011R1007), [European Accessibility Act](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A32019L0882), [Digital Services Act](https://eur-lex.europa.eu/eli/reg/2022/2065/oj), [AI Act consolidated text](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX%3A02024R1689-20260727)
- [UK GDPR](https://www.legislation.gov.uk/eur/2016/679/body/2026-04-29), [UK Online Safety Act](https://www.legislation.gov.uk/ukpga/2023/50/body/2026-09-30)
- [California Privacy Protection Agency thresholds](https://cppa.ca.gov/regulations/cpi_adjustment), [CPPA regulations](https://cppa.ca.gov/regulations/), [US DOJ web accessibility guidance](https://www.ada.gov/resources/web-guidance/)
- [Canada PIPEDA overview](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/pipeda_brief/), [CRTC CASL FAQ](https://crtc.gc.ca/eng/com500/faq500.htm)
- [Australia OAIC small-business guidance](https://www.oaic.gov.au/privacy/privacy-guidance-for-organisations-and-government-agencies/organisations/small-business)
- [Brazil LGPD](https://www.gov.br/mj/pt-br/assuntos/sua-protecao/sedigi/Lei13709.pdf#page=1), [Singapore PDPA guidance](https://www.pdpc.gov.sg/guidelines-and-consultation/2020/03/advisory-guidelines-on-key-concepts-in-the-personal-data-protection-act), [UAE data protection laws](https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws)
- [TRAI advice for senders](https://trai.gov.in/advice-senders), [FTC CAN-SPAM guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business), [FTC endorsements/reviews guidance](https://www.ftc.gov/business-guidance/advertising-marketing/endorsements-influencers-reviews)
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [W3C ARIA APG dialog modal pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)

---

**No application files were changed.** This report is the review artifact; implementation requires owner approval after triage.

## Remediation update — 16 December 2026 (phase 1)

Baseline: main `0d8e78ecbefb32ee58a56d92cba684539b02a57f`. The historical audit above is retained as dated evidence, not a description of the new code. This update covers the implementation below; it is not a new legal opinion or full audit.

| Finding | Phase 1 result | Remaining work |
|---|---|---|
| Lock 3 — admin session security | **Partially remediated.** Additive migration 0011 and admin upgrade path create session activity metadata; enforced 15-minute idle limit and existing four-hour absolute cap. Authenticated, same-origin CSRF-protected admin activity/POSTs renew idle time; background read polling does not. Logout deletes activity with the session. | MFA, recovery, revoke-all-sessions, deployed migration/runtime, sensitive action reauthentication and browser screen-lock verification remain open. Older schema continues legacy absolute timeout until 0011 is installed. Existing admin sessions require a new login after 0011. |
| Lock 9 / 15 — generic draft media | **Authorization remediated in tested source.** Generic uploads are visible to the owner or when referenced exactly by active catalogue media (including galleries and rack source), public branding, or published custom campaign. Both GET and HEAD are checked. No-store prevents new cached copies from bypassing later visibility changes. | Previously public/cached/copied media cannot be recalled. Dedicated decode/re-encode, pixel/resource limits, video validation and retention remain open. Review performance with real catalogue size, KV and D1. |
| Privacy collection notice | **Infrastructure partially remediated.** Storefront sign-in/registration and delivery form surface actual configured privacy text; checkout also surfaces shipping, returns and terms. New registration and COD checkout fail closed when their required policy settings are blank. Existing customer login and history remain accessible. | Owner must supply accurate reviewed policy text in Admin > Legal & support; nonempty text does not establish legal adequacy. Merchant facts, rights/grievance, deletion/retention, age eligibility and guest checkout remain open. |
| Dark patterns: drip pricing | **Partially remediated.** Bag displays configured shipping and total before checkout. | Verify actual shipping, taxes and consumer disclosures for supported markets. |
| Browser tracking/consent | **Unchanged.** No fabricated consent records or blanket banner added. | Inventory actual deployed network/storage; resolve remote photo assets and any optional tracker/consent and withdrawal requirements before enabling optional technologies. |

Verification: baseline 45/45 and updated 50/50 local Node tests with disposable SQLite/KV mocks and synthetic policy/account/order fixtures. New tests cover admin expiry, CSRF/origin, absolute expiry, migration and logout, media publication boundaries, and policy gates. Source downloaded from the pinned GitHub revision; no production data or configuration accessed. Browser launch attempted but the installed Chromium wrapper lacked its executable; visual/mobile/Safari verification is **not performed**. No fresh dependency audit, full secret-history scan, active penetration test, Cloudflare runtime test or deployment was performed. See `HANDOFF.md` for required release steps.

Implementation guidance: [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [Cloudflare D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/).

## Remediation update — 16 December 2026 (phase 2)

Owner confirms India-only development/testing project, INR, planned returns/exchanges, COD and future online payments. No actual merchant policy has been approved. See [TEST-STORE-POLICY-DRAFTS.md](TEST-STORE-POLICY-DRAFTS.md) for internal, deliberately unpublished policy structures.

- **Customer data access / correction / erasure / grievance — partially remediated.** The customer account now has a password-confirmed, no-store JSON download (application profile, own orders and own requests; no password hashes, salts, session tokens or other customers). The additive 0012 migration supports private requests and owner-only replies; customers can withdraw their own pending request. Server authorization, Origin/CSRF, rate limits, duplicate pending request prevention and bounded text are tested. An owner response records a reply and does not itself erase or correct stored data. Actual identity/recovery alternatives, handling procedures, verified completion, retention, backups/logs and any legally required response timelines remain for owner review. If a download exceeds 500 orders or requests, the customer is directed to submit an assisted access request; customer request list is limited to the latest 100 and owner queue to 200, pending first. Application export is not a complete infrastructure data export.
- **Browser storage — improved.** Users may clear bag/wishlist from Account > Privacy & your data / Browser storage without deleting orders or the account. This is not a marketing consent withdrawal control; optional trackers and actual deployed storage/network inventory still need verification.
- **Market scope — enforced at delivery input and server checkout.** New delivery addresses must specify India. Existing orders are preserved. No remote settings changed; no online payment provider enabled.
- **Policy drafts — internal only.** Actual reviewed settings remain owner-controlled; existing registration and checkout gates unchanged. No legal compliance certification or automatic published claims.

Reference design: [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [India DPDP Act](https://www.meity.gov.in/static/uploads/2024/02/Digital-Personal-Data-Protection-Act-2023.pdf). No new claim about commencement or applicability is made here.

Verification at baseline e8ff277: 50/50 test suite. Updated: 57/57 local tests with synthetic SQLite/KV fixtures, including request isolation/lifecycle, password confirmation and throttling, CSRF/origin, export scope, additive upgrade and India delivery validation. UI wiring checked in source, not actual desktop/mobile/Safari browser: Chromium executable missing in this environment. No production access, deployment, dependency change, payment activation, live scan or real data processing.

## Remediation update — India delivery and returns (16 December 2026)

Owner confirmed India-only delivery, state/PIN controls, ordinary seven-day returns/exchanges and eventual bank refunds. New delivery availability controls use a local licensed directory snapshot (see PIN-DIRECTORY.md), not customer geolocation or an external address API. Server-side checkout matches state and PIN and checks the latest coverage in the atomic order insert. All states are closed on a new migration until configured; no live delivery or payments enabled.

Item-level returns/exchange requests capture recorded delivery dates, preserve a seven-day ordinary window and route product issues/other exceptions and unknown historical delivery dates to manual review. The [Consumer Protection (E-Commerce) Rules, 2020](https://consumeraffairs.nic.in/sites/default/files/E%20commerce%20rules_0.pdf) address defective, incorrect/misrepresented goods and other circumstances; a voluntary seven-day policy must not replace applicable consumer remedies. Owner must review actual policy, process and statutory applicability before live use. No blanket refusal of exceptional claims is implemented.

Bank refunds remain strictly fictional and available only in explicit synthetic test mode. The application accepts only fixed demo details and saves only a boolean, not bank credentials/account data. Return state and item value are not payment transactions. Live provider, secure refund operations, accounting, data retention, merchant policy, applicable return/shipping/refund terms and carrier verification remain outstanding. The customer data export now includes their return request records. Updated synthetic regression suite: 64/64. No real production checks, browser verification, deployment, or financial transactions.
