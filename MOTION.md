# FORM / FOUR Motion Notes

## Current implementation (observed)
Motion is distributed across `motion-v5.js`, `hero-v5.css`, `lookbook-v5.css`, `studio-v5.css`, `rail-v5.css`, and section scripts/styles. The hero has layered depth and pointer response; the lookbook and color studio use transitions and CSS 3D transforms; the rail continuously moves product cards and supports user control. CSS includes eased reveals, staggered text, and hover/selection transitions. Verify the current files before changing behavior.

## Proposed motion direction (optional)
Use motion to support garment inspection and editorial storytelling. Keep scroll motion subtle, preserve native scroll, and use short spring-like responses for direct manipulation rather than constant bounce. On mobile, reduce scene complexity and provide static imagery; pause offscreen work and honor reduced-motion preferences. GSAP/ScrollTrigger or WebGL are optional tools, not existing dependencies or default requirements. Any new runtime dependency requires project-specific approval.

## Acceptance checks for future motion work
Check reduced motion, keyboard/focus behavior, touch/drag and interrupted interactions, narrow layouts, offscreen pause/resume, image failure, and console/network errors. Compare screenshots at desktop and mobile sizes when visual changes are made. Never claim original V1/V2 fidelity without the source references.
