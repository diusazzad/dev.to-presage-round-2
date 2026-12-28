/**
 * Lightweight Web Audio API ambient breeze synced to the user's breathing cycle.
 * Generates soft filtered noise (no external audio assets required).
 */
export class BreathAudioEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private lfo: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private running = false;

  start(breathDurationSec = 5): void {
    if (this.running) {
      this.setBreathDuration(breathDurationSec);
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = 0.06;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1 / Math.max(2.2, Math.min(10, breathDurationSec));

    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 210;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start();
    lfo.start();
    void ctx.resume().catch(() => {});

    this.ctx = ctx;
    this.filter = filter;
    this.gain = gain;
    this.lfo = lfo;
    this.lfoGain = lfoGain;
    this.running = true;
  }

  setBreathDuration(breathDurationSec: number): void {
    if (!this.ctx || !this.lfo) return;
    const hz = 1 / Math.max(2.2, Math.min(10, breathDurationSec));
    this.lfo.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.3);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    try {
      this.lfo?.stop();
      this.gain?.disconnect();
      this.filter?.disconnect();
      this.lfoGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // Ignore teardown races.
    }
    this.ctx = null;
    this.gain = null;
    this.filter = null;
    this.lfo = null;
    this.lfoGain = null;
  }
}
