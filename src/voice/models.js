const base = (
  import.meta.env.VITE_TINYASR_MODEL_BASE_URL ||
  'https://pub-6e6ac28faa4b4638809c5f17439cabf7.r2.dev/tinyasr/v1'
).replace(/\/+$/, '');
const runtime = '/voice/tinyasr.wasm?v=82df8aaa';
const cacheName = 'devorbit-voice-v1';
const files = {
  en: ['en-ru-uk.tzf.gz', 33400935, '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53'],
  hi: ['hi-mr-ur.tzf.gz', 31845582, 'e3e961db0dfb0fc7508b70015280a1e7aae97d5a458840ca08b7d475e59a94ed'],
  ta: ['ta-te-kn-ml.tzf.gz', 38749394, '650a602c38c3472f0edc7aed79419fa059dc1b8887dc2e49e2333503add04853'],
  vad: ['silero_vad.onnx.gz', 1936861, '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13'],
};
export const languages = {
  en: ['English', 'en'],
  ta: ['தமிழ் · Tamil', 'ta'],
  hi: ['हिन्दी · Hindi', 'hi'],
  te: ['తెలుగు · Telugu', 'ta'],
  kn: ['ಕನ್ನಡ · Kannada', 'ta'],
  ml: ['മലയാളം · Malayalam', 'ta'],
  mr: ['मराठी · Marathi', 'hi'],
  ur: ['اردو · Urdu', 'hi'],
};
const url = (key) => base + '/' + files[key][0];
export const size = (key) => files[key][1];
export const mb = (bytes) => (bytes / 1e6).toFixed(1) + ' MB';
export async function installed() {
  const keys = await (await caches.open(cacheName)).keys();
  return Object.keys(files).filter((k) => keys.some((r) => r.url === url(k)));
}
export async function removePack(key) {
  const cache = await caches.open(cacheName);
  await cache.delete(url(key));
  if (!(await installed()).some((k) => k !== 'vad')) await cache.delete(url('vad'));
}
export async function prepare(language, signal, progress) {
  const cache = await caches.open(cacheName);
  const pack = languages[language][1];
  const keys = ['vad', pack];
  const saved = await installed();
  const total = keys.reduce((n, k) => n + (saved.includes(k) ? 0 : size(k)), 0);
  let count = 0;
  async function file(key) {
    const path = url(key);
    const existing = await cache.match(path);
    let data;
    if (existing) data = await existing.arrayBuffer();
    else {
      const response = await fetch(path, { signal, credentials: 'omit' });
      if (!response.ok) throw Error('Download failed');
      const reader = response.body.getReader();
      const bytes = new Uint8Array(size(key));
      let offset = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes.set(value, offset);
        offset += value.length;
        count += value.length;
        progress(count, total);
      }
      data = bytes.buffer;
    }
    const hash = await crypto.subtle.digest('SHA-256', data);
    if (Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('') !== files[key][2]) {
      await cache.delete(path);
      throw Error('Model verification failed');
    }
    signal.throwIfAborted();
    if (!existing) await cache.put(path, new Response(data));
    return new Blob([data]);
  }
  const vad = await file('vad');
  const model = await file(pack);
  const cached = await cache.match(runtime);
  const response = cached || (await fetch(runtime, { signal }));
  if (!response.ok) throw Error('Runtime unavailable');
  const wasm = await response.arrayBuffer();
  if (!WebAssembly.validate(wasm)) throw Error('Unsupported runtime');
  if (!cached) await cache.put(runtime, new Response(wasm));
  return { language, model, vad, wasm };
}
