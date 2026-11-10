import { Moon, Sun } from 'lucide-react';
import { usePreferences } from './usePreferences';

export function PreferencesControls() {
  const { language, setLanguage, theme, setTheme } = usePreferences();
  const isDark = theme === 'dark';
  return (
    <div className="preferences-controls" aria-label={language === 'ar' ? 'اللغة والمظهر' : 'Language and appearance'}>
      <div className="locale-switch" role="group" aria-label={language === 'ar' ? 'لغة الواجهة' : 'Interface language'}>
        <button type="button" translate="no" onClick={() => setLanguage('en')} className={language === 'en' ? 'is-selected' : ''} aria-pressed={language === 'en'} lang="en">EN</button>
        <button type="button" translate="no" onClick={() => setLanguage('ar')} className={language === 'ar' ? 'is-selected' : ''} aria-pressed={language === 'ar'} lang="ar">العربية</button>
      </div>
      <button type="button" className="theme-switch" onClick={() => setTheme(isDark ? 'light' : 'dark')} aria-pressed={isDark} aria-label={isDark ? 'Light appearance' : 'Dark appearance'}>
        {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        <span>{isDark ? 'Light appearance' : 'Dark appearance'}</span>
      </button>
    </div>
  );
}
