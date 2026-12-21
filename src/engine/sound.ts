/**
 * Procedural Web Audio synthesizer. No audio files are loaded.
 * Mute preference persists in localStorage.
 */

const MUTE_KEY = 'please-stay:muted';

type Listener = (muted: boolean) => void;

class SoundEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private listeners = new Set<Listener>();
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    try {
      this.muted = window.localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.context.currentTime, 0.01);
    }
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
    this.listeners.forEach((listener) => listener(muted));
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.play('click');
    }
    return this.muted;
  }

  /** Must be called from a user gesture so browsers allow audio playback. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!this.context) {
      try {
        this.context = new Ctor();
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.context.destination);
      } catch {
        this.context = null;
      }
    }
    if (this.context && this.context.state === 'suspended') {
      void this.context.resume().catch(() => undefined);
    }
  }

  private tone(
    frequency: number,
    start: number,
    duration: number,
    options: { type?: OscillatorType; volume?: number; slideTo?: number; attack?: number } = {},
  ): void {
    const ctx = this.context;
    const master = this.master;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const { type = 'sine', volume = 0.2, slideTo, attack = 0.005 } = options;
    osc.type = type;
    const t0 = ctx.currentTime + start;
    osc.frequency.setValueAtTime(frequency, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noise(start: number, duration: number, options: { volume?: number; filterFrom?: number; filterTo?: number; type?: BiquadFilterType } = {}): void {
    const ctx = this.context;
    const master = this.master;
    if (!ctx || !master) return;
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 1.5);
      this.noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = options.type ?? 'bandpass';
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + start;
    const { volume = 0.25, filterFrom = 1200, filterTo = filterFrom } = options;
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(filterTo, t0 + duration);
    filter.Q.value = 0.8;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + duration + 0.02);
  }

  play(name: SoundName): void {
    if (this.muted) return;
    this.unlock();
    if (!this.context) return;
    switch (name) {
      case 'click':
        this.tone(880, 0, 0.05, { type: 'triangle', volume: 0.12 });
        break;
      case 'jingle':
        // Bright corporate "upgrade success" arpeggio.
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(freq, i * 0.08, 0.28, { type: 'triangle', volume: 0.16 });
          this.tone(freq * 2, i * 0.08, 0.16, { type: 'sine', volume: 0.04 });
        });
        this.tone(1318.5, 0.34, 0.6, { type: 'triangle', volume: 0.14 });
        break;
      case 'buzzer':
        this.tone(140, 0, 0.32, { type: 'sawtooth', volume: 0.12, slideTo: 110 });
        this.tone(146, 0, 0.32, { type: 'square', volume: 0.06, slideTo: 116 });
        break;
      case 'pop':
        this.tone(420, 0, 0.12, { type: 'sine', volume: 0.18, slideTo: 900 });
        break;
      case 'dismiss':
        this.tone(700, 0, 0.1, { type: 'sine', volume: 0.12, slideTo: 300 });
        break;
      case 'tick':
        this.tone(1200, 0, 0.03, { type: 'square', volume: 0.04 });
        break;
      case 'stage':
        this.tone(587.33, 0, 0.14, { type: 'triangle', volume: 0.14 });
        this.tone(880, 0.1, 0.24, { type: 'triangle', volume: 0.14 });
        break;
      case 'thud':
        this.tone(120, 0, 0.35, { type: 'sine', volume: 0.6, slideTo: 38, attack: 0.003 });
        this.noise(0, 0.12, { volume: 0.3, filterFrom: 900, filterTo: 200, type: 'lowpass' });
        break;
      case 'rip':
        this.noise(0, 0.7, { volume: 0.32, filterFrom: 2600, filterTo: 700, type: 'bandpass' });
        for (let i = 0; i < 14; i += 1) {
          this.noise(i * 0.045, 0.03, { volume: 0.12, filterFrom: 3200 + (i % 3) * 400, type: 'highpass' });
        }
        break;
      case 'printer':
        for (let i = 0; i < 12; i += 1) {
          this.tone(i % 2 ? 1800 : 1500, i * 0.06, 0.035, { type: 'square', volume: 0.035 });
        }
        this.noise(0.78, 0.4, { volume: 0.28, filterFrom: 3000, filterTo: 900 });
        break;
      case 'victory':
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(freq, i * 0.09, 0.3, { type: 'triangle', volume: 0.15 });
        });
        break;
      case 'shred':
        this.noise(0, 0.5, { volume: 0.25, filterFrom: 1800, filterTo: 400 });
        for (let i = 0; i < 10; i += 1) {
          this.tone(220 + i * 15, i * 0.04, 0.04, { type: 'sawtooth', volume: 0.04 });
        }
        break;
      case 'toggle':
        this.tone(520, 0, 0.06, { type: 'square', volume: 0.05, slideTo: 660 });
        break;
      case 'snip':
        this.noise(0, 0.05, { volume: 0.18, filterFrom: 4000, type: 'highpass' });
        break;
    }
  }
}

export type SoundName =
  | 'click'
  | 'jingle'
  | 'buzzer'
  | 'pop'
  | 'dismiss'
  | 'tick'
  | 'stage'
  | 'thud'
  | 'rip'
  | 'printer'
  | 'victory'
  | 'shred'
  | 'toggle'
  | 'snip';

export const sound = new SoundEngine();
