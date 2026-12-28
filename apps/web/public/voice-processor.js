// Downsample microphone audio into 64 ms frames of mono 16 kHz PCM.
// A short hold after speech keeps the ends of words intact.
class CampusMic extends AudioWorkletProcessor {
  samples = new Int16Array(1024);
  pos = 0;
  sum = 0;
  count = 0;
  ticks = 0;
  peak = 0;
  hold = 0;
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.sum += channel[i];
      this.count++;
      this.ticks += 16000;
      if (this.ticks < sampleRate) continue;
      this.ticks -= sampleRate;
      const amplitude = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = this.count = 0;
      this.peak = Math.max(this.peak, Math.abs(amplitude));
      this.samples[this.pos++] = amplitude * 32767;
      if (this.pos === 1024) {
        if (this.peak > 0.006) this.hold = 6;
        if (this.hold > 0) {
          this.port.postMessage(this.samples.buffer, [this.samples.buffer]);
          this.samples = new Int16Array(1024);
          this.hold--;
        }
        this.peak = this.pos = 0;
      }
    }
    return true;
  }
}
registerProcessor("campus-microphone", CampusMic);
