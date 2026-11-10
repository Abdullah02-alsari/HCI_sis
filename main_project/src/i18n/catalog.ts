import type { TranslationRow } from './translator';

const modules = import.meta.glob<TranslationRow[]>('./locales/*.json', { eager: true, import: 'default' });
export const translationRows = Object.values(modules).flat();
