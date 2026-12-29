# DevOrbit native mobile references

[Stitch project](https://stitch.google.com/projects/10412035106972586349) · Batch 0A references · [Batch 0B architecture audit](architecture-audit.md)

## Read the minimum for a feature

1. Open the small [screen manifest](screen-manifest.json). Use its feature index, for example [Today](screens/today/index.json).
2. Pick the relevant primary key, for example `v3-b1-today-active`. Paths are relative to this directory. Start with its light HTML, then check the dark file for theme details. Use [design tokens](design-tokens.json) and [component candidates](component-mapping.json). Never run the downloaded scripts as build steps.
3. Prefer correction frames (`v3-c-*`) for individual states. Treat the five example boards as references only. Use v2 where v3 lacks detail, particularly auth, system states, search, notifications and solution editing. Exclude old navigation and superseded behavior.
4. Compare the proposed flow with [existing routes](navigation.json) and current app logic. Read [implementation notes](implementation-status.md) for unresolved design differences. Log changes there.
5. Avoid loading the full [sync metadata](sync-manifest.json) or all HTML in a conversation. Query an individual record by local path when retrieving a source node.

## Scope and provenance

Initial inventory included 966 canvas items and 1,786 file and directory entries across the project. Only native HTML and its shared design sources are cached. The 270 v3 frames comprise 130 application pairs and five reference pairs. The 194 supporting v2 frames cover 97 selected pairs. [Selection rules](scripts/selection.json) are explicit. Desktop, mobile web, earlier alternatives, v2 duplicates and unused v2 screens are outside this cache. Feature assignments are based on stable screen identifiers.

The four shared files are the root DESIGN.md and tailwind.config.js plus their counterparts under design-systems/devorbit-mobile. Both theme scripts are kept at the relative paths used by the HTML. The token index extracts exact theme extensions via static parsing. No downloaded JavaScript is evaluated. Values are CSS references, not native runtime measurements. The v3 primary tokens are #6B38D4 and #D0BCFF. Do not mix in the supporting v2 palette. No generic icon sizes or animation defaults were invented. See [external asset notes](assets/README.md). Browser previews can contact the listed external hosts.

## Verify locally

Run from the repository root with Node 22 and the existing project dependencies, including @babel/parser.

```powershell
node docs/mobile-design/scripts/cache.mjs verify
```

Verification checks local bytes against the stored SHA-256, required files, complete theme pairs, referenced local resources, feature indexes, JSON and token regeneration. v3 also checks theme markers and records normalized text or dimension mismatches as review notes in feature indexes. File integrity does not prove interactive behavior or native accessibility.

## Refresh through Codex with the connected Stitch MCP

Ask Codex to refresh the cache following this recipe. No separate API key or new packages are needed in the repository. The scripts process staged data locally. They do not contact Stitch independently.

1. Create a fresh ignored directory under tmp for this run and assign its path to `$stage`. Use Stitch v2 read-only canvas_list and file_list for project 10412035106972586349. Follow every nextPageToken for both, including root configuration files. In the tool runtime serialize the combined arrays directly to JSON without displaying HTML. Save canvas nodes as canvas.json with name, sourceUri, title, width and height. Save files as files.json with path, etag and contentSizeBytes. Do not include credentials. When changing the v2 allowlist review supporting gaps and preserve the existing cache.
2. Build the selection and calculate changes.

```powershell
node docs/mobile-design/scripts/index-inventory.mjs $stage
node docs/mobile-design/scripts/cache.mjs plan $stage
```

3. Read only needed.json from the stage. For those source paths use Stitch file_get in small batches of about 20. Serialize each result as a JSON array of [path, content] pairs named chunk0.json, chunk1.json and so on. Preserve UTF-8 source text and line endings. Skip file_get for an empty list. A tool runtime can transfer batches using JSON.stringify and apply_patch to the stage without sending HTML to chat.
4. Import and verify. Import checks source bytes against the listed SHA-256 ETag and size, refuses unmanaged files, changed local files or missing prior sources, and only writes changed source files. New unknown feature prefixes or ETag formats require review. Keep earlier versions until a rename is resolved.

```powershell
node docs/mobile-design/scripts/cache.mjs import $stage
node docs/mobile-design/scripts/cache.mjs verify
node docs/mobile-design/scripts/cache.mjs plan $stage
```

5. Expect zero remaining downloads. Inspect any review notes, update the human-maintained component, navigation and status documents as needed and remove only the temporary files created for this run. Never write to the Stitch canvas or application code during a reference refresh.

