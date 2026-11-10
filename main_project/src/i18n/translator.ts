export type Language = 'en' | 'ar';
export interface TranslationRow { source: string; en: string; ar: string }
const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Pure, presentation-only translation. Never changes stored academic values. */
export function makeTranslator(rows: TranslationRow[], language: Language) {
  const exact = new Map<string, string>();
  const templates: { expression: RegExp; target: string; indices: string[]; weight: number }[] = [];
  // Canonical source labels win over aliases shared by synonymous labels.
  for (const row of rows) exact.set(normalize(row.source), row[language]);
  for (const row of rows) {
    const target = row[language];
    for (const source of new Set([row.source, row.en, row.ar])) {
      const key = normalize(source);
      if (!key) continue;
      if (!exact.has(key)) exact.set(key, target);
      if (/\{\d+\}/.test(key) && /[A-Za-z\u0600-\u06ff]{2}/.test(key.replace(/\{\d+\}/g, ''))) {
        const indices: string[] = [];
        const expression = key.split(/(\{\d+\})/).map(part => {
          if (/^\{\d+\}$/.test(part)) { indices.push(part); return '(.+?)'; }
          return escapeRegex(part);
        }).join('');
        templates.push({ expression: new RegExp(`^${expression}$`, 'u'), target, indices, weight: key.replace(/\{\d+\}/g, '').length });
      }
    }
  }
  templates.sort((a, b) => b.weight - a.weight);
  function translate(text: string, depth = 0): string {
    if (!text || depth > 3) return text;
    const key = normalize(text);
    const padding = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const found = exact.get(key);
    if (found !== undefined) return `${padding?.[1] ?? ''}${found}${padding?.[3] ?? ''}`;
    for (const template of templates) {
      const match = template.expression.exec(key);
      if (!match) continue;
      const values = new Map(template.indices.map((id, index) => [id, translate(match[index + 1], depth + 1)]));
      return template.target.replace(/\{\d+\}/g, token => values.get(token) ?? token);
    }
    // Structured chat responses contain independently translated bullet lines.
    if (text.includes('\n')) return text.split('\n').map(line => translate(line, depth + 1)).join('\n');
    return text;
  }
  return translate;
}
