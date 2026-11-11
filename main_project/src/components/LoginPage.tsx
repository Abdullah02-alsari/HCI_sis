import { useState } from 'react';
import type { FC } from 'react';
import type { StudentUser } from '../types/auth';
import { authService, DEMO_STUDENTS } from '../services/authService';
import { User, Lock, Eye, EyeOff, Globe, Loader2, AlertCircle, ArrowLeft, GraduationCap, ShieldCheck, Moon, Sun } from 'lucide-react';

interface LoginPageProps {
  onLogin: (user: StudentUser) => void;
  language: 'ar' | 'en';
  onLanguageChange: (language: 'ar' | 'en') => void;
  darkTheme: boolean;
  onToggleDarkTheme: () => void;
}

export const LoginPage: FC<LoginPageProps> = ({
  onLogin,
  language: portalLanguage,
  onLanguageChange,
  darkTheme,
  onToggleDarkTheme,
}) => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const language = portalLanguage === 'ar' ? 'Arabic' : 'English';
  const setLanguage = (next: 'English' | 'Arabic') => onLanguageChange(next === 'Arabic' ? 'ar' : 'en');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isArabic = language === 'Arabic';
  const text = (ar: string, en: string) => isArabic ? ar : en;

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!userId.trim()) { setErrorMessage(text('يرجى إدخال الرقم الجامعي.', 'Please enter your student ID.')); return; }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const user = await authService.login({ emailOrId: userId, password });
      onLogin(user);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : text('تعذر تسجيل الدخول. تحقق من بياناتك.', 'Sign in failed. Check your credentials.'));
    } finally { setIsLoading(false); }
  };

  const signInDemo = async (demo = DEMO_STUDENTS[0]) => {
    setUserId(demo.id);
    setPassword('demopass123');
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const user = await authService.login({ emailOrId: demo.id, password: 'demopass123', department: demo.department });
      onLogin(user);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : text('تعذر تسجيل الدخول.', 'Sign in failed.'));
    } finally { setIsLoading(false); }
  };

  return (
    <div className={`upm-login ${darkTheme ? 'portal-dark' : ''}`} dir={language === 'Arabic' ? 'rtl' : 'ltr'} lang={language === 'Arabic' ? 'ar' : 'en'}>
      <header className="upm-login-header">
        <div className="upm-login-brand">
          <img src="/branding/upm-logo.png" alt="University of Prince Mugrin" />
          <span><strong>{text('جامعة الأمير مقرن بن عبد العزيز', 'University of Prince Mugrin')}</strong><small>{text('بوابة الطالب', 'Student Portal')}</small></span>
        </div>
        <div className="upm-login-header-actions">
          <button type="button" className="upm-login-theme" onClick={onToggleDarkTheme} aria-label={darkTheme ? text('تفعيل المظهر الفاتح', 'Switch to light mode') : text('تفعيل المظهر الداكن', 'Switch to dark mode')}>
            {darkTheme ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            <span>{darkTheme ? text('فاتح', 'Light') : text('داكن', 'Dark')}</span>
          </button>
          <button type="button" className="upm-login-lang" onClick={() => setLanguage(language === 'Arabic' ? 'English' : 'Arabic')}>
            <Globe size={16} />{language === 'Arabic' ? 'English' : 'العربية'}
          </button>
        </div>
      </header>
      <main className={`upm-login-body ${isArabic ? 'upm-login-rtl' : 'upm-login-ltr'}`}>
        <section className="upm-login-brand-panel" aria-label={text('بوابة جامعة الأمير مقرن', 'University of Prince Mugrin student portal')}>
          <div className="upm-login-brand-content">
            <span className="upm-login-seal"><GraduationCap aria-hidden="true" /></span>
            <p className="upm-kicker">{text('خدمات الطالب الإلكترونية', 'STUDENT DIGITAL SERVICES')}</p>
            <h1>{text('مرحباً بعودتك', 'Your university journey, in one place')}</h1>
            <p className="upm-login-brand-copy">
              {text(
                'سجّل الدخول للوصول إلى التسجيل الأكاديمي وخطتك الدراسية وسجلك الجامعي.',
                'Sign in to access registration, your degree plan, and your academic record.'
              )}
            </p>
            <div className="upm-login-term">
              <span>{text('الفصل الدراسي الحالي', 'CURRENT ACADEMIC TERM')}</span>
              <b>{text('الفصل الأول · 2026–2027', 'Fall semester · 2026–2027')}</b>
            </div>
            <div className="upm-login-security"><ShieldCheck aria-hidden="true" /><span>{text('بوابة آمنة لطلاب جامعة الأمير مقرن', 'A secure portal for UPM students')}</span></div>
          </div>
        </section>
        <section className="upm-login-main">
          <div className="upm-login-card">
            <div className="upm-login-card-title">
              <div><span className="upm-kicker">UPM · SIS</span><h2>{text('تسجيل الدخول', 'Sign in to your account')}</h2><p>{text('استخدم بياناتك الجامعية للمتابعة', 'Use your university credentials to continue')}</p></div>
              <span className="upm-login-icon"><Lock size={20} /></span>
            </div>
            {errorMessage && <div className="upm-login-error" role="alert"><AlertCircle size={17} /><span>{errorMessage}</span></div>}
            <form onSubmit={submit}>
              <label htmlFor="upm-user">{text('الرقم الجامعي أو البريد الجامعي', 'Student ID or university email')}</label>
              <div className="upm-login-input"><User size={18} aria-hidden="true" /><input id="upm-user" value={userId} onChange={e => setUserId(e.target.value)} placeholder={text('أدخل رقمك الجامعي أو بريدك', 'Enter your student ID or email')} autoComplete="username" aria-label={text('الرقم الجامعي أو البريد الجامعي', 'Student ID or university email')} disabled={isLoading} required /></div>
              <label htmlFor="upm-password">{text('كلمة المرور', 'Password')}</label>
              <div className="upm-login-input"><Lock size={18} aria-hidden="true" /><input id="upm-password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={text('أدخل كلمة المرور', 'Enter your password')} autoComplete="current-password" aria-label={text('كلمة المرور', 'Password')} disabled={isLoading} required /><button type="button" aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} title={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              <button className="upm-login-submit" type="submit" disabled={isLoading}>{isLoading ? <><Loader2 size={17} className="animate-spin" /> {text('جارٍ تسجيل الدخول', 'Signing in')}</> : <>{text('دخول إلى بوابة الطالب', 'Sign in to student portal')} <ArrowLeft size={17} /></>}</button>
            </form>
            <div className="upm-demo-title"><i /><span>{text('أو جرّب الدخول بحساب تجريبي', 'Or use a demo student account')}</span><i /></div>
            <div className="upm-demo-list">
              {DEMO_STUDENTS.map((demo, index) => (
                <button type="button" key={demo.id} onClick={() => signInDemo(demo)} disabled={isLoading} className="upm-demo-row" aria-label={index === 0 ? `Quick Demo Sign In (${demo.id})` : undefined}>
                  <span className="upm-demo-avatar">{demo.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span>
                  <span className="upm-demo-info"><b>{demo.name}</b><small>{demo.department} · {demo.id}</small></span>
                  <span className="upm-demo-enter">{text('اختيار الحساب', 'Use account')} <ArrowLeft size={15} /></span>
                </button>
              ))}
            </div>
            <p className="upm-login-help">{text('هل نسيت كلمة المرور؟', 'Forgot your password?')} <button type="button" onClick={() => window.alert(text('لإعادة تعيين كلمة المرور، يرجى التواصل مع الدعم الفني على helpdesk@upm.edu.sa.', 'To reset your password, contact the IT helpdesk at helpdesk@upm.edu.sa.'))}>{text('تواصل مع الدعم الفني', 'Contact IT support')}</button></p>
          </div>
          <p className="upm-login-footer">{text('© جامعة الأمير مقرن بن عبد العزيز', '© University of Prince Mugrin')} · 2026–2027</p>
        </section>
      </main>
    </div>
  );
};
