# FORM / FOUR V4 — existing Cloudflare store update

This package updates the deployed V3.1 KV store. It uses the existing `DB` and `MEDIA` bindings, and requires no R2, new service, new account or new setup token. Keep the existing Cloudflare account and database. The included configuration contains the IDs from the successful previous deployment. If those have changed, retain your current working wrangler.jsonc instead.

## Update on Windows

1. Make a backup of your current project folder. For a live client store, also export/back up the D1 database before applying migrations; do not share backups containing customer data.
2. Extract this ZIP directly into the existing `FORM-FOUR-V3-CLOUDFLARE` directory and replace matching files. The ZIP contains files at its root, not a nested wrapper.
3. In CMD in that directory, run `npm run db:remote`. Confirm migration `0003_pair_look.sql` when asked. This adds an optional paired photo field; existing product, account, session, settings and order data are preserved.
4. Run `npx wrangler deploy`. If it reports an error, stop and inspect the output before retrying. Do not create another database or KV namespace. Do not re-import sample-catalog.sql.
5. Refresh the existing storefront and admin with Ctrl+F5. Sign in using the existing administrator account. No setup token is needed for an existing administrator.

## Admin

Products & inventory: select rows to archive or restore. Archive all hides all items. Remove all products permanently deletes never-ordered items, and archives previously ordered items so cancellations can still restore stock. The destructive action requires typing DELETE ALL, and checks the displayed catalog count. Media blobs remain intact (including shared images); this is not a media garbage collector. Archived products remain in admin and can be restored.

Add/Edit product: choose a JPEG/PNG/WebP up to 20 MB. Product cleanup defaults to on: a border-connected color-based algorithm removes a consistent plain background, keeps existing transparency, or retains the original if uncertain. Center and resize creates a 960x1200 WebP with safe margins and preserved aspect ratio. Review the checkerboard preview, adjust toggles, and click Use processed image. The resulting upload must be under 4 MB. Re-select the source photo to retry; clear a pending selection if you want to save without it. Save product to publish.

Optional paired model photograph: upload a photo of two people already wearing the actual product; no background removal or fixed crop by default. Select Use processed image, then Save product. Seasonal Studies shows that photograph when the product is clicked or dragged onto the stage. Otherwise it overlays the catalog garment on two original illustrated figures. The local test image option is still private and does not upload or save the image. The old V1 used fixed externally hosted couple images, not generative AI. V4 does not perform photorealistic virtual try-on or predict fit, and does not send product photos to third-party AI services. Real model photos should be licensed and accurately represent the item. Complex backgrounds and light garments on light backgrounds need manual review; the heuristic may remove product edges. Turn off the background removal toggle if necessary. No additional payment integration or legal changes are included.

## Verification

`npm test`: 7 local tests cover previous API flows, paired photo validation, bulk admin permissions and confirmations, preserving order history and stock, KV upload and synthetic background-removal cases. JS syntax checked. Browser navigation was blocked by the testing environment (ERR_BLOCKED_BY_ADMINISTRATOR); full browser, real Cloudflare deployment and actual image quality remain unverified. The original continuously right-moving rail code is retained unchanged.
