# Web UI verification

For routine local functional checks, prefer the existing focused Playwright suites or the compact CLI. Use the interactive browser for visual review, live sessions, unclear failures, or when requested.

- Run `npm run -s ui -- plans` for a fresh guest visit. Replace plans with a section or /app/... path. The CLI starts and stops Vite and Chromium. No API server is needed for guest-only screens.
- Batch actions and assert the expected outcome in one command. For example, run `npm run -s ui -- plans "click:button:Discover tracks" "fill:Find a plan=System Design" "see:heading:28-Day System Design Lab"`.
- Use exact accessible names with click:role:name and see:role:name, fill:label=value for inputs, text:exact for visible text, and reload to check persistence. Quote steps containing spaces. Each command starts fresh.
- Add --mobile for a 390px web viewport, --controls for a limited list of main or dialog controls, or --shot for a viewport PNG. Failures automatically attempt a screenshot in tmp/ui. Inspect images only when useful.
- Check the JSON path, headings and overflowPx. A successful visit alone does not verify a workflow or visual quality. Use an explicit final assertion for async changes.
- Default fixtures cover guest session and config. Other API calls fail. For data-backed checks use a focused suite or set DEVGROWTH_TEST_ORIGIN to a running local test app with its API. In connected mode requests are real. Use test data and avoid unintended writes.

## Google Stitch

Use the [DevOrbit Stitch canvas](https://stitch.google.com/projects/10412035106972586349) (project ID `10412035106972586349`) for requested UI concepts. Use Stitch MCP v2 for canvas writes. Keep new concepts in this project unless the user picks another destination. Use the app's current routes, design tokens, and sample data in prompts. Use the Playwright CLI above to verify behavior after implementation.

See [Google Stitch setup](docs/STITCH.md) for local configuration and a workflow example.

## React Native mobile development

- Read [the mobile design guide](docs/mobile-design/README.md) first. Use the local [screen manifest](docs/mobile-design/screen-manifest.json) and open only the relevant feature HTML. Sync Stitch incrementally when needed. Avoid full-project retrieval.
- Prefer corrected Direction B v3 frames. Use v2 for missing details only. Exclude reference-only boards from app screens. Reuse [centralized tokens](docs/mobile-design/design-tokens.json) and preserve business logic and integrations.
- Verify light and dark modes. From `mobile app`, run `npm run build:web` before focused preview tests such as `npm run test:smoke`, `npm run test:planning`, `npm run test:practice` or `npm run test:article-reader`. Record results and device gaps in [implementation status](docs/mobile-design/implementation-status.md) after each batch.
