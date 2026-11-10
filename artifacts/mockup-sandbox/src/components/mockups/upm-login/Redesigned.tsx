import './Redesigned.css';
import React, { useEffect, useState } from 'react';
import type { StudentUser } from './_auth';
import { authService, DEMO_STUDENTS } from './_demo';
import {
  User, Lock, Eye, EyeOff, Loader2, AlertCircle,
  Sparkles, ShieldCheck, ArrowUpRight, BookOpen, CalendarDays, Moon, Sun,
} from 'lucide-react';

interface LoginPageProps {
  onLogin?: (user: StudentUser) => void;
}

export const Redesigned: React.FC<LoginPageProps> = ({ onLogin = () => {} }) => {
  const [userId, setUserId] = useState('441019283');
  const [password, setPassword] = useState('');
  const [language, setLanguage] = useState<'en' | 'ar'>(() => {
    try {
      return window.localStorage.getItem('upm-ui-language') === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  });
  const [isDark, setIsDark] = useState(() => {
    try {
      const savedTheme = window.localStorage.getItem('upm-ui-theme');
      return savedTheme ? savedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const copy = language === 'ar'
    ? {
        portal: 'نظام معلومات الطالب',
        eyebrow: 'رحلتك الأكاديمية، في مكان واحد',
        heroFirst: 'امنح مساحة',
        heroSecond: 'لما هو',
        heroAccent: 'قادم.',
        heroBody: 'نظرة واضحة على فصلك الدراسي — خطط لمقرراتك، ونظّم أسبوعك، وتقدّم نحو شهادتك.',
        weekTitle: 'خطط لأسبوعك',
        weekBody: 'شاهد جدولك يتشكل',
        progressTitle: 'تابع تقدمك',
        progressBody: 'اربط مقررات اليوم بخطتك',
        city: 'المدينة المنورة، المملكة العربية السعودية',
        year: 'جامعة الأمير مقرن · ٢٠٢٦–٢٠٢٧',
        languageLabel: 'اللغة',
        lightMode: 'المظهر الفاتح',
        darkMode: 'المظهر الداكن',
        kicker: 'بوابة الطالب بجامعة الأمير مقرن',
        welcome: 'مرحبًا بعودتك',
        welcomeBody: 'سجّل الدخول للمتابعة إلى مساحتك الأكاديمية.',
        studentId: 'الرقم الجامعي',
        idPlaceholder: 'مثال: ٤٤١٠١٩٢٨٣',
        password: 'كلمة المرور',
        passwordPlaceholder: 'أدخل كلمة المرور',
        hidePassword: 'إخفاء كلمة المرور',
        showPassword: 'إظهار كلمة المرور',
        missingId: 'يرجى إدخال الرقم الجامعي.',
        signIn: 'تسجيل الدخول',
        connecting: 'جارٍ الاتصال بنظام الجامعة…',
        demo: 'دخول تجريبي سريع',
        major: 'مسار الذكاء الاصطناعي',
        profiles: 'اختر حسابًا تجريبيًا',
        sample: 'حسابات تجريبية',
        level: 'المستوى',
        credits: 'ساعة مكتملة',
        creditUnit: 'ساعة',
        transcriptNote: 'يتم تحميل السجل الأكاديمي والمقررات المجتازة تلقائيًا بعد الدخول.',
        forgot: 'نسيت كلمة المرور؟',
        support: 'الدعم',
        lms: 'التعليم الإلكتروني',
        csm: 'بوابة الخدمات',
        social: 'حسابات الجامعة الاجتماعية',
        rights: 'جميع الحقوق محفوظة',
        passwordReset: 'لاستعادة كلمة المرور، يرجى التواصل مع الدعم التقني للجامعة عبر helpdesk@upm.edu.sa.',
        department: { AI: 'الذكاء الاصطناعي', SE: 'هندسة البرمجيات', FC: 'الأمن السيبراني' } as Record<string, string>,
        names: ['سارة الحربي', 'سارة العتيبي', 'فيصل الحربي'],
      }
    : {
        portal: 'Student information system',
        eyebrow: 'YOUR ACADEMIC JOURNEY, IN ONE PLACE',
        heroFirst: 'Make room',
        heroSecond: 'for what’s',
        heroAccent: 'next.',
        heroBody: 'A clear view of your semester — plan your courses, shape your week, and keep your degree moving forward.',
        weekTitle: 'Plan your week',
        weekBody: 'See your schedule take shape',
        progressTitle: 'Know your progress',
        progressBody: 'Connect today’s courses to your degree',
        city: 'Madinah, Saudi Arabia',
        year: 'University of Prince Mugrin · 2026–2027',
        languageLabel: 'Interface language',
        lightMode: 'Light appearance',
        darkMode: 'Dark appearance',
        kicker: 'UPM STUDENT PORTAL',
        welcome: 'Welcome back',
        welcomeBody: 'Sign in to continue to your academic workspace.',
        studentId: 'Student ID',
        idPlaceholder: 'e.g. 441019283',
        password: 'Password',
        passwordPlaceholder: 'Enter your password',
        hidePassword: 'Hide password',
        showPassword: 'Show password',
        missingId: 'Please enter your Student ID.',
        signIn: 'Sign in',
        connecting: 'Connecting to UPM SIS…',
        demo: 'Quick demo sign in',
        major: 'AI Major',
        profiles: 'Explore a student account',
        sample: 'DEMO PROFILES',
        level: 'Level',
        credits: 'credits completed',
        creditUnit: 'credits',
        transcriptNote: 'Your transcript and completed courses load automatically after sign-in.',
        forgot: 'Forgot password?',
        support: 'Support',
        lms: 'LMS',
        csm: 'CSM Portal',
        social: 'University social media',
        rights: 'All rights reserved',
        passwordReset: 'For password resets, contact the UPM IT Service Desk at helpdesk@upm.edu.sa.',
        department: { AI: 'Artificial Intelligence', SE: 'Software Engineering', FC: 'Cyber Security' } as Record<string, string>,
        names: DEMO_STUDENTS.map((student) => student.name),
      };

  useEffect(() => {
    try {
      window.localStorage.setItem('upm-ui-language', language);
      window.localStorage.setItem('upm-ui-theme', isDark ? 'dark' : 'light');
    } catch {
      // Language and theme still work for the current visit when storage is unavailable.
    }
  }, [isDark, language]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!userId.trim()) {
      setErrorMessage(copy.missingId);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const user = await authService.login({ emailOrId: userId, password });
      setIsLoading(false);
      onLogin(user);
    } catch (err: unknown) {
      setIsLoading(false);
      if (err instanceof Error) setErrorMessage(err.message);
      else setErrorMessage('Failed to sign in. Please verify your User ID and password.');
    }
  };

  const handleQuickAutofill = async (demo = DEMO_STUDENTS[0]) => {
    setUserId(demo.id);
    setPassword('demopass123');
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const user = await authService.login({ emailOrId: demo.id, password: 'demopass123', department: demo.department });
      setIsLoading(false);
      onLogin(user);
    } catch (err: unknown) {
      setIsLoading(false);
      if (err instanceof Error) setErrorMessage(err.message);
    }
  };

  return (
    <main
      className={`upm-login min-h-[100dvh] w-full${isDark ? ' theme-dark' : ''}`}
      lang={language}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      style={isDark ? { backgroundColor: '#082739', color: '#e6eff0' } : undefined}
    >
      <section className="login-story" aria-label={language === 'ar' ? 'جامعة الأمير مقرن' : 'University of Prince Mugrin'}>
        <div className="story-top">
          <img className="story-logo story-logo-color" src="/__mockup/images/upm-login-logo-wordmark-contrast.png" alt={language === 'ar' ? 'شعار جامعة الأمير مقرن' : 'University of Prince Mugrin logo'} />
          <div className="portal-label">{copy.portal}</div>
        </div>

        <div className="story-content">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1>{copy.heroFirst}<br />{copy.heroSecond} <em>{copy.heroAccent}</em></h1>
          <p className="story-copy">{copy.heroBody}</p>
          <div className="story-features">
            <div><span className="feature-icon"><CalendarDays /></span><span><strong>{copy.weekTitle}</strong><small>{copy.weekBody}</small></span></div>
            <div><span className="feature-icon"><BookOpen /></span><span><strong>{copy.progressTitle}</strong><small>{copy.progressBody}</small></span></div>
          </div>
        </div>
        <div className="story-bottom">
          <span><ShieldCheck /> {copy.city}</span>
          <span>{copy.year}</span>
        </div>
      </section>

      <section className="login-panel" style={isDark ? { backgroundColor: '#092a3b' } : undefined}>
        <div className="login-panel-inner">
          <div className="mobile-brand">
            <img src={isDark ? '/__mockup/images/upm-login-logo-wordmark-contrast.png' : '/__mockup/images/upm-login-logo-wordmark.png'} alt={language === 'ar' ? 'شعار جامعة الأمير مقرن' : 'University of Prince Mugrin logo'} />
            <span>{copy.portal}</span>
          </div>
          <div className="login-toolbar">
            <div className="locale-switch" role="group" aria-label={copy.languageLabel}>
              <button type="button" onClick={() => setLanguage('en')} className={language === 'en' ? 'is-selected' : ''} aria-pressed={language === 'en'}>EN</button>
              <button type="button" onClick={() => setLanguage('ar')} className={language === 'ar' ? 'is-selected' : ''} aria-pressed={language === 'ar'}>العربية</button>
            </div>
            <button type="button" className="theme-switch" onClick={() => setIsDark(!isDark)} aria-pressed={isDark} aria-label={isDark ? copy.lightMode : copy.darkMode}>
              {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
              <span>{isDark ? copy.lightMode : copy.darkMode}</span>
            </button>
          </div>
          <div className="welcome">
            <div className="welcome-kicker">{copy.kicker}</div>
            <h2>{copy.welcome}</h2>
            <p>{copy.welcomeBody}</p>
          </div>

          {errorMessage && (
            <div className="login-error" role="alert">
              <AlertCircle aria-hidden="true" /><span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="upm-user-id">{copy.studentId}</label>
              <div className="login-input-wrap">
                <User aria-hidden="true" />
                <input id="upm-user-id" type="text" value={userId} onChange={(e) => setUserId(e.target.value)} placeholder={copy.idPlaceholder} disabled={isLoading} required autoComplete="username" />
              </div>
            </div>
            <div className="login-field">
              <label htmlFor="upm-password">{copy.password}</label>
              <div className="login-input-wrap">
                <Lock aria-hidden="true" />
                <input id="upm-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={copy.passwordPlaceholder} disabled={isLoading} required autoComplete="current-password" />
                <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? copy.hidePassword : copy.showPassword} tabIndex={-1}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={isLoading} className="login-submit" style={isDark ? { backgroundColor: '#c2992d', color: '#112f3c' } : undefined}>
              {isLoading ? <><Loader2 className="spin-icon" /><span>{copy.connecting}</span></> : <><span>{copy.signIn}</span><ArrowUpRight /></>}
            </button>
            <button type="button" onClick={() => handleQuickAutofill()} disabled={isLoading} className="demo-primary">
              <Sparkles /><span>{copy.demo}</span><small>{copy.major}</small>
            </button>
          </form>

          <div className="demo-accounts">
            <div className="demo-heading"><span>{copy.profiles}</span><span>{copy.sample}</span></div>
            <div className="demo-list">
              {DEMO_STUDENTS.map((demo) => {
                const transcriptDetails = demo.id === '441019283'
                  ? { credits: 67, gpa: 3.84, level: 5 }
                  : demo.id === '442005511'
                  ? { credits: 52, gpa: 3.91, level: 4 }
                  : { credits: 35, gpa: 3.68, level: 3 };
                return (
                  <button key={demo.id} type="button" onClick={() => handleQuickAutofill(demo)} className="demo-account" title={`${copy.signIn}: ${copy.names[DEMO_STUDENTS.indexOf(demo)]}`}>
                    <span className="demo-avatar">{copy.names[DEMO_STUDENTS.indexOf(demo)].split(' ').map((n) => n[0]).slice(0, 2).join('')}</span>
                    <span className="demo-person">
                      <strong>{copy.names[DEMO_STUDENTS.indexOf(demo)]}</strong>
                      <small>{demo.id} · {copy.department[demo.department] || demo.department} · {copy.level} {transcriptDetails.level}</small>
                    </span>
                    <span className="demo-gpa"><strong>{transcriptDetails.gpa.toFixed(2)} {language === 'ar' ? 'المعدل' : 'GPA'}</strong><small>{transcriptDetails.credits} {copy.creditUnit}</small></span>
                    <ArrowUpRight className="demo-arrow" />
                  </button>
                );
              })}
            </div>
            <p className="demo-note">{copy.transcriptNote}</p>
          </div>

          <footer className="login-footer">
            <div className="footer-links">
              <button type="button" onClick={() => alert(copy.passwordReset)}>{copy.forgot}</button>
              <a href="https://upm.edu.sa" target="_blank" rel="noopener noreferrer">{copy.support}</a>
              <a href="https://upm.edu.sa" target="_blank" rel="noopener noreferrer">{copy.lms}</a>
              <a href="https://upm.edu.sa" target="_blank" rel="noopener noreferrer">{copy.csm}</a>
            </div>
            <div className="social-links" aria-label={copy.social}>
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" title="Facebook">Facebook</a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" title="Twitter / X">X</a>
              <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" title="YouTube">YouTube</a>
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" title="Instagram">Instagram</a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" title="LinkedIn">LinkedIn</a>
            </div>
            <span>© {language === 'ar' ? '٢٠٢٦ جامعة الأمير مقرن' : '2026 University of Prince Mugrin'} · {copy.rights}</span>
          </footer>
        </div>
      </section>
    </main>
  );
};
