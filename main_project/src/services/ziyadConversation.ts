/**
 * One conversational turn with Ziyad, in any of his 8 languages.
 *
 * The assistant engine (voiceAgentEngine -> cognitiveAgent, plus the Groq tool loop) reasons
 * in Arabic and English. A message in Urdu, Indonesian, Turkish, Bengali, Persian or French
 * is translated to English, answered by the same engine (so registration actions,
 * prerequisite checks and plan figures are identical in every language), and the answer is
 * translated back. Course codes, numbers and links survive the round trip unchanged.
 */
import type { VoiceActionResult } from '../types/voiceAgent';
import { voiceAgentEngine, type VoiceAgentAppContext } from './voiceAgentEngine';
import { ENGINE_LANGS, detectZiyadLang, getZiyadLanguage, type ZiyadLang } from './ziyadLanguages';

export interface ZiyadTurn {
  /** The engine's result (cards, badges, staged actions). */
  result: VoiceActionResult;
  /** The reply text in the conversation language. */
  reply: string;
  /** Language of the turn. */
  lang: ZiyadLang;
  /** True when the reply could not be translated and is shown in English instead. */
  translationFailed: boolean;
  /** Emotion for the avatar's face. */
  mood: ZiyadMood;
}

export type ZiyadMood = 'neutral' | 'happy' | 'concerned' | 'thinking';

type Fetch = typeof fetch;

/** Translates through the server (/api/translate). Returns null when translation is unavailable. */
export async function translateText(text: string, to: ZiyadLang, from?: ZiyadLang, fetcher: Fetch = fetch): Promise<string | null> {
  if (!text.trim()) return text;
  if (from === to) return text;
  try {
    const res = await fetcher('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, to, from }),
      signal: AbortSignal.timeout(16_000),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const out = typeof data?.text === 'string' ? data.text.trim() : '';
    return out || null;
  } catch {
    return null;
  }
}

/** The face Ziyad should make for a result: pleased on success, concerned on a block or failure. */
export function moodFor(result: VoiceActionResult): ZiyadMood {
  if (!result.success) return 'concerned';
  const icon = result.actionBadge?.icon;
  if (icon === 'alert') return 'concerned';
  if (result.requiresConfirmation) return 'neutral';
  const celebratory = icon === 'enroll' || icon === 'download'
    || result.downloadedMaterial !== undefined || result.generatedDraft !== undefined
    || result.assistanceLevel === 'INTEGRATION';
  return celebratory ? 'happy' : 'neutral';
}

const UNTRANSLATED_NOTE: Record<ZiyadLang, string> = {
  ar: '', en: '',
  ur: '(ترجمہ دستیاب نہیں، اس لیے جواب انگریزی میں ہے)',
  id: '(Terjemahan tidak tersedia, jadi jawabannya dalam bahasa Inggris)',
  tr: '(Çeviri şu anda yapılamıyor, bu yüzden cevap İngilizce)',
  bn: '(অনুবাদ পাওয়া যাচ্ছে না, তাই উত্তর ইংরেজিতে)',
  fa: '(ترجمه در دسترس نیست، برای همین پاسخ به انگلیسی است)',
  fr: '(La traduction est indisponible, la réponse est donc en anglais)',
  ja: '(翻訳できないため、英語で回答しています)',
  ko: '(번역을 사용할 수 없어 영어로 답변합니다)',
  es: '(La traducción no está disponible, así que la respuesta está en inglés)',
  ru: '(Перевод недоступен, поэтому ответ на английском)',
  zh: '(暂时无法翻译，因此用英文回答)',
  hi: '(अनुवाद उपलब्ध नहीं है, इसलिए उत्तर अंग्रेज़ी में है)',
};

/**
 * Runs one turn. `lang` is the conversation language the user picked, or 'auto' to follow
 * whatever language each message is written in.
 */
export async function runZiyadTurn(
  text: string,
  lang: ZiyadLang | 'auto',
  context: VoiceAgentAppContext,
  options: { detected?: ZiyadLang | null; previous?: ZiyadLang; fetcher?: Fetch } = {},
): Promise<ZiyadTurn> {
  const fetcher = options.fetcher ?? fetch;
  const turnLang: ZiyadLang = lang !== 'auto'
    ? lang
    : options.detected ?? detectZiyadLang(text, options.previous ?? (context.language === 'ar' ? 'ar' : 'en'));

  if (ENGINE_LANGS.includes(turnLang)) {
    const result = await voiceAgentEngine.executeCommand(text, context);
    const reply = (turnLang === 'ar' ? result.messageAr : result.messageEn) || result.messageEn || result.messageAr || '';
    return { result, reply, lang: turnLang, translationFailed: false, mood: moodFor(result) };
  }

  const english = await translateText(text, 'en', turnLang, fetcher);
  // Without translation the engine still gets the raw text: course codes and short commands
  // ("AI 305") work in any language.
  const result = await voiceAgentEngine.executeCommand(english ?? text, context);
  const englishReply = result.messageEn || result.messageAr || '';
  const translated = english !== null ? await translateText(englishReply, turnLang, 'en', fetcher) : null;
  if (translated) {
    return { result, reply: translated, lang: turnLang, translationFailed: false, mood: moodFor(result) };
  }
  const note = UNTRANSLATED_NOTE[turnLang];
  return {
    result,
    reply: note ? `${englishReply}\n\n${note}` : englishReply,
    lang: turnLang,
    translationFailed: true,
    mood: moodFor(result),
  };
}

/** The language the reply should be spoken in: English when translation failed. */
export function speechLangFor(turn: ZiyadTurn): ZiyadLang {
  return turn.translationFailed ? 'en' : turn.lang;
}

export { getZiyadLanguage };
