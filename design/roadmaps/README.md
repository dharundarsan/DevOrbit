# Roadmap visual source

`reference/` contains the supplied ZIP's original HTML and screenshots. The application keeps its shared desktop sidebar; only the screen content is recreated.

Web content uses React elements generated from `shared/roadmap-templates.json`, extracted from the original HTML. Event handlers in the exported HTML are discarded and replaced with application actions. No reference scripts are executed in the browser. The supplied SVG tree paths and local Material Symbols font are retained.

`src/roadmap-utilities.css` is a compiled, scoped snapshot of the export's Tailwind configuration, with preflight disabled. Rem values are normalized to their original 16-pixel base so the existing application's 14-pixel root cannot change reference geometry. Utilities are restricted to `#roadmap-design`.

`scripts/extract-roadmap-design.py` regenerates the template and metadata JSON and creates a temporary Tailwind configuration. To regenerate utilities, run the extractor, compile with Tailwind CSS 3.4.17, and convert rem dimensions to px at 16px per rem. Do not include the original reference sidebar in the app.

Native screens use the same template geometry, palette, font assets, path metadata, and original mobile SVG paths, implemented with native controls. They share the personal-plan action and schedule preview logic with web.

The add dialog includes the required personal-schedule review and exclusions in addition to the source design. Actual enrollments, estimates, selected modules, dates, and workload warnings replace example values. Existing enrolled work and shared templates retain the isolation guarantees covered by `tests/engineering-paths.test.js`.
