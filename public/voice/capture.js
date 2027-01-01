// The browser resamples the microphone to the AudioContext's 16 kHz rate.
class VoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunk = new Float32Array(1600);
    this.offset = 0;
    this.port.onmessage = ({ data }) => {
      this.paused = data === 'pause';
      if (data === 'finish') {
        this.port.postMessage(this.chunk.slice(0, this.offset));
        this.port.postMessage(null);
        this.finished = true;
      }
    };
  }
  process(inputs) {
    if (this.finished) return false;
    if (!this.paused)
      for (const sample of inputs[0]?.[0] || []) {
        this.chunk[this.offset++] = sample;
        if (this.offset === this.chunk.length) {
          this.port.postMessage(this.chunk);
          this.offset = 0;
        }
      }
    return true;
  }
}
registerProcessor('devorbit-voice', VoiceCapture);
