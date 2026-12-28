# Roadmap visual source

`reference/` contains the supplied ZIP's original HTML and screenshots. The application keeps its shared desktop sidebar; only the screen content is recreated.

Web content now composes Material UI directly in `src/roadmap-design.jsx`. Runtime HTML-template interpretation has been removed. The original graph geometry is retained as plain data in `shared/roadmap-graph.json` under the user's explicit graph exception, alongside an MUI list design with a toggle for comparison. The supplied SVG tree paths and local Material Symbols font are retained.

The obsolete web utility and screen stylesheets have been removed. Web layout and controls use MUI props, palette tokens and `sx`.

`scripts/extract-roadmap-design.py` remains a reference/native template extraction tool. Its template and Tailwind output are not web runtime dependencies. Do not reintroduce the reference sidebar or utility stylesheet into the web app.

Native screens use the same template geometry, palette, font assets, path metadata, and original mobile SVG paths, implemented with native controls. They share the personal-plan action and schedule preview logic with web.

The add dialog includes the required personal-schedule review and exclusions in addition to the source design. Actual enrollments, estimates, selected modules, dates, and workload warnings replace example values. Existing enrolled work and shared templates retain the isolation guarantees covered by `tests/engineering-paths.test.js`.
