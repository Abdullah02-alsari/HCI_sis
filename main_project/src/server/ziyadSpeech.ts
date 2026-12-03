/**
 * Ziyad's speech and translation routes, called from apiHandlers.ts.
 *
 *   POST /api/stt        { audio: base64, mimeType, language? }  -> { text, language }
 *                        Groq Whisper (whisper-large-v3-turbo); detects the language itself.
 *   POST /api/translate  { text, to, from? }                      -> { text }
 *                        Groq gpt-oss-20b. Used to carry Urdu, Indonesian, Turkish, Bengali,
 *                        Persian and French through the Arabic/English assistant and back.
 *   GET|POST /api/tts    { text|q, lang }                         -> audio/mpeg
 *                        Fish Audio (Ziyad's own voice) when FISH_API_KEY is set, then Azure
 *                        Speech when AZURE_SPEECH_KEY is set, otherwise the free
 *                        Microsoft Edge read-aloud voices (no key), the same neural voices.
 */
import type { ApiEnv, ApiRequest, ApiResponse } from './apiHandlers';
import { speakableText } from '../services/ziyadSpeechText';
import { getZiyadLanguage, isZiyadLang, langFromWhisper, type ZiyadLang } from '../services/ziyadLanguages';

const json = (status: number, data: unknown): ApiResponse => ({
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  body: JSON.stringify(data),
});

const GROQ_BASE = 'https://api.groq.com/openai/v1';
/** Largest recording accepted (base64 characters); about 3 MB of audio, far more than one question. */
const MAX_AUDIO_B64 = 4_000_000;
const MAX_TRANSLATE_CHARS = 4000;

function parseBody(req: ApiRequest): Record<string, unknown> | null {
  try {
    const data = JSON.parse(req.body || '{}');
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(',') ? b64.slice(b64.indexOf(',') + 1) : b64;
  const nodeBuffer = (globalThis as any).Buffer;
  if (nodeBuffer) return new Uint8Array(nodeBuffer.from(clean, 'base64'));
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function handleStt(req: ApiRequest, env: ApiEnv): Promise<ApiResponse> {
  if (req.method !== 'POST') return json(405, { detail: 'Method Not Allowed' });
  const key = env.GROQ_API_KEY?.trim();
  if (!key) return json(503, { code: 'NO_API_KEY', detail: 'Speech recognition needs GROQ_API_KEY on the server.' });
  const data = parseBody(req);
  const audio = typeof data?.audio === 'string' ? data.audio : '';
  if (!audio) return json(400, { detail: 'Missing "audio" (base64).' });
  if (audio.length > MAX_AUDIO_B64) return json(413, { detail: 'Recording too long. Keep it under a minute.' });
  const mimeType = typeof data?.mimeType === 'string' && data.mimeType ? data.mimeType : 'audio/webm';
  const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : mimeType.includes('wav') ? 'wav' : 'webm';
  const hint = isZiyadLang(data?.language) ? data.language : undefined;

  const form = new FormData();
  form.append('file', new Blob([base64ToBytes(audio) as BlobPart], { type: mimeType }), `speech.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  // A short prompt keeps course codes and the assistant's name spelled the way the app expects.
  form.append('prompt', 'Ziyad, زياد, AI 305, SE 311, CS 101, Prince Mugrin University, جامعة الأمير مقرن.');
  if (hint && data?.forceLanguage === true) form.append('language', hint);

  try {
    const res = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 300);
      return json(res.status === 429 ? 429 : 502, { code: res.status === 429 ? 'RATE_LIMIT' : 'STT_ERROR', detail });
    }
    const out: any = await res.json();
    const text = String(out.text ?? '').trim();
    return json(200, { text, language: langFromWhisper(out.language) ?? null, rawLanguage: out.language ?? null });
  } catch (error) {
    return json(502, { code: 'STT_ERROR', detail: error instanceof Error ? error.message : String(error) });
  }
}

/** Translates with Groq; exported for the unit tests' prompt checks. */
export function translationPrompt(to: ZiyadLang, from?: ZiyadLang) {
  const target = getZiyadLanguage(to);
  const source = from ? getZiyadLanguage(from).name : 'the source language';
  return [
    `Translate the user's text from ${source} into ${target.name} (${target.nativeName}).`,
    'This is a university course-registration assistant, so translate faithfully and naturally, as a fluent speaker would say it.',
    'Rules: keep course codes (like AI 305, SE 311), section numbers, CRNs, numbers, GPAs, dates, times, URLs and e-mail addresses exactly as written.',
    'Keep **bold** markers and line breaks. Keep people\'s names. Keep the assistant\'s name as Ziyad (زياد).',
    'If the text is a question or command, translate it as a question or command; never answer it.',
    'Reply with the translation only: no quotes, notes or explanations.',
  ].join('\n');
}

export async function handleTranslate(req: ApiRequest, env: ApiEnv): Promise<ApiResponse> {
  if (req.method !== 'POST') return json(405, { detail: 'Method Not Allowed' });
  const key = env.GROQ_API_KEY?.trim();
  if (!key) return json(503, { code: 'NO_API_KEY', detail: 'Translation needs GROQ_API_KEY on the server.' });
  const data = parseBody(req);
  const text = typeof data?.text === 'string' ? data.text.slice(0, MAX_TRANSLATE_CHARS) : '';
  if (!text.trim() || !isZiyadLang(data?.to)) return json(400, { detail: 'Send "text" and a supported "to" language.' });
  const from = isZiyadLang(data?.from) ? data.from : undefined;
  if (from === data.to) return json(200, { text });

  for (const model of ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']) {
    try {
      const res = await fetch(`${GROQ_BASE}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 1500,
          reasoning_effort: 'low',
          include_reasoning: false,
          messages: [
            { role: 'system', content: translationPrompt(data.to as ZiyadLang, from) },
            { role: 'user', content: text },
          ],
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 429 || res.status === 404) continue;
      if (!res.ok) return json(502, { code: 'TRANSLATE_ERROR', detail: (await res.text().catch(() => '')).slice(0, 300) });
      const out: any = await res.json();
      const translated = String(out.choices?.[0]?.message?.content ?? '').trim();
      if (translated) return json(200, { text: translated, model });
    } catch (error) {
      if (model === 'openai/gpt-oss-120b') {
        return json(502, { code: 'TRANSLATE_ERROR', detail: error instanceof Error ? error.message : String(error) });
      }
    }
  }
  return json(429, { code: 'RATE_LIMIT', detail: 'Translation models are busy. Try again in a minute.' });
}

export { speakableText } from '../services/ziyadSpeechText';

function escapeXml(text: string) {
  return text.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] as string));
}

/** Ziyad's own cloned voice on Fish Audio (default voice id below, override with ZIYAD_FISH_VOICE_ID). */
export const ZIYAD_FISH_VOICE = 'aa68dd7210074685af82e133b8b8a3e7';

async function fishSynth(text: string, key: string, voiceId: string, model: string): Promise<Uint8Array> {
  const res = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', model },
    body: JSON.stringify({ text, reference_id: voiceId, format: 'mp3', latency: 'balanced', model }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Fish Audio ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!bytes.length) throw new Error('Fish Audio returned no audio');
  return bytes;
}

async function azureSynth(text: string, lang: ZiyadLang, key: string, region: string): Promise<Uint8Array> {
  const info = getZiyadLanguage(lang);
  const ssml = `<speak version="1.0" xml:lang="${info.locale}"><voice name="${info.voice}">${escapeXml(text)}</voice></speak>`;
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'ziyad-sis',
    },
    body: ssml,
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Azure Speech ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function edgeSynth(text: string, lang: ZiyadLang): Promise<Uint8Array> {
  const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
  const tts = new MsEdgeTTS();
  await tts.setMetadata(getZiyadLanguage(lang).voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text);
  const chunks: Uint8Array[] = [];
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Edge read-aloud timed out')), 7_000);
    const done = () => { clearTimeout(timer); resolve(); };
    audioStream.on('data', (chunk: Uint8Array) => chunks.push(chunk));
    audioStream.on('end', done);
    audioStream.on('close', done);
    audioStream.on('error', (e: Error) => { clearTimeout(timer); reject(e); });
  });
  try { tts.close(); } catch { /* already closed */ }
  const total = chunks.reduce((n, c) => n + c.length, 0);
  if (!total) throw new Error('Edge read-aloud returned no audio');
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.length; }
  return out;
}

const fishCache = new Map<string, Uint8Array>();
let fishDownUntil = 0;

export async function handleTts(req: ApiRequest, env: ApiEnv): Promise<ApiResponse> {
  let text = req.query.get('q') || req.query.get('text') || '';
  let langValue: unknown = req.query.get('lang') || 'ar';
  if (req.method === 'POST') {
    const data = parseBody(req);
    if (typeof data?.text === 'string') text = data.text;
    if (data?.lang) langValue = data.lang;
  }
  const lang: ZiyadLang = isZiyadLang(langValue) ? langValue : 'en';
  const speech = speakableText(text);
  if (!speech) return { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'Missing text' };

  const audio = (bytes: Uint8Array, engine: string): ApiResponse => ({
    status: 200,
    headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=3600', 'X-Ziyad-Voice': engine },
    body: bytes,
  });
  const errors: string[] = [];

  const fishKey = env.FISH_API_KEY?.trim();
  if (fishKey && Date.now() >= fishDownUntil) {
    const voice = env.ZIYAD_FISH_VOICE_ID?.trim() || ZIYAD_FISH_VOICE;
    const model = env.FISH_MODEL?.trim() || 's2.1-pro-free';
    const cacheKey = `${voice}|${speech}`;
    const hit = fishCache.get(cacheKey);
    if (hit) return audio(hit, 'fish');
    try {
      const bytes = await fishSynth(speech, fishKey, voice, model);
      fishCache.set(cacheKey, bytes);
      if (fishCache.size > 80) fishCache.delete(fishCache.keys().next().value as string);
      return audio(bytes, 'fish');
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      errors.push(message);
      // Bad key / no credit: stop trying for a few minutes. Network trouble: skip briefly.
      fishDownUntil = Date.now() + (/Fish Audio 4\d\d/.test(message) ? 5 * 60_000 : 15_000);
      console.warn(`[Ziyad voice] ${message}`);
    }
  }
  const azureKey = env.AZURE_SPEECH_KEY?.trim();
  const azureRegion = env.AZURE_SPEECH_REGION?.trim();
  if (azureKey && azureRegion) {
    try { return audio(await azureSynth(speech, lang, azureKey, azureRegion), 'azure'); }
    catch (e) { errors.push(e instanceof Error ? e.message : String(e)); }
  }
  if (env.ZIYAD_EDGE_TTS !== 'off') {
    try { return audio(await edgeSynth(speech, lang), 'edge'); }
    catch (e) { errors.push(e instanceof Error ? e.message : String(e)); }
  }
  // The page decides what to do (it shows the reason instead of using a robotic voice).
  return json(502, { code: 'TTS_UNAVAILABLE', detail: errors.join(' | ') || 'No voice service available' });
}
