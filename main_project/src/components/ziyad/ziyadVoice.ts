/**
 * Ziyad's ears and voice.
 *
 * Speaking: the server's /api/tts (Fish Audio, else Azure Speech or Edge neural voices) is played through
 * an <audio> element whose sound also drives the avatar's mouth. If the server has no voice,
 * the browser's own speech synthesis is used with syllable-timed mouth movement.
 *
 * Listening: the microphone is recorded and sent to /api/stt (Groq Whisper, which detects the
 * language). Recording stops by itself after a pause in speech. Without a server key the
 * browser's speech recognition is used for the chosen language.
 */
import { LipSync, getAudioContext } from './avatar/lipsync';
import { speakableText, speechChunks } from '../../services/ziyadSpeechText';
import { getZiyadLanguage, type ZiyadLang } from '../../services/ziyadLanguages';

export type ListenResult =
  | { ok: true; text: string; language: ZiyadLang | null }
  | { ok: false; reason: 'denied' | 'no-speech' | 'unsupported' | 'error' | 'cancelled'; detail?: string };

export class ZiyadVoice {
  readonly lipSync = new LipSync();
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private endPlayback: (() => void) | null = null;
  private speakToken = 0;
  private cache = new Map<string, Blob>();
  /** Set when the last speak() produced no sound, with the reason. */
  voiceProblem: string | null = null;
  /** Which voice the server uses: 'fish' | 'azure' | 'edge' | 'browser'; null when unknown. */
  serverVoice: string | null = null;
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micData: Float32Array<ArrayBuffer> | null = null;
  private recognition: any = null;
  private stopRequested = false;
  private cancelRequested = false;
  /** Whisper on the server (true), the browser's recognizer (false), or unknown yet (null). */
  serverStt: boolean | null = null;
  /** Language for the browser's recognizer when no language was chosen (it cannot detect one). */
  fallbackLang: ZiyadLang = 'en';

  get speaking() { return this.lipSync.active; }

  /** Loudness 0–1 of the microphone while listening, for the glow ring. */
  micLevel(): number {
    if (!this.micAnalyser || !this.micData) return 0;
    this.micAnalyser.getFloatTimeDomainData(this.micData);
    let sum = 0;
    for (let i = 0; i < this.micData.length; i++) sum += this.micData[i] * this.micData[i];
    return Math.min(1, Math.sqrt(sum / this.micData.length) * 8);
  }

  /**
   * Speaks all of `text` in `lang`. The text is cleaned (no punctuation noise) and fetched in
   * chunks ahead of playback, so the first sentence starts almost at once.
   * Resolves when finished or interrupted. `voiceProblem` says why nothing was heard, if so.
   */
  async speak(text: string, lang: ZiyadLang): Promise<void> {
    this.stopSpeaking();
    const token = ++this.speakToken;
    this.voiceProblem = null;
    const spoken = speakableText(text, 6000);
    const chunks = speechChunks(spoken);
    if (!chunks.length) return;
    await this.checkServer();
    if (this.serverVoice === 'browser') { await this.speakWithBrowser(spoken, lang, token); return; }

    // The whole answer is read. Chunks are fetched ahead of playback (three at a time) so there is
    // no pause between them, and the first one is a single short sentence so speech starts fast.
    const pending: Array<Promise<Blob> | undefined> = new Array(chunks.length);
    const ahead = (from: number) => {
      for (let j = from; j < Math.min(chunks.length, from + 3); j++) {
        if (!pending[j]) { pending[j] = this.fetchChunk(chunks[j], lang); pending[j]!.catch(() => undefined); }
      }
    };
    ahead(0);
    for (let i = 0; i < chunks.length; i++) {
      ahead(i);
      let blob: Blob;
      try { blob = await pending[i]!; }
      catch (e) {
        if (token !== this.speakToken) return;
        this.voiceProblem = e instanceof Error ? e.message : String(e);
        // Only when the server could not be reached at all (e.g. a static test build) use the browser.
        if (this.serverVoice === null && i === 0) await this.speakWithBrowser(spoken, lang, token);
        return;
      }
      if (token !== this.speakToken) return;
      await this.playBlob(blob, token);
      if (token !== this.speakToken) return;
    }
  }

  private async fetchChunk(text: string, lang: ZiyadLang): Promise<Blob> {
    const key = `${lang}|${text}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang }),
      signal: AbortSignal.timeout(14_000),
    });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('audio')) {
      let detail = `voice ${res.status}`;
      try { const data = await res.json(); if (data?.detail) detail = String(data.detail).slice(0, 160); } catch { /* not JSON */ }
      throw new Error(detail);
    }
    const blob = await res.blob();
    this.cache.set(key, blob);
    if (this.cache.size > 30) this.cache.delete(this.cache.keys().next().value as string);
    return blob;
  }

  private playBlob(blob: Blob, _token: number): Promise<void> {
    return new Promise(resolve => {
      const url = URL.createObjectURL(blob);
      this.objectUrl = url;
      const audio = new Audio();
      audio.src = url;
      this.audio = audio;
      this.endPlayback = resolve;
      try { this.lipSync.attachElement(audio); } catch { /* audio still plays, mouth stays closed */ }
      const done = () => { if (this.audio === audio) this.finishAudio(); else resolve(); };
      audio.onended = done;
      audio.onerror = done;
      void getAudioContext();
      audio.play().catch(done);
    });
  }

  private speakWithBrowser(text: string, lang: ZiyadLang, token: number): Promise<void> {
    return new Promise(resolve => {
      const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
      if (!synth) { resolve(); return; }
      const info = getZiyadLanguage(lang);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = info.locale;
      const voices = synth.getVoices();
      const prefix = info.locale.slice(0, 2);
      u.voice = voices.find(v => v.lang === info.locale) ?? voices.find(v => v.lang.startsWith(prefix)) ?? null;
      u.rate = 1;
      u.onstart = () => { if (token === this.speakToken) this.lipSync.startSynthetic(); };
      u.onboundary = () => { if (token === this.speakToken) this.lipSync.pulse(); };
      // Some browsers never fire onend (no voice for the language, background tab): give up after
      // roughly the time the text takes to say.
      const guard = window.setTimeout(() => end(), 2500 + text.length * 90);
      const end = () => { window.clearTimeout(guard); if (token === this.speakToken) this.lipSync.detach(); resolve(); };
      u.onend = end;
      u.onerror = end;
      this.endPlayback = () => resolve();
      synth.cancel();
      synth.speak(u);
    });
  }

  private finishAudio() {
    this.lipSync.detach();
    const end = this.endPlayback;
    this.endPlayback = null;
    if (this.audio) {
      this.audio.onended = null; this.audio.onerror = null;
      try { this.audio.pause(); } catch { /* ignore */ }
    }
    this.audio = null;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    end?.();
  }

  stopSpeaking() {
    this.speakToken++;
    this.finishAudio();
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  }

  /** Ask the server whether Whisper is configured (cached). */
  async checkServer(): Promise<void> {
    if (this.serverStt !== null) return;
    try {
      const res = await fetch('/api/agent/status', { signal: AbortSignal.timeout(5000) });
      const data = await res.json();
      this.serverVoice = typeof data?.voice === 'string' ? data.voice : null;
      this.serverStt = data?.speechToText === 'groq-whisper';
    } catch {
      this.serverStt = false;
    }
  }

  /** Stops listening early and transcribes what was said so far. */
  finishListening() {
    this.stopRequested = true;
    if (this.recorder?.state === 'recording') this.recorder.stop();
    try { this.recognition?.stop(); } catch { /* ignore */ }
  }

  /** Stops listening and discards the recording. */
  cancelListening() {
    this.cancelRequested = true;
    this.finishListening();
    try { this.recognition?.abort(); } catch { /* ignore */ }
  }

  /** Listens for one utterance. `lang` is a hint (null = let Whisper detect it). */
  async listen(lang: ZiyadLang | null, onPartial?: (text: string) => void): Promise<ListenResult> {
    this.stopSpeaking();
    this.stopRequested = false;
    this.cancelRequested = false;
    await this.checkServer();
    if (this.serverStt && typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function') {
      const result = await this.listenWithServer(lang);
      // The server could not transcribe (rate limit, network): use the browser instead once.
      if (!result.ok && result.reason === 'error' && this.browserRecognitionAvailable()) {
        return this.listenWithBrowser(lang ?? this.fallbackLang, onPartial);
      }
      return result;
    }
    return this.listenWithBrowser(lang ?? this.fallbackLang, onPartial);
  }

  private browserRecognitionAvailable() {
    return typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }

  private async listenWithServer(lang: ZiyadLang | null): Promise<ListenResult> {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      const name = (e as Error)?.name;
      return { ok: false, reason: name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error', detail: String(e) };
    }
    this.stream = stream;
    const ctx = getAudioContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    this.micAnalyser = analyser;
    this.micData = new Float32Array(analyser.fftSize);

    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
      .find(t => (MediaRecorder as any).isTypeSupported?.(t)) ?? '';
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    this.recorder = recorder;
    const chunks: Blob[] = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };

    // Stop after ~1.3 s of quiet once speech started; give up after 7 s with no speech; cap at 20 s.
    let heard = false;
    let quietFor = 0;
    let elapsed = 0;
    let noise = 0.02;
    const stopped = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });
    recorder.start(250);
    const step = 0.1;
    const timer = setInterval(() => {
      elapsed += step;
      const level = this.micLevel();
      if (elapsed < 0.4) noise = Math.max(noise, level * 1.4);
      const speech = level > Math.max(0.08, noise * 1.8);
      if (speech) { heard = true; quietFor = 0; } else quietFor += step;
      if ((heard && quietFor > 1.3) || (!heard && elapsed > 7) || elapsed > 20) {
        if (recorder.state === 'recording') recorder.stop();
      }
    }, step * 1000);
    await stopped;
    clearInterval(timer);
    this.releaseMic(source);

    if (this.cancelRequested) return { ok: false, reason: 'cancelled' };
    if (!heard && !this.stopRequested) return { ok: false, reason: 'no-speech' };
    const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
    if (blob.size < 1500) return { ok: false, reason: 'no-speech' };

    try {
      const audio = await blobToBase64(blob);
      const res = await fetch('/api/stt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio, mimeType: blob.type, language: lang }),
        signal: AbortSignal.timeout(25_000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) return { ok: false, reason: 'error', detail: data?.detail || `stt ${res.status}` };
      const text = String(data.text || '').trim();
      if (!text) return { ok: false, reason: 'no-speech' };
      return { ok: true, text, language: data.language ?? null };
    } catch (e) {
      return { ok: false, reason: 'error', detail: String(e) };
    }
  }

  private releaseMic(source?: AudioNode) {
    try { source?.disconnect(); } catch { /* ignore */ }
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.micAnalyser = null;
    this.micData = null;
    this.recorder = null;
  }

  private listenWithBrowser(lang: ZiyadLang, onPartial?: (text: string) => void): Promise<ListenResult> {
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) return Promise.resolve({ ok: false, reason: 'unsupported' });
    return new Promise(resolve => {
      const rec = new Recognition();
      this.recognition = rec;
      rec.lang = getZiyadLanguage(lang).locale;
      rec.interimResults = true;
      rec.continuous = false;
      let finalText = '';
      let settled = false;
      const settle = (r: ListenResult) => { if (!settled) { settled = true; this.recognition = null; resolve(r); } };
      rec.onresult = (e: any) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
        }
        onPartial?.((finalText + interim).trim());
      };
      rec.onerror = (e: any) => {
        const err = e?.error;
        settle({ ok: false, reason: err === 'not-allowed' || err === 'service-not-allowed' ? 'denied' : err === 'no-speech' ? 'no-speech' : err === 'aborted' ? 'cancelled' : 'error', detail: err });
      };
      rec.onend = () => {
        if (this.cancelRequested) settle({ ok: false, reason: 'cancelled' });
        else if (finalText.trim()) settle({ ok: true, text: finalText.trim(), language: lang });
        else settle({ ok: false, reason: 'no-speech' });
      };
      try { rec.start(); } catch (e) { settle({ ok: false, reason: 'error', detail: String(e) }); }
    });
  }

  dispose() {
    this.stopSpeaking();
    this.cancelListening();
    this.releaseMic();
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      resolve(s.slice(s.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
