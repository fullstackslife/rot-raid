/**
 * Tiny WebAudio synth. No audio files, no network requests, no external SDK.
 * The context is created only after a user gesture so mobile autoplay rules pass.
 */
export class Sound {
  muted: boolean;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly volume = 0.24;

  constructor(muted = false) {
    this.muted = muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtor: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) {
        return;
      }
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  ui(): void {
    this.blip(560, 0, 0.07, 'triangle', 0.2, 720);
  }

  start(): void {
    this.blip(392, 0, 0.09, 'triangle', 0.2);
    this.blip(523, 0.07, 0.09, 'triangle', 0.2);
    this.blip(659, 0.14, 0.14, 'triangle', 0.22);
  }

  loot(): void {
    this.blip(659, 0, 0.09, 'triangle', 0.25);
    this.blip(880, 0.07, 0.09, 'triangle', 0.25);
    this.blip(1175, 0.14, 0.2, 'triangle', 0.25);
    this.blip(1568, 0.24, 0.16, 'sine', 0.16);
    this.noise(0.05, 0.3, 0.06, 'highpass', 2400, 0.7);
  }

  hurt(): void {
    this.blip(190, 0, 0.26, 'sawtooth', 0.26, 68);
    this.blip(95, 0.02, 0.3, 'square', 0.12, 45);
    this.noise(0.12, 0.28, 0.14, 'lowpass', 700);
  }

  whirlvine(): void {
    this.noise(0.4, 0.42, 0.14, 'bandpass', 820, 1.4);
    this.blip(220, 0, 0.36, 'triangle', 0.08, 330);
  }

  geyserWarn(): void {
    this.blip(300, 0, 0.08, 'square', 0.12);
    this.blip(340, 0.11, 0.08, 'square', 0.12);
  }

  geyserBurst(): void {
    this.noise(0.32, 0.5, 0.24, 'lowpass', 1100);
    this.blip(125, 0, 0.3, 'sine', 0.26, 48);
  }

  gateWarn(): void {
    this.blip(160, 0, 0.07, 'sawtooth', 0.12);
    this.blip(140, 0.11, 0.07, 'sawtooth', 0.12);
  }

  gateClose(): void {
    this.noise(0.1, 0.36, 0.22, 'lowpass', 520);
    this.blip(90, 0, 0.14, 'square', 0.18, 52);
  }

  tick(): void {
    this.blip(920, 0, 0.045, 'square', 0.07);
  }

  win(): void {
    this.blip(523, 0, 0.11, 'triangle', 0.24);
    this.blip(659, 0.1, 0.11, 'triangle', 0.24);
    this.blip(784, 0.2, 0.11, 'triangle', 0.24);
    this.blip(1047, 0.3, 0.3, 'triangle', 0.26);
    this.blip(784, 0.3, 0.3, 'sine', 0.12);
    this.blip(1047, 0.46, 0.3, 'sine', 0.12);
  }

  lose(): void {
    this.blip(330, 0, 0.16, 'triangle', 0.22);
    this.blip(262, 0.13, 0.16, 'triangle', 0.22);
    this.blip(196, 0.26, 0.2, 'triangle', 0.22);
    this.blip(131, 0.4, 0.36, 'sine', 0.24);
  }

  private blip(
    frequency: number,
    delay: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFrequency?: number,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted) {
      return;
    }
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, frequency), start);
    if (endFrequency !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  private noise(
    delay: number,
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    filterFrequency: number,
    q = 1,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted) {
      return;
    }
    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frameCount, 1.4);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFrequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    gain.gain.setValueAtTime(Math.max(0.0002, volume), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(start + duration + 0.03);
  }
}
