// Single-threaded TinyASR C ABI. One worker owns one recording and its WASM heap.
let x, session;
const decoder = new TextDecoder();
function read(pointer) {
  const bytes = new Uint8Array(x.memory.buffer);
  return decoder.decode(bytes.subarray(pointer, bytes.indexOf(0, pointer)));
}
function put(bytes) {
  const pointer = x.tinyasr_alloc(bytes.length);
  new Uint8Array(x.memory.buffer, pointer, bytes.length).set(bytes);
  return [pointer, bytes.length];
}
async function unpack(file) {
  const stream = file.stream().pipeThrough(new DecompressionStream('gzip'));
  return put(new Uint8Array(await new Response(stream).arrayBuffer()));
}
async function init({ wasm, model, vad, language }) {
  const result = await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } });
  x = result.instance.exports;
  const error = x.tinyasr_alloc(512);
  const weights = await unpack(model);
  const detection = await unpack(vad);
  const handle = x.tinyasr_load(...weights, ...detection, error, 512);
  x.tinyasr_dealloc(...weights);
  x.tinyasr_dealloc(...detection);
  if (!handle) throw Error(read(error));
  const code = put(new TextEncoder().encode(language + '\0'));
  session = x.tinyasr_session_new(handle, code[0], x.tinyasr_clock(), 1, 0, error, 512);
  if (!session) throw Error(read(error));
  postMessage({ ready: true });
}

let committed = [],
  partial = [];
function render(pointer, finished = false) {
  const events = JSON.parse(read(pointer));
  if (!events.length && !finished) return;
  for (const event of events) {
    if (event.type === 'partial') partial = [...event.open, ...event.tail];
    if (event.type === 'replace' || event.type === 'commit') {
      committed = event.type === 'replace' ? event.words : committed.concat(event.words);
      partial = [];
    }
  }
  const text = committed
    .concat(partial)
    .map((w, i) => (i && !w.join && !w.text.startsWith('\n') ? ' ' : '') + w.text)
    .join('');
  postMessage({ text, finished });
}

self.onmessage = async ({ data }) => {
  try {
    if (data.wasm) await init(data);
    else if (data.finish) render(x.tinyasr_session_finish(session), true);
    else {
      const pcm = put(new Uint8Array(data.buffer));
      render(x.tinyasr_session_push(session, pcm[0], data.length));
      x.tinyasr_dealloc(...pcm);
    }
  } catch (error) {
    console.error('TinyASR', error);
    postMessage({ error: true });
  }
};
