# FORM FOUR Visual References

**Reviewed:** 2026-12-14
**Repository baseline:** `main` at `1fd979a` (latest `origin/main` when reviewed)

This is a visual supplement to [`DESIGN-REFERENCES.md`](DESIGN-REFERENCES.md), which records the references behind the current homepage. It documents direct browser observations, saved captures, what could not be verified, and ideas that may help future work on FORM FOUR.

## Current FORM FOUR context

The latest [`HANDOFF.md`](../HANDOFF.md) describes a new cinematic homepage, a product rail, and refreshed footer, alongside the existing Wardrobe, Fitting Room, Hanging Room, AI Studio, and transparent asset review pipeline. [`DESIGN.md`](../DESIGN.md) and [`MOTION.md`](../MOTION.md) record the current editorial clothing-studio palette and distributed motion system. The storefront already has a cinematic opening, a moving product rail, 3D Lookbook and Colour Studio motion, and product inspection and bag flows.

These references therefore point to art direction, content hierarchy, and motion details. They do not justify adding another hero, another moving rail, duplicate product editor, or separate cart flow. Keep FORM FOUR's real product records, active-product rules, existing product inspection and bag behavior, and its reduced-motion and mobile fallbacks.

Relevant current implementation: [`public/home.css`](../public/home.css), [`public/home.js`](../public/home.js), [`public/wardrobe-rail.js`](../public/wardrobe-rail.js), [`public/shop-v5.css`](../public/shop-v5.css), [`public/lookbook-v5.css`](../public/lookbook-v5.css), and [`public/rail-v5.css`](../public/rail-v5.css).

## Method and evidence limits

- Opened each requested site in a real browser and used desktop (`1440×900`) and mobile (`390×844`) layouts for the storefront examples.
- Opened Motion's Boutique interactive preview, v0's template directory and two individual e-commerce templates, and a 60fps motion sample. Watched the 60fps sample through browser playback and saved a short local recording; extracted still frames with the installed FFmpeg for comparison. Motion's Boutique recording contains scroll-only states.
- Used Awwwards MCP to search for apparel references and retrieve Atticus Finch's listing and design metadata. Its live screenshot, hover, scroll, and motion-capture tools could not run because the optional Playwright dependency is absent. No packages were installed.
- Motion in Design and 60fps provide descriptive text about their effects. I treated that copy as secondary evidence: only visible behavior is called browser-observed below. Source code and underlying runtime were not inspected.
- No account sign-in, subscription, checkout, template duplication, form submission, or purchase was performed. I did not launch scans, buy credits, or contact reference-site owners.

## Shortlist for FORM FOUR

| Rank | Reference | Best use | Fit |
| --- | --- | --- | --- |
| 1 | [Atticus Finch Clothing](https://atticusfinchclothing.com.au/) | Apparel storytelling, product-grid rhythm, and responsive navigation | Strongest direct fashion-store reference; screenshots show desktop and phone layouts. |
| 2 | [Motion — Boutique](https://www.motionin.design/gallery/boutique) | A product-led lookbook concept and typography around isolated garments | Useful for presentation studies; its moving-wall selection behavior was not verified. FORM FOUR already has a moving rail/rack, so reuse only if a specific product-inspection gap is found. |
| 3 | [v0 — Boty e-commerce template](https://v0.app/templates/qBkSkVmHc8R) / [live preview](https://v0-boty-website-design.vercel.app/) | Editorial type over a product image and a soft, warm product palette | The actual preview loaded at desktop and phone sizes. Treat its unusually empty sections and sample copy as template artifacts, not design requirements. |
| 4 | [60fps — Shop 3D Snow Globe](https://60fps.design/shots/shop-3d-snow-globe-spin-look-around-animation) | A short study of camera movement and an animated product container | Motion is legible in the captured video frames, but this app-style 3D metaphor is not a direct fit for the current rack and should not be duplicated. |
| 5 | [Recent — Low-FPS Drag Carousel](https://recent.design/i/1ilbdh7-low-fps-drag-carousel) | A motion-study reference for separating smooth pointer movement from a deliberately stepped visual layer | Useful only as a motion concept; observed within Recent's media preview, not tested as a drop-in web component. |

### Comparison baseline: current homepage

The reference pages below were compared against the current main-branch handoff, rather than against an older storefront screenshot. The current homepage's imagery and new copy are documented in [`HANDOFF.md`](../HANDOFF.md); this research does not replace that source of truth.

## Reference notes

### 1. Atticus Finch Clothing — apparel storefront

**URL:** [atticusfinchclothing.com.au](https://atticusfinchclothing.com.au/)
**Awwwards result:** Atticus Finch Clothing, Honorable Mention, listed 15 Nov 2026; live URL confirmed from Awwwards MCP.
**Captures:** [desktop full page](visual-references/captures/atticus-home-desktop.png) · [phone full page](visual-references/captures/atticus-home-mobile.png)

![Atticus Finch Clothing, desktop full-page capture](visual-references/captures/atticus-home-desktop.png)

![Atticus Finch Clothing, phone full-page capture](visual-references/captures/atticus-home-mobile.png)

**Observed:** A dark, full-viewport fashion image carries a small centered wordmark and a single availability link. A clean white product area follows with square, pale-background product imagery, compact names and prices, and small saved-item icons. Editorial brand copy and a curated “top picks” area add context before the store/location panel and dark blue footer. At phone width, the menu and search condense to icons around the centered wordmark; footwear stays in a two-column grid and the editorial section stacks vertically.

**Motion and interaction:** The saved captures establish layout only. They do not prove that the hero is a video or that cards have a particular hover transition. I did not open a product, save an item, or start checkout.

**Implementation idea:** If a future FORM FOUR catalogue view needs a calmer browse mode, preserve generous product-image scale and a compact name/price line, then let the existing product-detail and bag actions handle selection. Keep FORM FOUR's own colors, type, and actual products. Avoid hiding important names behind ellipses on mobile.

**Performance:** Keep product images correctly sized with responsive sources and lazy-load below-the-fold rows. If a future campaign uses a moving hero, serve a poster and a reduced-motion/static fallback; this review did not establish that Atticus uses video.

**Rights:** No asset or screenshot reuse license was found during this review. Brand, product photography, copy, and logos remain the site's property; use this capture for commentary and do not ship its assets.

### 2. Motion — Boutique interactive lookbook

**URL:** [motionin.design/gallery/boutique](https://www.motionin.design/gallery/boutique)
**Captures:** [preview screenshot](visual-references/captures/motion-boutique-desktop.png) · [scroll recording](visual-references/captures/motion-boutique-scroll.webm) · [frame 1](visual-references/captures/frames/motion-boutique-01.png) · [frame 3](visual-references/captures/frames/motion-boutique-03.png)

![Motion Boutique, opening title and garment figures](visual-references/captures/frames/motion-boutique-01.png)

![Motion Boutique, garment wall after scrolling](visual-references/captures/frames/motion-boutique-03.png)

**Observed:** The preview places isolated model cut-outs at different sizes and positions around a very large serif “BOUTIQUE” wordmark. Scrolling changes the wall's composition and brings repeated rows of garments into view; a compact detail/prompt card stays near the lower-right edge. Light, dark, and system theme controls are visible. The preview also shows a “click a look to magnify” hint.

**Interaction status:** The scroll states are captured above. I attempted to click a moving look card; the target kept moving and did not settle within the browser action timeout, so I could not verify the selection/detail state. The page's descriptive copy claims click-to-magnify, camera movement, drag/pan, zoom, and escape-to-close behavior; treat those as creator-described behavior, not confirmed behavior in this review. The capture is scroll-only and does not contain a verified selected garment.

**Implementation idea:** The reusable idea is a clear separation between garment imagery, editorial label, and one small collection/detail panel. FORM FOUR's existing rack, product detail and bag flow already cover the main shopper journey. Do not add a second full-screen lookbook merely to repeat this reference.

**Performance:** The creator description says the demo uses an animation frame loop, a looping wall, and a camera-like projection. That implementation detail was not independently measured. For any future related motion, avoid updating offscreen garments, use transforms rather than layout changes, suspend motion when not visible, and retain a static/mobile and reduced-motion layout.

**Rights:** The page exposes a prompt-copy action and a “Free in Modulify” link, but that is not a license for the source photographs or other assets. No permission to reuse images or code was established. Treat it as inspiration only.

### 3. v0 — Boty e-commerce template

**URLs:** [template detail](https://v0.app/templates/qBkSkVmHc8R) · [live preview](https://v0-boty-website-design.vercel.app/)
**Captures:** [desktop full page](visual-references/captures/v0-boty-desktop.png) · [phone full page](visual-references/captures/v0-boty-mobile.png)

![Boty storefront template, desktop preview](visual-references/captures/v0-boty-desktop.png)

![Boty storefront template, phone preview](visual-references/captures/v0-boty-mobile.png)

**Observed:** The actual preview loads as a skincare store. A translucent rounded navigation bar overlays a full-bleed beauty image; a high-contrast serif headline overlaps the portrait and fades into the image near the lower edge. A dark green CTA separates the headline from a scroll marker. Category pills and product/shop links appear later; the page ends with a green subscription band and a multi-column footer. At 390px the nav compresses, the headline centers, and the footer stacks. The full-page capture also shows unusually long blank areas and placeholder-style testimonial content.

**Interactions:** The preview exposes category, product, cart, account, search, and newsletter controls. I did not activate them, submit a form, or add an item. The preview is a community template demo, not a verified live shop or checkout service.

**Implementation idea:** The strongest transferable element is the type-to-image overlap, provided the garment and text remain readable at every crop. The category pills are a familiar option when there are enough products to justify filtering; FORM FOUR already has catalogue/category controls, so do not add a duplicate filter surface.

**Performance:** Use a responsive hero image with explicit aspect ratio and object position. Keep text in the document flow or use a carefully tested overlay, rather than baking headings into the image. Load product media as users approach the catalogue; make the blank gaps from this sample smaller and intentional.

**Rights:** The template page identifies a creator and community template but did not display a template-specific license in the inspected view. The live demo's model photography, copy, and layout are not cleared for reuse. Vercel's generic terms do not establish rights to every contributor asset; treat it as inspiration only.

### 4. 60fps — Shop snow-globe motion sample

**URL:** [Shop 3D Snow Globe Spin Look Around Animation](https://60fps.design/shots/shop-3d-snow-globe-spin-look-around-animation)
**Captures:** [page/player screenshot](visual-references/captures/60fps-shop-globe-desktop.png) · [5-second motion recording](visual-references/captures/60fps-shop-globe-motion.webm) · [frame 1](visual-references/captures/frames/60fps-shop-globe-01.png) · [frame 3](visual-references/captures/frames/60fps-shop-globe-03.png)

![60fps video frame 1](visual-references/captures/frames/60fps-shop-globe-01.png)

![60fps video frame 3](visual-references/captures/frames/60fps-shop-globe-03.png)

**Observed:** A tall phone mockup holds a glowing purple scene with a central glass-like sphere covered in small product tiles. The embedded clip plays automatically and the sphere changes orientation between captured frames. The player provides pause/play, mute, seek, playback rate, and fullscreen controls. This demonstrates a video-based motion reference; I did not manipulate the globe inside the original Shop app.

**Interaction status:** The site description says the source app rotates the sphere by dragging and returns it with spring physics. That direct manipulation was not available in the page player and was not verified. Only the playback controls and changing video frames were observed.

**Implementation idea:** If a specific future editorial concept needs a rotating product arrangement, begin with a compressed video or a small set of existing product images and provide a static fallback. FORM FOUR already has garment depth and rack movement; a globe is likely redundant.

**Performance:** A pre-rendered short clip costs network and decode bandwidth but avoids continuous 3D rendering. A real-time globe would add GPU and touch/drag complexity. Do not make it the only route to products; pause media offscreen, use a poster, respect reduced motion, and keep existing product inspection accessible by keyboard.

**Rights:** [60fps Terms of Use](https://60fps.design/terms) (updated 21 Nov 2026) allow using references for one's own and internal business work, while prohibiting bulk copying/rehosting the library and explaining that the referenced app's interfaces, brands, copy, and assets remain with their owners. The recorded Shop imagery is a study aid only; do not ship the video, screenshot, app artwork, or copy as FORM FOUR assets.

### 5. Recent — Low-FPS Drag Carousel motion post

**URL:** [recent.design/i/1ilbdh7-low-fps-drag-carousel](https://recent.design/i/1ilbdh7-low-fps-drag-carousel)
**Capture:** [post detail and video preview](visual-references/captures/recent-low-fps-post.png)

![Recent motion-post detail and current video frame](visual-references/captures/recent-low-fps-post.png)

**Observed:** Recent uses a masonry feed of image and video posts with a filter row (Web, Interface, Branding, Motion, Illustration, Posters, Print). Opening the Low-FPS Drag Carousel post produces a focused media lightbox, creator attribution, descriptive text, and tags over a blurred feed. Its visible example animates colorful paper-like cards across a dark field. The post description says card position tracks input at full frame rate while masks and outlines redraw at roughly 8–12 fps; I did not inspect its source or independently measure those frame rates.

**Implementation idea:** If future motion is too visually smooth or busy, test lowering update frequency for a decorative layer while leaving hit targets and drag response smooth. This is a motion-study concept only; there is no reason to add stepped rendering to FORM FOUR's product cards without a clear design need.

**Performance:** Separate interactive hit testing from decorative paint work; measure on a real phone before adopting lower-rate rendering. Keep native scroll and touch behavior intact.

**Rights:** Recent attributes the post to its creator and links back to the originating post. The original design/video remains the creator's; no reuse permission was found.

## Requested discovery sites

These are useful discovery tools rather than direct storefront references. Their pages were visually opened and captured at desktop size.

| Site | What I saw | Useful for | Capture / limitation |
| --- | --- | --- | --- |
| [Modulify](https://modulify.ai/) | Dark hero with warm orange/purple glow, a large prompt panel and preset chips, then a long sequence of product-feature panels and templates. Hero headline changes its final word; scroll sections fade into view. | Finding full template previews, not copying its AI-builder visual language into the store. | [viewport](visual-references/captures/modulify-home.png). The main tool is a creation platform; I did not generate a site or open an account. |
| [Motion in Design](https://www.motionin.design/) | Black gallery with large type, category and access filters, and live section previews; the Boutique detail page was opened. | Studying section-level motion and opening actual previews. | [gallery](visual-references/captures/motion-gallery.png), [Boutique detail](visual-references/captures/motion-boutique-desktop.png). Selection state did not verify because the moving target did not stabilize. |
| [Landdding](https://landdding.com/) | Dark directory with daily/weekly and category navigation, search, trending tags, and a responsive card gallery. Opened the Fashion & Beauty category. | Discovering actual live sites and comparing cross-category patterns. | No screenshot retained in this repository: its terms restrict site-content use to personal, non-commercial needs. The category was visually inspected, but its individual external listings were not opened in this pass. |
| [60fps](https://60fps.design/) | A light directory of app interaction clips, category tiles, app labels, and video players. Opened the Shop snow-globe entry. | Watching short interaction clips and frame-by-frame motion changes. | [home](visual-references/captures/60fps-gallery.png), [Shop sample](visual-references/captures/60fps-shop-globe-desktop.png) and video above. No paid filters or subscriptions used. |
| [Footer](https://www.footer.design/) | A dark index with style filters (typographic, small type, illustrative, grid, flat, animated, cards, bright, dark) and large example cards. | Narrow footer research when a future footer question arises. | [viewport](visual-references/captures/footer-gallery.png). FORM FOUR's footer has just been refreshed; no new footer direction is recommended here. No site-specific terms page was located in the inspected navigation. |
| [Recent](https://recent.design/) | A light, multi-column masonry feed, category filters, creator credits, and a media lightbox with post details. Opened a drag-carousel motion post. | Finding independent interaction studies, especially when searching the Motion category. | [home](visual-references/captures/recent-gallery.png), [post](visual-references/captures/recent-low-fps-post.png). The post's creator description is not a substitute for source inspection. |
| [v0 Templates](https://v0.app/templates) | A template directory with search, category cards, featured community projects, and an embedded preview frame. Opened “Shopify Ecommerce Template” and “Boty - eCommerce template.” | Opening real web template previews rather than judging thumbnails. | [directory](visual-references/captures/v0-templates-gallery.png), [Boty desktop/phone](#3-v0--boty-e-commerce-template). The Shopify template's embedded preview returned a server error, so its design and interactions remain uninspected. |

## Licensing and capture handling

- These captures and descriptions are research evidence, not production assets. Keep creator and source links with every use; do not lift product photos, brand marks, copy, code, or video into FORM FOUR.
- Landdding's [Terms of Service](https://landdding.com/terms), updated 15 Feb 2023, state that site content is for personal, non-commercial needs and other use requires prior written consent. I removed its directory captures from this public repository; the notes above record only the browser observations. Do not reuse Landdding's content commercially or take a listing asset from it.
- 60fps's [Terms of Use](https://60fps.design/terms), updated 21 Nov 2026, permit study and applying learned interaction patterns to one's own work, but do not grant rights to the source apps' interfaces, brands, copy, or assets, and prohibit systematic copying/rehosting of its library. Keep the clip and frames as reference evidence only.
- Motion, v0, Modulify, Atticus Finch, Recent, and Footer did not show an asset-reuse license in the pages inspected. Treat all of their imagery, templates, page code, and writing as copyrighted unless an applicable creator/site license is confirmed.
- v0's public template page did not expose a license for Boty's contributor-supplied assets. A “preview,” “free” label, or prompt-copy control is not proof that every bundled image or brand asset may be republished.
- These screenshots were made for a short, attributed visual review. If this repository is used as a public asset library or a screenshot owner objects, remove the relevant capture and keep the source URL plus original observations instead.

## Visual evidence inventory

The capture directory contains desktop discovery-page screenshots, two storefront examples at desktop and phone sizes, a Motion scroll recording, and a 60fps motion recording with extracted stills. Motion's recording contains only scroll states. The 60fps recording shows the embedded clip playing, not touch/drag input into the referenced app.

| File group | Evidence |
| --- | --- |
| `captures/atticus-home-*` | Atticus full-page desktop and 390px mobile captures. |
| `captures/motion-*` | Motion gallery/detail pages, 3.9 second scroll recording, and frames at 1 fps. |
| `captures/v0-*` | Template directory plus Boty desktop and 390px full-page previews. |
| `captures/60fps-*` | 60fps gallery/player screenshot, 5.1 second autoplay recording, and five 1 fps frames. |
| `captures/modulify-*`, `footer-*`, `recent-*` | Discovery and category pages requested for review. No Landdding captures are retained due to its terms. |
