import { prepare } from './models.js';

// Each run owns its worker and audio graph. Aborting during a permission
// prompt must also release a stream that arrives after the component left.
export function recorder(language, update) {
  const controller = new AbortController();
  const { signal } = controller;
  let worker, context, stream, node, timeout;
  let samples = 0,
    text = '',
    finishing = false;
  const release = () => {
    stream?.getTracks().forEach((t) => t.stop());
    node?.disconnect();
    if (context && context.state !== 'closed') context.close().catch(() => {});
  };
  function dispose() {
    controller.abort();
    clearTimeout(timeout);
    release();
    worker?.terminate();
  }
  function finish(error = '') {
    if (signal.aborted) return;
    dispose();
    update({
      phase: 'done',
      text,
      error: error || (text ? '' : 'No speech detected. Check your microphone and try again.'),
      seconds: samples / 16000,
    });
  }
  async function load() {
    try {
      update({ phase: 'loading' });
      const assets = await prepare(language, signal, (loaded, total) =>
        update({ phase: 'loading', loaded, total }),
      );
      signal.throwIfAborted();
      update({ phase: 'preparing' });
      worker = new Worker(new URL('./recognition.worker.js', import.meta.url), { type: 'module' });
      const fail = () => finish('Speech recognition stopped. Try again or continue typing.');
      worker.onerror = fail;
      worker.onmessage = ({ data }) => {
        if (signal.aborted) return;
        if (data.error) return fail();
        if (data.ready) {
          clearTimeout(timeout);
          return update({ phase: 'ready' });
        }
        text = data.text.trim();
        if (data.finished) finish();
        else update({ text });
      };
      timeout = setTimeout(fail, 45000);
      worker.postMessage(assets, [assets.wasm]);
    } catch (err) {
      finish(
        err.name === 'QuotaExceededError'
          ? 'Free up storage or remove a downloaded language.'
          : 'Could not prepare voice input. Check your connection and try again.',
      );
    }
  }
  async function start() {
    try {
      update({ phase: 'permission' });
      context = new AudioContext({ sampleRate: 16000 });
      await context.resume();
      await context.audioWorklet.addModule('/voice/capture.js');
      signal.throwIfAborted();
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (signal.aborted) return release();
      stream.getAudioTracks()[0].onended = () =>
        finish('Microphone disconnected. Review any recognised text.');
      node = new AudioWorkletNode(context, 'devorbit-voice');
      node.port.onmessage = ({ data }) => {
        if (signal.aborted) return;
        if (!data) {
          release();
          worker.postMessage({ finish: true });
          return;
        }
        if (!data.length) return;
        samples += data.length;
        const level = Math.min(1, Math.sqrt(data.reduce((n, s) => n + s * s, 0) / data.length) * 8);
        update({ seconds: samples / 16000, level });
        worker.postMessage(data, [data.buffer]);
      };
      context.createMediaStreamSource(stream).connect(node).connect(context.destination);
      update({ phase: 'listening' });
    } catch (err) {
      finish(
        err.name === 'NotAllowedError'
          ? 'Microphone access is blocked. Allow access in your browser or continue typing.'
          : 'Microphone unavailable. Check your device or continue typing.',
      );
    }
  }
  return {
    load,
    start,
    dispose,
    pause(paused) {
      stream.getTracks().forEach((track) => (track.enabled = !paused));
      node.port.postMessage(paused ? 'pause' : 'resume');
      update({ phase: paused ? 'paused' : 'listening' });
    },
    stop() {
      if (finishing) return;
      finishing = true;
      stream.getTracks().forEach((track) => (track.enabled = false));
      update({ phase: 'processing' });
      node.port.postMessage('finish');
      timeout = setTimeout(() => finish('Processing timed out. Review the partial transcript.'), 30000);
    },
  };
}
