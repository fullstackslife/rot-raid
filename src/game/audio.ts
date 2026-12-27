/**
 * Sample player for the vendored sound-kit MP3s in public/sounds.
 * Sounds are fetched and decoded ahead of time so the first play does not stutter.
 * The audio context is created only after a user gesture so mobile autoplay rules pass.
 * A missing, blocked or undecodable file only silences that sound; the game keeps running.
 */

export type SoundName =
  | 'grab'
  | 'steal'
  | 'trap'
  | 'hurt'
  | 'escape'
  | 'win'
  | 'lose'
  | 'click'
  | 'confirm';

/** Only these nine files are used. They are copied from fullstackslife/sound-kit. */
export const SOUND_FILES: Record<SoundName, string> = {
  grab: 'sounds/raid/grab.mp3',
  steal: 'sounds/raid/steal.mp3',
  trap: 'sounds/raid/trap.mp3',
  hurt: 'sounds/raid/hurt.mp3',
  escape: 'sounds/raid/escape.mp3',
  win: 'sounds/raid/win.mp3',
  lose: 'sounds/raid/lose.mp3',
  click: 'sounds/ui/click.mp3',
  confirm: 'sounds/ui/confirm.mp3',
};

/** Per-sound mix level. Shared master gain sits below 1 so layers never clip. */
const GAINS: Record<SoundName, number> = {
  grab: 0.5,
  steal: 0.75,
  trap: 0.7,
  hurt: 0.8,
  escape: 0.75,
  win: 0.85,
  lose: 0.85,
  click: 0.4,
  confirm: 0.55,
};

const MASTER_VOLUME = 0.9;

function decodeAudio(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    try {
      const maybe = ctx.decodeAudioData(data, resolve, reject);
      if (maybe && typeof maybe.then === 'function') {
        maybe.then(resolve, reject);
      }
    } catch (error) {
      reject(error);
    }
  });
}

export class Sound {
  muted: boolean;
  /** Temporary mute while a portal ad is open. Separate from the saved mute setting. */
  private adMuted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly raw = new Map<SoundName, ArrayBuffer>();
  private readonly active = new Set<AudioBufferSourceNode>();
  private preloadStarted = false;
  private decoder: OfflineAudioContext | null = null;
  private decoderTried = false;

  constructor(muted = false) {
    this.muted = muted;
  }

  /** Start fetching and decoding every sound during page load. Safe to call more than once. */
  preload(): void {
    if (this.preloadStarted || typeof window === 'undefined' || typeof fetch !== 'function') {
      return;
    }
    this.preloadStarted = true;
    void this.loadSounds();
  }

  unlock(): void {
    if (typeof window === 'undefined') {
      return;
    }
    if (!this.ctx) {
      try {
        const AudioCtor: typeof AudioContext | undefined =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) {
          return;
        }
        this.ctx = new AudioCtor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.isSilent() ? 0 : MASTER_VOLUME;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.master = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      // Blocked autoplay rejects here; the game stays silent and keeps running.
      this.ctx.resume().catch(() => undefined);
    }
    this.decodePending();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  /** Mute game audio while an ad runs, then restore the player's own mute setting. */
  setAdMuted(adMuted: boolean): void {
    this.adMuted = adMuted;
    this.applyGain();
  }

  private isSilent(): boolean {
    return this.muted || this.adMuted;
  }

  private applyGain(): void {
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.isSilent() ? 0 : MASTER_VOLUME, this.ctx.currentTime, 0.015);
    }
  }

  ui(): void {
    this.play('click');
  }

  start(): void {
    this.stopAll();
    this.play('confirm');
  }

  loot(): void {
    this.play('grab');
    this.play('steal', 0.04);
  }

  hurt(): void {
    this.play('hurt');
  }

  whirlvine(): void {
    this.play('grab', 0, 0.8);
  }

  geyserWarn(): void {
    this.play('click', 0, 0.7);
  }

  geyserBurst(): void {
    this.play('trap');
  }

  gateWarn(): void {
    this.play('click', 0, 0.7);
  }

  gateClose(): void {
    this.play('trap');
  }

  tick(): void {
    this.play('click', 0, 0.55);
  }

  /** Clean escape: a quick swoosh, then the win jingle. */
  escape(): void {
    this.stopAll();
    this.play('escape');
    this.play('win', 0.3);
  }

  lose(): void {
    this.stopAll();
    this.play('lose');
  }

  private urlFor(name: SoundName): string {
    const path = SOUND_FILES[name];
    try {
      return new URL(path, document.baseURI).href;
    } catch {
      return path;
    }
  }

  private getOfflineDecoder(): OfflineAudioContext | null {
    if (this.decoderTried) {
      return this.decoder;
    }
    this.decoderTried = true;
    try {
      const OfflineCtor: typeof OfflineAudioContext | undefined =
        window.OfflineAudioContext ??
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext;
      this.decoder = OfflineCtor ? new OfflineCtor(1, 1, 44100) : null;
    } catch {
      this.decoder = null;
    }
    return this.decoder;
  }

  private async loadSounds(): Promise<void> {
    const names = Object.keys(SOUND_FILES) as SoundName[];
    const decoder = this.getOfflineDecoder();
    await Promise.all(
      names.map(async (name) => {
        try {
          const response = await fetch(this.urlFor(name));
          if (!response.ok) {
            return;
          }
          const data = await response.arrayBuffer();
          if (data.byteLength === 0) {
            return;
          }
          if (decoder) {
            const buffer = await decodeAudio(decoder, data);
            if (buffer.duration > 0) {
              this.buffers.set(name, buffer);
            }
          } else if (this.ctx) {
            const buffer = await decodeAudio(this.ctx, data);
            if (buffer.duration > 0) {
              this.buffers.set(name, buffer);
            }
          } else {
            this.raw.set(name, data);
          }
        } catch {
          // Missing or unreadable file: this sound stays silent.
        }
      }),
    );
  }

  private decodePending(): void {
    const ctx = this.ctx;
    if (!ctx || this.raw.size === 0) {
      return;
    }
    const entries = [...this.raw.entries()];
    this.raw.clear();
    for (const [name, data] of entries) {
      decodeAudio(ctx, data)
        .then((buffer) => {
          if (buffer.duration > 0) {
            this.buffers.set(name, buffer);
          }
        })
        .catch(() => undefined);
    }
  }

  private play(name: SoundName, delay = 0, gainScale = 1): void {
    if (this.isSilent()) {
      return;
    }
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) {
      return;
    }
    const buffer = this.buffers.get(name);
    if (!buffer) {
      return;
    }
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = GAINS[name] * gainScale;
      source.connect(gain);
      gain.connect(master);
      this.active.add(source);
      source.onended = () => {
        this.active.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start(ctx.currentTime + Math.max(0, delay));
    } catch {
      // Strict autoplay rules can reject playback; the game keeps running.
    }
  }

  private stopAll(): void {
    for (const source of this.active) {
      try {
        source.stop();
      } catch {
        // Source already ended or was never started.
      }
    }
    this.active.clear();
  }
}
