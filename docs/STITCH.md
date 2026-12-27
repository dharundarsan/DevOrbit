# Google Stitch in Codex

Use the [DevOrbit Stitch canvas](https://stitch.google.com/projects/10412035106972586349) for new concepts. The project ID is `10412035106972586349`. The Google account connected to Stitch needs access to this private project.

## Set up on another Codex host

1. Check for Stitch in **Settings → MCP servers** or type `/mcp` in Codex. If Codex can list the DevOrbit screens, the connection is ready.
2. For a host without Stitch, sign in to [Stitch Settings](https://stitch.withgoogle.com/settings) and create a Stitch API key. Make it available to the Codex process as `STITCH_API_KEY`. On Windows, you can set this in **Edit environment variables for your account**. Keep the key outside the repository.
3. Merge the following into your user-level `~/.codex/config.toml`.

   ```toml
   [mcp_servers.stitch]
   url = "https://stitch.googleapis.com/mcp/v2"
   tool_timeout_sec = 300

   [mcp_servers.stitch.env_http_headers]
   "X-Goog-Api-Key" = "STITCH_API_KEY"
   ```

4. Fully restart Codex, then ask it to list the screens in project `10412035106972586349`. A project listing or screen listing verifies account access. The `/mcp` menu shows which servers are active.

For more setup options, see the [Google Stitch configuration for Codex](https://github.com/google-labs-code/stitch-skills) and the [Codex MCP setup guide](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).

## Generate and verify a screen

> Use Google Stitch to generate one desktop concept for `/app/today` in project `10412035106972586349`. Use the current DevOrbit dark theme and make resuming the active learning session the primary action. Use sample data. Return the project link and screen title.

On the v2 endpoint, use `canvas_list` to inspect the project and `conversation_send_message` to generate new concepts. To bring an existing HTML concept into this canvas, save the HTML with `file_save` and add it as a screen with `canvas_add`.

Review the concept in Stitch. When implementing it, map the layout to DevOrbit's React components and existing routes. Verify the local screen with `npm run -s ui -- today` and add an assertion for the intended workflow. Use `--mobile` for the narrow web viewport and `--shot` when you need a screenshot.
