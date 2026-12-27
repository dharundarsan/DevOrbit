# Web UI verification

For routine local functional checks, prefer the existing focused Playwright suites or the compact CLI. Use the interactive browser for visual review, live sessions, unclear failures, or when requested.

- Run `npm run -s ui -- plans` for a fresh guest visit. Replace plans with a section or /app/... path. The CLI starts and stops Vite and Chromium. No API server is needed for guest-only screens.
- Batch actions and assert the expected outcome in one command. For example, run `npm run -s ui -- plans "click:button:Discover tracks" "fill:Find a plan=System Design" "see:heading:28-Day System Design Lab"`.
- Use exact accessible names with click:role:name and see:role:name, fill:label=value for inputs, text:exact for visible text, and reload to check persistence. Quote steps containing spaces. Each command starts fresh.
- Add --mobile for a 390px web viewport, --controls for a limited list of main or dialog controls, or --shot for a viewport PNG. Failures automatically attempt a screenshot in tmp/ui. Inspect images only when useful.
- Check the JSON path, headings and overflowPx. A successful visit alone does not verify a workflow or visual quality. Use an explicit final assertion for async changes.
- Default fixtures cover guest session and config. Other API calls fail. For data-backed checks use a focused suite or set DEVGROWTH_TEST_ORIGIN to a running local test app with its API. In connected mode requests are real. Use test data and avoid unintended writes.
