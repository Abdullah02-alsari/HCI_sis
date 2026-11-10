import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { makeTranslator } from '../i18n/translator';
import type { Language } from '../i18n/translator';
import { translationRows } from '../i18n/catalog';
import { PreferencesContext } from './usePreferences';
import type { Theme } from './usePreferences';
import { cloneElement, isValidElement } from 'react';
import { updatePresentationRuntime } from '../i18n/presentationRuntime';
function initialLanguage(): Language {
  try { return localStorage.getItem('upm-ui-language') === 'ar' ? 'ar' : 'en'; }
  catch { return 'en'; }
}
function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('upm-ui-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Preferences still work in memory when browser storage is blocked. */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const t = useMemo(() => makeTranslator(translationRows, language), [language]);
  updatePresentationRuntime(language, t);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.title = language === 'ar' ? 'جامعة الأمير مقرن | المساحة الأكاديمية للطالب' : 'UPM Smart SIS | Student Academic Workspace';
    try {
      localStorage.setItem('upm-ui-language', language);
      localStorage.setItem('upm-ui-theme', theme);
    } catch { /* No authentication or academic storage is changed here. */ }
  }, [language, theme]);
  const value = useMemo(() => ({ language, theme, setLanguage, setTheme, t }), [language, theme, t]);
  const refreshedChildren = isValidElement(children) ? cloneElement(children) : children;
  return <PreferencesContext.Provider value={value}>{refreshedChildren}</PreferencesContext.Provider>;
}
