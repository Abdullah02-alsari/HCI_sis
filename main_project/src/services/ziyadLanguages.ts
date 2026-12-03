/**
 * The languages Ziyad speaks, chosen for Madinah: Arabic and English for the university,
 * then the largest visitor and student communities (Urdu, Indonesian, Turkish, Bengali,
 * Persian and French for North and West African visitors).
 *
 * Shared by the browser (detection, speech recognition locale, UI strings) and the
 * server (speech-to-text names, text-to-speech voices).
 */

export type ZiyadLang = 'ar' | 'en' | 'ur' | 'id' | 'tr' | 'bn' | 'fa' | 'fr' | 'ja' | 'ko' | 'es' | 'ru' | 'zh' | 'hi';

export interface ZiyadLanguage {
  code: ZiyadLang;
  /** Name in English. */
  name: string;
  /** Name in the language itself. */
  nativeName: string;
  dir: 'rtl' | 'ltr';
  /** Locale for the browser's speech recognition and speech synthesis. */
  locale: string;
  /** Microsoft neural voice (Edge read-aloud and Azure Speech share the names). Male, to match Ziyad. */
  voice: string;
  /** Language names Whisper may report in verbose_json. */
  whisperNames: string[];
}

export const ZIYAD_LANGUAGES: ZiyadLanguage[] = [
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl', locale: 'ar-SA', voice: 'ar-SA-HamedNeural', whisperNames: ['arabic', 'ar'] },
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr', locale: 'en-US', voice: 'en-US-AndrewNeural', whisperNames: ['english', 'en'] },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl', locale: 'ur-PK', voice: 'ur-PK-AsadNeural', whisperNames: ['urdu', 'ur'] },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', dir: 'ltr', locale: 'id-ID', voice: 'id-ID-ArdiNeural', whisperNames: ['indonesian', 'id', 'malay', 'ms'] },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', dir: 'ltr', locale: 'tr-TR', voice: 'tr-TR-AhmetNeural', whisperNames: ['turkish', 'tr'] },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr', locale: 'bn-BD', voice: 'bn-BD-PradeepNeural', whisperNames: ['bengali', 'bangla', 'bn'] },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', dir: 'rtl', locale: 'fa-IR', voice: 'fa-IR-FaridNeural', whisperNames: ['persian', 'farsi', 'fa'] },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr', locale: 'fr-FR', voice: 'fr-FR-HenriNeural', whisperNames: ['french', 'fr'] },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr', locale: 'ja-JP', voice: 'ja-JP-KeitaNeural', whisperNames: ['japanese', 'ja'] },
  { code: 'ko', name: 'Korean', nativeName: '한국어', dir: 'ltr', locale: 'ko-KR', voice: 'ko-KR-InJoonNeural', whisperNames: ['korean', 'ko'] },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr', locale: 'es-ES', voice: 'es-ES-AlvaroNeural', whisperNames: ['spanish', 'castilian', 'es'] },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: 'ltr', locale: 'ru-RU', voice: 'ru-RU-DmitryNeural', whisperNames: ['russian', 'ru'] },
  { code: 'zh', name: 'Chinese', nativeName: '中文', dir: 'ltr', locale: 'zh-CN', voice: 'zh-CN-YunxiNeural', whisperNames: ['chinese', 'mandarin', 'zh'] },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', locale: 'hi-IN', voice: 'hi-IN-MadhurNeural', whisperNames: ['hindi', 'hi'] },
];

export const ZIYAD_LANG_CODES = ZIYAD_LANGUAGES.map(l => l.code);

export function isZiyadLang(value: unknown): value is ZiyadLang {
  return typeof value === 'string' && (ZIYAD_LANG_CODES as string[]).includes(value);
}

export function getZiyadLanguage(code: ZiyadLang): ZiyadLanguage {
  return ZIYAD_LANGUAGES.find(l => l.code === code) ?? ZIYAD_LANGUAGES[1];
}

/** Maps a Whisper language name or code ("urdu", "ur") to one of Ziyad's languages. */
export function langFromWhisper(name: string | undefined | null): ZiyadLang | null {
  const n = (name || '').trim().toLowerCase();
  if (!n) return null;
  return ZIYAD_LANGUAGES.find(l => l.whisperNames.includes(n))?.code ?? null;
}

const URDU_LETTERS = /[ٹڈڑںےۓھۂ]/;
const PERSIAN_LETTERS = /[پچژگکی]/;
const PERSIAN_WORDS = /(^|\s)(است|هست|می|نمی|من|شما|چطور|چه|کجا|برای|درس|دانشگاه|خواهم|میخواهم|می‌خواهم|کنم|بگو|لطفا|سلام علیکم|ممنون)(\s|$|[؟?.,!])/;
const URDU_WORDS = /(^|\s)(ہے|ہیں|کیا|میں|آپ|کے|کی|کو|سے|نہیں|کیسے|کتنے|مجھے|براہ)(\s|$|[؟?.,!])/;
const TURKISH_CHARS = /[ğĞşŞıİöÖ]/;
const TURKISH_WORDS = /\b(ve|bir|bu|ne|hangi|nedir|kaldı|nasıl|nasil|ders|dersler|derslerim|merhaba|selam|teşekkür|tesekkur|kaç|kac|benim|için|icin|mı|mi|mu|mü|var|yok|lütfen|lutfen|kayıt|kayit|mezuniyet)\b/i;
const FRENCH_CHARS = /[éèêëàâîïôûùçœ]/i;
const FRENCH_WORDS = /\b(je|tu|vous|est|les|des|une|pour|avec|bonjour|merci|quels?|quelles?|comment|combien|cours|mon|ma|mes|puis-je|pourquoi|s'il)\b/i;
const INDONESIAN_WORDS = /\b(saya|apa|yang|bisa|tidak|mata kuliah|kuliah|berapa|bagaimana|dengan|untuk|ini|itu|aku|kamu|anda|terima kasih|halo|tolong|jadwal|lulus|sks|semester depan|ambil)\b/i;
/** Japanese written in Latin letters (romaji), e.g. "watashi o tasukete kureru no ka oshite". */
const ROMAJI_STRONG = /\b(watashi|boku|anata|desu|masu|mashita|arigat\w*|konnichiwa|konbanwa|ohayou?|sumimasen|onegai\w*|kudasai|tasuke\w*|oshie\w*|oshite|kureru|kuremasu|sotsugyou?|jikanwari|tanni|nihongo|hajimemashite|daijoubu|ganbatte|gakusei|jugyou?|risshu|toroku)\b/gi;
const ROMAJI_WEAK = /\b(ne|wa|ga|wo|o|no|ka|to|de|ni|dou|nani|naze|itsu|doko|hai|iie|sou|yo|kana)\b/gi;
const SPANISH_WORDS = /\b(hola|gracias|cuántos|cuantos|cuáles|cuales|cómo|como puedo|quiero|necesito|mi horario|créditos|creditos|materias|por favor|puedo|ayuda|ayudarme|dime|qué|que puedo)\b/i;
const ENGLISH_WORDS = /\b(the|what|how|is|are|my|me|can|do|does|i|you|which|should|course|courses|credits?|schedule|add|drop|hello|hi|thanks)\b/i;

/**
 * Best guess at the language of a typed or transcribed message.
 * Returns `fallback` for text it cannot tell (numbers, a bare course code).
 */
export function detectZiyadLang(text: string, fallback: ZiyadLang = 'en'): ZiyadLang {
  const t = text.trim();
  if (!t) return fallback;
  if (/[ঀ-৿]/.test(t)) return 'bn';
  if (/[\u3040-\u30ff]/.test(t)) return 'ja';
  if (/[\uac00-\ud7af]/.test(t)) return 'ko';
  if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
  if (/[\u0900-\u097f]/.test(t)) return 'hi';
  if (/[\u0400-\u04ff]/.test(t)) return 'ru';
  if (/[؀-ۿ]/.test(t)) {
    if (URDU_LETTERS.test(t) || URDU_WORDS.test(t)) return 'ur';
    if (PERSIAN_WORDS.test(t)) return 'fa';
    // پ چ ژ گ are Persian/Urdu letters that Saudi Arabic writing does not use.
    if (PERSIAN_LETTERS.test(t)) return fallback === 'ur' ? 'ur' : 'fa';
    return fallback === 'ur' || fallback === 'fa' ? fallback : 'ar';
  }
  const letters = t.replace(/[^\p{L}]/gu, '');
  if (letters.length < 2) return fallback;
  const plain = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const strong = (plain.match(ROMAJI_STRONG) || []).length;
  const weak = (plain.match(ROMAJI_WEAK) || []).length;
  if (strong >= 2 || (strong >= 1 && weak >= 1)) return 'ja';
  if (TURKISH_CHARS.test(t)) return 'tr';
  if (/[ñ¿¡]/i.test(t) || SPANISH_WORDS.test(t)) return 'es';
  const scores: Array<[ZiyadLang, number]> = [
    ['tr', (t.match(new RegExp(TURKISH_WORDS.source, 'gi')) || []).length],
    ['fr', (t.match(new RegExp(FRENCH_WORDS.source, 'gi')) || []).length + (FRENCH_CHARS.test(t) ? 2 : 0)],
    ['id', (t.match(new RegExp(INDONESIAN_WORDS.source, 'gi')) || []).length],
    ['en', (t.match(new RegExp(ENGLISH_WORDS.source, 'gi')) || []).length],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  if (scores[0][1] === 0) {
    // No clue (e.g. "AI 305" or "OK"): stay in the current language.
    return fallback;
  }
  // A tie with the current language keeps the current language.
  const top = scores.filter(([, n]) => n === scores[0][1]).map(([code]) => code);
  return top.includes(fallback) ? fallback : top[0];
}

/** Languages the built-in (no-AI) assistant rules understand. Others go through translation. */
export const ENGINE_LANGS: ZiyadLang[] = ['ar', 'en'];
