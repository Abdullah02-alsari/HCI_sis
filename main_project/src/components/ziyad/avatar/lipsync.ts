/**
 * Lip-sync from the voice audio itself (ported from the Kaguya companion).
 *
 * Loudness opens the mouth and the balance of low / mid / high frequency energy picks the
 * vowel shape, so it works for every language Ziyad speaks without phoneme data. The
 * browser's own speech synthesis gives no audio stream; for it, plausible syllables are
 * animated from word-boundary events instead.
 */

export type Visemes = { aa: number; ih: number; ou: number; ee: number; oh: number };
export const VISEME_KEYS: (keyof Visemes)[] = ['aa', 'ih', 'ou', 'ee', 'oh'];
export const closedMouth = (): Visemes => ({ aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 });

/** Average magnitude (0–1) of frequency bins between two frequencies. */
export function bandEnergy(data: ArrayLike<number>, sampleRate: number, fromHz: number, toHz: number): number {
  const binHz = sampleRate / 2 / data.length;
  const a = Math.max(0, Math.floor(fromHz / binHz));
  const b = Math.min(data.length - 1, Math.ceil(toHz / binHz));
  if (b < a) return 0;
  let s = 0;
  for (let i = a; i <= b; i++) s += data[i];
  return s / (b - a + 1) / 255;
}

/** Pure mapping from one frame of byte frequency data to viseme weights. */
export function visemesFromSpectrum(data: ArrayLike<number>, sampleRate: number): Visemes {
  const low = bandEnergy(data, sampleRate, 150, 700);
  const mid = bandEnergy(data, sampleRate, 700, 1800);
  const high = bandEnergy(data, sampleRate, 1800, 4200);
  const volume = low * 0.5 + mid * 0.35 + high * 0.15;
  const open = Math.min(1, Math.max(0, (volume - 0.04) / 0.32));
  const out = closedMouth();
  if (open <= 0) return out;
  const total = low + mid + high + 1e-6;
  const l = low / total, m = mid / total, h = high / total;
  out.aa = open * Math.max(0, l * 1.1 + m * 0.4 - h * 0.5);
  out.oh = open * Math.max(0, m * 0.9 - h * 0.3) * 0.8;
  out.ou = open * Math.max(0, l - m * 0.6 - h * 0.6) * 0.7;
  out.ih = open * Math.max(0, h * 1.1 - l * 0.3) * 0.8;
  out.ee = open * Math.max(0, h * 0.8 + m * 0.2 - l * 0.4) * 0.7;
  const peak = Math.max(...VISEME_KEYS.map(k => out[k]));
  if (peak > 0) {
    const s = open / peak;
    for (const k of VISEME_KEYS) out[k] = Math.min(1, out[k] * s);
  }
  return out;
}

/** Vowel shape from the spectrum, scaled to a given mouth opening (0–1). */
export function shapeVisemes(data: ArrayLike<number>, sampleRate: number, open: number): Visemes {
  if (open <= 0.01) return closedMouth();
  const shape = visemesFromSpectrum(data, sampleRate);
  const peak = Math.max(...VISEME_KEYS.map(k => shape[k]));
  const out = closedMouth();
  if (peak <= 0) { out.aa = open; return out; }
  for (const k of VISEME_KEYS) out[k] = (shape[k] / peak) * open;
  return out;
}

let sharedCtx: AudioContext | null = null;
export function getAudioContext(): AudioContext {
  if (!sharedCtx) sharedCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (sharedCtx.state === 'suspended') void sharedCtx.resume();
  return sharedCtx;
}

/** Drives visemes from an audio element, a media stream, or synthetic syllables. */
export class LipSync {
  private analyser: AnalyserNode | null = null;
  private data: Uint8Array<ArrayBuffer> | null = null;
  private source: AudioNode | null = null;
  private synthetic = false;
  private syllableT = 0;
  private syllableShape: keyof Visemes = 'aa';
  private syllableLen = 0.16;
  private current = closedMouth();
  private wave: Float32Array<ArrayBuffer> | null = null;
  private peak = 0.05;
  private floor = 0.004;
  private rng: () => number;
  /** Loudness 0–1 of the last frame, for the glow ring. */
  level = 0;

  constructor(rng: () => number = Math.random) { this.rng = rng; }

  /** Analyse an <audio> element. The element is also routed to the speakers. */
  attachElement(el: HTMLMediaElement) {
    this.detach();
    const ctx = getAudioContext();
    const src = ctx.createMediaElementSource(el);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.5;
    src.connect(analyser);
    analyser.connect(ctx.destination);
    this.source = src; this.analyser = analyser;
    this.data = new Uint8Array(analyser.frequencyBinCount);
    this.wave = new Float32Array(analyser.fftSize);
    this.peak = 0.05; this.floor = 0.004;
  }

  /** Animate without audio (browser speech synthesis). Call `pulse()` on word boundaries. */
  startSynthetic() { this.detach(); this.synthetic = true; this.pulse(); }
  pulse() {
    const shapes: (keyof Visemes)[] = ['aa', 'aa', 'oh', 'ee', 'ih', 'ou'];
    this.syllableShape = shapes[Math.floor(this.rng() * shapes.length)];
    this.syllableT = 0;
    this.syllableLen = 0.12 + this.rng() * 0.12;
  }

  detach() {
    try { this.source?.disconnect(); } catch { /* ignore */ }
    try { this.analyser?.disconnect(); } catch { /* ignore */ }
    this.source = null; this.analyser = null; this.data = null; this.synthetic = false;
  }

  get active() { return !!this.analyser || this.synthetic; }

  /** Advance and return smoothed viseme weights. */
  update(dt: number): Visemes {
    let target = closedMouth();
    if (this.analyser && this.data) {
      this.analyser.getByteFrequencyData(this.data);
      let rms = 0;
      if (this.wave) {
        this.analyser.getFloatTimeDomainData(this.wave);
        for (let i = 0; i < this.wave.length; i++) rms += this.wave[i] * this.wave[i];
        rms = Math.sqrt(rms / this.wave.length);
      }
      this.peak = Math.max(rms, this.peak * Math.exp(-dt / 3), 0.02);
      this.floor = rms < this.floor ? rms : this.floor + (rms - this.floor) * Math.min(1, dt * 0.5);
      const level = (rms - this.floor * 1.5) / Math.max(1e-4, this.peak - this.floor * 1.5);
      // Speech sits near its own peak most of the time, so gate hard and cap the opening:
      // lips should close between syllables and never gape.
      const open = Math.pow(Math.min(1, Math.max(0, (level - 0.32) / 0.6)), 1.7) * 0.5;
      this.level = Math.min(1, Math.max(0, level));
      target = shapeVisemes(this.data, this.analyser.context.sampleRate, open);
    } else if (this.synthetic) {
      this.syllableT += dt;
      if (this.syllableT > this.syllableLen + 0.05) this.pulse();
      const p = Math.min(1, this.syllableT / this.syllableLen);
      target[this.syllableShape] = Math.sin(p * Math.PI) * (0.3 + this.rng() * 0.15);
      this.level = target[this.syllableShape];
    } else {
      this.level = 0;
    }
    for (const k of VISEME_KEYS) {
      const rate = target[k] > this.current[k] ? 24 : 34;
      this.current[k] += (target[k] - this.current[k]) * (1 - Math.exp(-rate * dt));
    }
    return { ...this.current };
  }
}
