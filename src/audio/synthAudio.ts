/**
 * Procedural Web Audio synthesizer clocked directly by the player's live BPM.
 * Zero external audio assets or copyrighted tracks required.
 */
export class SynthAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private muted = false;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 14000;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.28;
      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
  }

  setSlowMo(active: boolean): void {
    if (!this.filter || !this.ctx) return;
    this.filter.frequency.setTargetAtTime(active ? 900 : 14000, this.ctx.currentTime, 0.12);
  }

  playBeat(beatIndex: number, fever: boolean): void {
    if (!this.ctx || !this.filter || this.muted) return;
    const now = this.ctx.currentTime;
    const isDownbeat = beatIndex % 4 === 0;

    // Warm heartbeat kick
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 132 : 108, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    gain.gain.setValueAtTime(isDownbeat ? 0.85 : 0.58, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.filter);
    osc.start(now);
    osc.stop(now + 0.2);

    // Subtle analog bass pulse
    const notes = fever ? [110, 146.83, 164.81, 196] : [82.41, 82.41, 98, 110];
    const bass = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(notes[beatIndex % notes.length], now);
    bGain.gain.setValueAtTime(0.18, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    bass.connect(bGain);
    bGain.connect(this.filter);
    bass.start(now);
    bass.stop(now + 0.24);
  }

  playHit(perfect: boolean): void {
    if (!this.ctx || !this.filter || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(perfect ? 660 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(perfect ? 990 : 620, now + 0.08);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.filter);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playAbility(kind: 'shield' | 'slowmo' | 'fever'): void {
    if (!this.ctx || !this.filter || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = kind === 'shield' ? [523.25, 783.99] : kind === 'slowmo' ? [392, 293.66] : [523.25, 659.25, 783.99];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.2, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.24);
      osc.connect(gain);
      gain.connect(this.filter!);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.26);
    });
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.master = null;
      this.filter = null;
    }
  }
}
