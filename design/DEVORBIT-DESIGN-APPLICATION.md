# Applying the design-reference brief to DevOrbit

## Recommendation

Use the supplied output as a design and development workflow. Its strongest idea is to give an AI agent a product-specific visual brief before it implements a screen. DevOrbit already follows part of this approach through supplied screen references, local fonts, shared controls, and screenshot comparisons.

Start with consistency and action clarity on Today and Daily Revision. Use the newer Plans and Learning Roadmaps screens as internal references. Develop a public landing page as a separate acquisition project when that becomes a priority.

These resources belong in the development process; they do not require runtime integrations or new user-facing features.

## What was checked

- Read the complete pasted document and the repository README.
- Inspected web routing, shared UI controls, global and screen-specific CSS, font declarations, native theme definitions, package manifests, and the saved roadmap-reference workflow.
- Opened the running local app on port 5194 and visually reviewed Today, Plans, Daily Revision, and Learning Roadmaps in a fresh guest workspace using the desktop dark appearance.
- Checked the linked public reference sites. This established resource availability and their stated purposes; individual third-party component code, licenses, and animation performance were not audited.

This is a design application review. Native rendering, signed-in journeys, mobile breakpoints, light appearance, and accessibility compliance were not tested in this review.

## Corrections and qualifications to the supplied output

| Resource | What was verified | Application to DevOrbit |
| --- | --- | --- |
| [Supahero](https://supahero.io/) | The direct site is a hero-section library and now says it is part of Screensdesign. The supplied bestwebdesigntools URL is a directory listing. | Research a future public product introduction, using actual DevOrbit screenshots and a clear first action. |
| Kawaii Text Animation | The supplied document does not identify a confirmed original URL. | Keep it marked unverified; do not treat the name as a dependency or research requirement. |
| [21st.dev](https://21st.dev/community/components) | A community library of React/Next.js components with previews and coding-agent prompts. | Useful references for empty states, dialogs, navigation, progress, forms, and search. Review each selected implementation before reuse. |
| OriginCube / [21st Motion Primitives collection](https://21st.dev/community/components/explore/motion-primatives) | OriginCube remains unverified. The alternative collection exists, but that does not establish that it is the original recorded resource. | Borrow interaction ideas for task completion, disclosure panels, save feedback, and review transitions. |
| [Use & Modify](https://usemodify.com/) | A typography catalogue that includes multiple proposed fonts. | Useful for future brand exploration; replacing the current fonts is unnecessary for the first increment. |
| [MotionSites](https://motionsites.co/) | A library of website prompts describing page structure, typography, motion, and responsive behavior. | Research overall marketing-page composition. Assess an actual example before choosing its design techniques. |

The component count is a changing catalogue statistic, not a quality guarantee. A community component is a candidate for review; “production-ready” should be established against our requirements. The supplied motion durations are suggested defaults, not measured findings or accessibility guarantees.

## What DevOrbit already has

| Existing foundation | Evidence | Consequence |
| --- | --- | --- |
| React + Vite web app with plain CSS | [package.json](../package.json), [src/main.jsx](../src/main.jsx) | Adapt references to this stack. Do not assume Next.js, global Tailwind, TypeScript, Motion, or Radix are installed. |
| Separate Expo / React Native app | [mobile manifest](../mobile%20app/package.json), [native theme](../mobile%20app/src/theme.js) | Share design decisions and assets; implement native interactions with native controls. DOM components cannot be pasted directly into native screens. |
| Local Geist, Space Grotesk, and Space Mono | [web font declarations](../src/design-fonts.css), native theme | Keep this family system: Geist for UI/body, Space Grotesk for headings, Space Mono for technical labels where useful. |
| Reusable controls and states | [src/ui.jsx](../src/ui.jsx) | Extend Button, Panel, Page, Tabs, Empty, Remote, and Progress before adding parallel alternatives. |
| Existing supplied design references | [roadmap workflow](roadmaps/README.md), [reader QA](../design-qa.md) | Treat the current references as the first source of visual direction. Preserve their intended geometry and assets when changing unrelated screens. |
| Theme variables and reduced-motion rule | [global CSS](../src/style.css) | Build on these foundations and validate any new motion and theme behavior. |

There is also visible design drift: Today and Revision use the larger global heading treatment, while Plans and Roadmaps use the newer, more compact presentation. The global font stack starts with Inter/system fallbacks, whereas redesigned areas explicitly use the local brand fonts. Native code contains both base and Stitch palettes. This makes consolidation more valuable than adding another visual style.

The global root uses a 14px font shorthand. The existing roadmap workflow explicitly normalizes exported rem dimensions to a 16px reference base and scopes its generated Tailwind utilities. A new component's rem-based sizing or reset styles therefore need review before adoption.

## Prioritized application

| Priority | Area | Specific change to design | Reference role | Desired outcome |
| --- | --- | --- | --- | --- |
| 1 | Shared presentation | Align page titles, typography roles, button hierarchy, spacing, surfaces, focus and feedback states with the accepted screens. Map existing web/native values to common semantic tokens. | Existing DevOrbit references first; Use & Modify only if a real typography gap remains. | Moving between screens feels coherent. |
| 2 | Today | For a new learner, make choosing a first plan clear. For an enrolled learner, emphasize the next unfinished task/session and its time commitment. Review the prominence of “Customize plan” against those goals. | 21st empty-state and dashboard patterns. | A learner can quickly identify the next useful action. |
| 3 | Daily Revision | Make the main action match the selected material: add/review a problem in Problems, create/review cards in Flashcards. Distinguish first-use onboarding from “caught up after reviewing.” | 21st empty states, forms, and progress; restrained motion references. | Clear setup and an efficient recall loop. |
| 4 | Plans and Practice | Improve loading, validation, save feedback, and completion transitions where needed while preserving the current design and learning rules. | 21st interaction references, reviewed individually. | Users understand what happened and can recover from failure. |
| 5 | Future public landing page | Explain the learning loop, show a real product preview, present starter plans, and provide one main guest-start action plus sign-in. | Supahero for the first section; MotionSites for page structure. | Visitors understand DevOrbit before entering the workspace. |
| 6 | Battles and achievements | Use brief state feedback for match start, submission and results; keep countdowns and scores legible. | Motion collection and selective text-animation references. | Better feedback during meaningful events. |

The landing page is an addition: [current routing](../src/main.jsx) redirects `/` to `/app/today`. Plan an explicit routing decision before replacing that behavior. Keep direct workspace links available.

The concrete Revision observation is visible today: its Problems tab is selected, but the page-level creation action is “New flashcard.” Also, a new guest with no problem history sees “You're caught up on problem reviews.” These are opportunities to improve action and state messaging; they are not evidence of broken review scheduling.

## Visual and interaction direction

Keep the established charcoal surfaces, lavender action color, and local typography. Purple is already part of DevOrbit's identity; the pasted advice against automatically choosing purple is not a reason to remove it.

Use the accepted Plans/Roadmaps references to define semantic roles for background, surface, elevated surface, border, primary text, secondary text, accent, focus, success, warning, and error. Map those roles to both web CSS and native theme values. Resolve intended screen-specific exceptions before replacing all palettes globally.

Use a proposed shared spacing scale of 4, 8, 12, 16, 24, and 32px. Keep existing reference-specific dimensions where required. Consolidate heading and body roles instead of adding a font family per feature.

For the initial pass, use CSS transitions for hover, focus, disclosure and save feedback. A proposed 120–200ms range is enough for many small state changes; validate it in context. Consider more expressive entrance motion only for a future marketing page or occasional achievement. Important content and actions must be available immediately, including with reduced motion enabled. Any animation library addition needs a concrete interaction that justifies it.

## A practical reference-to-implementation workflow

1. Choose one screen and its main user action. Record the current states and existing business rules.
2. Start with the supplied DevOrbit references. For a major new visual direction, inspect two or three relevant external examples and record exact URLs plus the specific idea being borrowed. A small bug fix does not need a six-site research exercise.
3. Produce a short visual brief: hierarchy, layout, existing fonts/tokens, responsive changes, state behavior, and any proposed dependency.
4. If adopting source code, inspect the actual component's license, dependencies, keyboard behavior, semantic structure, theme assumptions, and mobile behavior. Prefer an adaptation of our shared primitives where feasible.
5. Implement one complete vertical slice, preserving routing, authentication, API contracts, guest/account persistence, task identities, scheduled-day rules, and revision behavior.
6. Compare the rendered screen against the chosen direction and verify relevant user flows. Record the evidence and limitations alongside the existing design artifacts.

Useful success checks for the first slice:

- Today has an understandable primary action in both first-use and active-plan states.
- Revision clearly distinguishes no history, no due items, a populated queue, an active session, and completion.
- Loading, pending, success and recoverable error states are understandable without animation alone.
- Keyboard focus remains visible, screen content does not depend on hover, and reduced-motion preferences are honored.
- Desktop, tablet and phone layouts work without unintended page-level horizontal scrolling; native touch targets and safe areas are checked on native implementations.
- Contrast is measured before claiming WCAG AA conformance.
- Run the web build and behavior checks appropriate to the implemented change. Use the existing planning browser/model suites if plan behavior is touched; use the mobile build and relevant smoke checks for native changes. This report itself does not require application tests.

Potential product measures are time to first plan adoption, time to next task, and completion of a review session. Establish a baseline before claiming a visual change improved them.

## Reusable prompt for the next UI task

> Improve [target screen] in DevOrbit for [primary user action]. Read the README, this brief, the screen implementation, src/ui.jsx, the relevant CSS, and the corresponding native screen if it is in scope. Use the current accepted DevOrbit references first. For a substantial new design, inspect two or three relevant external examples and explain exactly which characteristics fit this task. Keep Geist, Space Grotesk, Space Mono, and the established palette unless this task explicitly changes branding. Adapt component ideas to React/Vite/plain CSS and Expo/native controls. Review any copied source's license and dependencies. Preserve routing, auth, API contracts, guest/account data, plan progress and revision rules. Define first-use, populated, loading, pending, error and completion states before implementation. Use purposeful motion with a reduced-motion alternative. Implement only the scoped screen and necessary shared changes, inspect the actual rendered result at relevant sizes, and run checks appropriate to the behavior changed. Report what changed, the validation evidence, and remaining limitations.

Keep this as a scoped design brief. Adding a rule to AGENTS.md that requires visiting every resource before every frontend edit would create unnecessary work. If repository-wide guidance is added later, a short pointer to this brief is sufficient.
