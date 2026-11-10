import { createContext, useContext } from 'react';
import type { Language } from '../i18n/translator';

export type Theme = 'light' | 'dark';
export interface Preferences {
  language: Language;
  theme: Theme;
  setLanguage: (language: Language) => void;
  setTheme: (theme: Theme) => void;
  t: (text: string) => string;
}
export const PreferencesContext = createContext<Preferences>({
  language: 'en', theme: 'light',
  setLanguage: () => {}, setTheme: () => {}, t: text => text,
});
export const usePreferences = () => useContext(PreferencesContext);
