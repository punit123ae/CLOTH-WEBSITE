---
name: form-four-visual-build
description: Implement or restore FORM FOUR storefront visuals, especially the moving rack, lookbook, colour studio, product imagery and responsive animations. Use for reference-based UI work; not for unrelated bot tasks or restoring the removed couple feature.
---

# Visual implementation workflow
1. Read root AGENTS.md and docs/CODEX-PROJECT.md. Inspect git status, current HTML and section JS/CSS. Determine exactly what the user asked to preserve.
2. When V1/V2 is referenced, open the actual provided archive safely (inspect entries; no path traversal or executing archive scripts). Locate the original section HTML/CSS/JS and assets. Map DOM, geometry, type, timing, image sources and drag/click behavior. If source or rights are missing, report this and use an explicitly approved fallback, not a guessed clone.
3. Capture baseline local desktop/mobile screenshots if browser is available. Use source-derived styling scoped to the requested section; preserve shared store actions and backend. Keep actual uploaded products from existing catalogue; handle additions, hiding/deletion, missing images, long names, empty state and zero stock. Do not create duplicate product storage.
4. Reuse existing `detail(product)`/bag flow after inspecting current code. For rack: preserve hanger/rail proportions, spacing, direction, continuous motion, drag/swipe, pointer hit testing and click behavior. Pause when offscreen and during interactions; honor reduced motion. Avoid layout thrashing and unbounded clones/RAF loops.
5. Keep image assets local/owned/licensed; no paid API, unverified remote artwork or restored couple feature. Only change unrelated code when unavoidable and explain why.
6. Run changed JS syntax checks and `npm test`. In browser at 1440 and 390 widths, verify screenshot, interaction, real local catalogue and console/network errors. Simulate new, hidden, deleted and sold-out products using test DB. Report unavailable checks truthfully.
7. Return concise implementation summary, screenshot evidence if obtained and blockers. Do not push/deploy unless asked. If asked for ZIP, include complete source (no secrets, node_modules or production data).
