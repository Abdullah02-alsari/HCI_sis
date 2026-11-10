import type { Language } from './translator';

interface PresentationState {
  language: Language;
  translate: (text: string) => string;
}

const globalState = globalThis as typeof globalThis & {
  __upmPresentationState?: PresentationState;
};
const state = globalState.__upmPresentationState ??= {
  language: 'en',
  translate: (text: string) => text,
};

export function updatePresentationRuntime(language: Language, translate: (text: string) => string) {
  state.language = language;
  state.translate = translate;
}

export function getPresentationLanguage() {
  return state.language;
}

export function translatePresentationText(text: string) {
  return state.translate(text);
}
