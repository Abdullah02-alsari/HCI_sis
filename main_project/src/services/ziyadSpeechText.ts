/**
 * Turns a written answer into something worth saying out loud.
 * The chat keeps the full formatted text; the voice gets a short, punctuation-free version
 * (no "colon", "dash" or "quote" noise) split into sentences so the first one starts playing fast.
 */

const SENTENCE_END = /(?<=[.!?؟۔…])\s+/u;

export function speakableText(text: string, max = 1200): string {
  let t = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/->|=>|<-/g, ', ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*(?:[-*•▪◦]|\d+[.)])\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/(\d)\s*[-–—]\s*(\d)/g, '$1 to $2')
    .replace(/\s[-–—]+\s/g, ', ')
    .replace(/(\p{L})-(\p{L}|\d)/gu, '$1 $2')
    .replace(/(\d)-(\p{L})/gu, '$1 $2')
    .replace(/(\D):(?=\s|$)/g, '$1,')
    .replace(/[:;؛]/g, (m, offset: number, s: string) => (/\d/.test(s[offset - 1] ?? '') && /\d/.test(s[offset + 1] ?? '') ? m : ', '))
    .replace(/[*_~`#|\\/=<>^{}[\]()“”„‟"«»‘’]/g, ' ')
    .replace(/(?<!\p{L})'|'(?!\p{L})/gu, ' ')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\s+,/g, ',')
    .replace(/,(\s*,)+/g, ',')
    .replace(/([.!?؟۔])\s*[.,]+/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  t = t.replace(/^[,.\s]+/, '');
  return t.length > max ? t.slice(0, max) : t;
}

/** The first few sentences, short enough to say in a few seconds. */
export function spokenExcerpt(text: string, maxChars = 320, maxSentences = 3): string {
  const clean = speakableText(text);
  if (clean.length <= maxChars) return clean;
  const sentences = clean.split(SENTENCE_END).filter(Boolean);
  let out = '';
  for (const s of sentences.slice(0, maxSentences)) {
    if (out && (out + ' ' + s).length > maxChars) break;
    out = out ? `${out} ${s}` : s;
  }
  if (out.length > maxChars) {
    const cut = out.slice(0, maxChars);
    const at = Math.max(cut.lastIndexOf(','), cut.lastIndexOf(' '));
    out = `${cut.slice(0, at > 80 ? at : maxChars).trim()}.`;
  }
  return out;
}

/** Splits into chunks: a short first one (fast start), then bigger ones packed by sentence. */
export function speechChunks(text: string, firstMax = 150, restMax = 230): string[] {
  const sentences = text.split(SENTENCE_END).map(s => s.trim()).filter(Boolean);
  if (!sentences.length) return [];
  const chunks: string[] = [];
  let rest = sentences.slice(1);
  let first = sentences[0];
  if (first.length > firstMax) {
    const at = first.lastIndexOf(',', firstMax);
    if (at > 40) { rest = [first.slice(at + 1).trim(), ...rest]; first = first.slice(0, at + 1); }
  }
  chunks.push(first);
  for (const sentence of rest) {
    const last = chunks.length - 1;
    if (last >= 1 && (chunks[last] + ' ' + sentence).length <= restMax) chunks[last] += ` ${sentence}`;
    else chunks.push(sentence);
  }
  return chunks;
}
