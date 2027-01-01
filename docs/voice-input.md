# DevOrbit voice input

The web app offers dictation in AI Mentor (/app/mentor), mock interviews
(/app/coding?section=mock), and Knowledge Vault (/app/vault). Each mic action
requires a user gesture. The browser requests access after model preparation.
A dedicated worker receives 16 kHz mono samples and returns live text. Closing
or cancelling the recorder stops the tracks and discards its worker. No audio
is saved or sent to the server. Review the final text before sending or saving.

## Deployment

The default public pack URL is the DevOrbit R2 development bucket under
/tinyasr/v1. For production, set VITE_TINYASR_MODEL_BASE_URL to the public
HTTPS model directory on the R2 custom domain, update connect-src in
vercel.json to match its origin, and allow the app's exact origin in the R2
GET and HEAD CORS policy. Include preview origins used for testing. No
storage credentials belong in Vite variables. Serve gzip files as binary
objects without a Content-Encoding header. The worker decompresses them.

The script policy grants wasm-unsafe-eval for WebAssembly. The worker and
AudioWorklet scripts are same-origin. Microphone permission is restricted
to the app origin. Use HTTPS or localhost. The browser needs Cache Storage,
WebAssembly SIMD, DecompressionStream, Web Crypto and AudioWorklet.

The browser caches selected packs and the runtime. Clearing site storage
or browser eviction means a new download. The full site still requires
network access to load. Cloudflare Workers AI review uses the existing
authenticated /api/v1/mentor endpoint and its limits. The user's Mentor
Gemini key stays scoped to Mentor. Interview answers live in memory until
the session ends. Saving feedback and reflections is explicit.

## Runtime provenance

- Single-threaded web/tinyasr.wasm from [dkaraush/tinyasr](https://github.com/dkaraush/tinyasr/tree/82df8aaa266baacd80f54f80459028dd24e55b31/web).
  SHA-256 feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7.
  Apache 2.0 license bundled in public/voice.
- [TelegramMessenger/TinyASR models](https://huggingface.co/TelegramMessenger/TinyASR/tree/688bb321efd4609a4ff1378647faba0a6ce4e48e/models)
  including Silero VAD (MIT). See src/voice/models.js for sizes, pack mapping
  and pinned SHA-256 digests. The client checks hashes before use. For a new
  version, use a fresh URL path, update the digests and test runtime compatibility.

## Verification

Run npm run build then node tests/voice.browser.js. The suite serves the
production build with the Vercel headers and uses fixtures for API calls.
For actual inference set VOICE_MODELS to a local folder containing the
compressed models and VOICE_WAV to a WAV recording containing the English
phrase "binary search". Chromium supplies this as a simulated mic. Device
checks should include mobile browsers, permission denial and code-switching.

