# Shop-first opening
The user approved the cinematic session intro but requested a shorter, permanent homepage that prioritizes shopping and does not depend on any product. The first screen now uses the original generated silk-installation poster and a six-second silent animated camera push/pull. Both are self-hosted. They are conceptual brand artwork, not footage or photos of inventory. No external API, film service or recurring cost is added.

- `public/opening-assets/silk-installation.webp` (1600 × 900); `silk-gallery-loop.mp4` (1280 × 720 H.264, 6s). Artwork generated for FORM FOUR using built-in ImageGen; animation rendered with FFmpeg from the still. See the separate cinematic asset pack's provenance/readme.
- One compact hero; no product carousel, scroll lock, long cinematic corridor or synthetic product display. The primary link always goes to #shop. Published campaign photography/video and headline/CTA settings are preserved, and a custom non-shop CTA can still appear as a secondary action.
- The complete real catalogue, search, size/price/stock/saved filters, existing product-detail and bag flow now follow the hero directly. New arrivals and existing editorial rooms remain after the shop. Shop heading has no delayed scroll reveal or decorative chapter number; sticky navigation stays visible while browsing.
- The single film control applies to the active film, with poster fallback, lazy playback, pause offscreen/hidden, reduced-motion/data-saver support, and a fallback to permanent media for failed custom campaigns.
- The intro is unchanged: one skippable 1.5-second reveal per session, bypassed on hash links/reduced motion.
- No database/API/admin/checkout migrations or dependencies.
