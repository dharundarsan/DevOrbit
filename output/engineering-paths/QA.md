# Roadmap UI comparison

Recreated the supplied `stitch_learning_tracker_redesign (4).zip` screens. Original HTML and screenshots are retained in `design/roadmaps/reference/`. The existing desktop sidebar is intentionally retained.

Web uses extracted source markup, the original SVG tree, scoped compiled Tailwind utilities, local Geist/Space Grotesk/Space Mono fonts, and local Material Symbols. Spacing utilities use the ZIP's 16px rem base without changing the app's global root size.

Compared desktop at 1280 x 1055 CSS pixels and mobile at 390 x 884, device scale 1. Source/implementation comparison sheets are in this directory. Web catalog card geometry, padding, grid gaps, colors, and control placement now follow the supplied export. Native layouts use the same palette and dimensions with native controls; renderer font shaping can still differ slightly.

Screens captured: `web-dsa.png`, `web-catalog.png`, `web-syllabus.png`, `web-preview.png`, and their `mobile-` equivalents.

The plan dialog keeps the requested real enrollment choices, date estimates, pace warnings, explicit splitting, exclusions, and personal-schedule confirmation. These replace sample data and extend the static reference dialog. Engineering paths missing from the six visible source cards reuse the same card design. Native syllabus rows use compact mobile labels; full activity editing remains in the scheduling review.

Validation: 53 unit tests passed; web production build and Expo web export passed. Browser flows passed for DSA node selection, switching views, syllabus entry, pace warning, explicit split/review, new personal plan, and adding a second path to the existing enrollment without changing prior activities. Existing mobile smoke passed. No runtime page errors in these flows. Physical Android/iOS device verification remains pending.
