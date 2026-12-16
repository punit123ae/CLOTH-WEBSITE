# FORM FOUR — development-only policy workspace

**Owner-confirmed scope (16 December 2026):** India only; INR; returns and exchanges planned; COD and future online payments; development/testing project, not an operating merchant.

**Do not publish these drafts as actual merchant policies.** They are internal planning material. For disposable local/isolated previews, use synthetic records and obvious test notices (the SQLite fixture already supplies synthetic policy text for checkout regression tests). Default registration/checkout policy gates must not be bypassed with placeholder text in a real environment. No payment provider is connected; no real orders or payments should be accepted while this is a test project.

## 1. Privacy notice — draft structure

- **Controller / seller:** [actual legal name, address and contact details].
- **Purpose and data:** account email and protected password credentials for sign-in; order items, name, delivery address and phone for order processing; request content for rights/support handling; first-party bag and wishlist stored on the device. Verify deployed logs, Cloudflare processing, backups, media providers and international transfers before describing them.
- **Retention:** [reviewed schedule for accounts, requests, orders, logs, backups and media; lawful exceptions and disposal]. Do not promise deletion on a fixed date without an implemented process.
- **Controls:** Account > Privacy & your data can download application-held profile, orders and requests after password confirmation, clear this device's bag/wishlist and request access, correction, erasure or grievance review. Requests are handled by the owner, not automatically executed. Add an actual alternative contact for people unable to sign in.
- **Children / eligibility:** [review appropriate account/purchase eligibility and parental ordering rules before real use]. Do not collect date of birth or identity documents without a justified need.
- **Optional data use:** no marketing permission should be inferred from registration, checkout or rights requests. Reassess consent and withdrawal before adding optional analytics, advertising, embeds or marketing.
- **Published contact and revisions:** [working privacy/grievance contact, version, effective date].

## 2. Terms of use and sale — draft structure

- Identify the actual merchant and contact, supported market (India), and applicable purchase eligibility.
- Describe catalogue accuracy, stock, pricing in INR, applicable charges, acceptance/confirmation and cancellation flow.
- Explain actual order processing and COD rules. Online payment is only a planned feature; do not claim it is available until a suitable provider has been implemented and verified.
- Specify warranties, product descriptions, complaints and applicable consumer remedies; do not insert blanket exclusions or fabricated legal identities.

## 3. Shipping — draft structure

- Delivery within India only. Specify supported PIN codes, actual carriers, serviceability, shipping fee and any applicable charges.
- Provide accurate dispatch estimates, delivery estimates, tracking, delays and undeliverable order handling.
- Determine actual address-correction procedure before dispatch. Do not claim a delivery schedule, free shipping threshold or coverage that has not been decided.

## 4. Returns, exchanges and refunds — draft structure

- Returns and exchanges are planned; [actual return/exchange window, eligibility rules, product-condition requirements, request process and contact].
- Specify who pays return shipping, replacement availability, handling of damaged/incorrect/defective goods and customer remedies.
- Specify refund eligibility, method, timing and how COD refunds will be processed once the real process exists. Online refunds depend on the future payment provider.
- No invented refund period or unconditional refusal of statutory remedies.

## Before a real launch

Owner/merchant and qualified reviewer must supply the actual legal identity, merchant address, public support/grievance contact, eligibility rules, tax/product disclosures, shipping plans, return windows, privacy inventory, retention and request-handling responsibilities. Review current Indian rules and applicability (see COMPLIANCE-AUDIT.md). Then publish reviewed text through Admin > Legal & support. Keep ordering closed until the operational and security release checks have been completed. Do not use real customer records in development.

### Owner-confirmed update

Ordinary return/exchange requests: seven days from recorded delivery. Product defects, incorrect items, late delivery, and other circumstances can be reviewed individually outside the ordinary window; the code must not treat a blanket seven-day limit as a waiver of applicable consumer remedies. Bank transfer is the intended refund method, but testing supports only fixed fictional bank details and a simulated outcome, with no money movement. Do not request real bank details or claim a refund has been sent. Decide actual refund processing, shipping treatment, return condition, exchange stock/logistics and legally applicable handling before opening the real store.
