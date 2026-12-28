# Web font assets

WOFF2 derivatives of the parent directory's bundled fonts. The original TTFs are retained for the native app and source/reference use.

- Geist: see [Geist-LICENSE.txt](../Geist-LICENSE.txt).
- Space Grotesk: see [SpaceGrotesk-LICENSE.txt](../SpaceGrotesk-LICENSE.txt).
- Space Mono: see [SpaceMono-LICENSE.txt](../SpaceMono-LICENSE.txt).
- Material Symbols: preserves the source font's embedded copyright/license metadata.

`MaterialSymbols.woff2` includes the icon ligatures currently referenced in web/shared source; text fonts retain their full contents. `icons.json` records source coverage for tests and regeneration and is not imported into the web app.

Regenerate with `python scripts/build-web-fonts.py` from the repository root in an environment with FontTools/Brotli installed. `npm test` checks for new icon names missing from the subset. Neither Python nor a font service is required at runtime or during the Vite build.
