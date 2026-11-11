import React, { useState } from 'react';
import type { StudentUser } from '../types/auth';
import { authService, DEMO_STUDENTS } from '../services/authService';
import { User, Lock, Eye, EyeOff, Globe, Loader2, AlertCircle, ArrowLeft } from 'lucide-react';

interface LoginPageProps {
  onLogin: (user: StudentUser) => void;
  language: 'ar' | 'en';
  onLanguageChange: (language: 'ar' | 'en') => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, language: portalLanguage, onLanguageChange }) => {
  const [userId, setUserId] = useState('441019283');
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
    <div className="upm-login" dir={language === 'Arabic' ? 'rtl' : 'ltr'} lang={language === 'Arabic' ? 'ar' : 'en'}>
      <header className="upm-login-header">
        <img src="/branding/upm-logo-white.png" alt="University of Prince Mugrin" />
        <div className="upm-login-brand"><strong>{text('بوابة الطالب', 'Student Portal')}</strong><span>{text('جامعة الأمير مقرن بن عبد العزيز', 'University of Prince Mugrin')}</span></div>
        <button type="button" className="upm-login-lang" onClick={() => setLanguage(language === 'Arabic' ? 'English' : 'Arabic')}><Globe size={13} />{language === 'Arabic' ? 'English' : 'العربية'}</button>
      </header>
      <div className={`upm-login-body ${isArabic ? 'upm-login-rtl' : 'upm-login-ltr'}`}>
        <aside className="upm-login-aside">
          <div className="upm-login-aside-nav">
            <span>{text('القائمة', 'Menu')}</span>
            <span>{text('الرئيسية', 'Home')}</span>
            <span className="selected">{text('التسجيل', 'Registration')}</span>
            <span>{text('الخطة الدراسية', 'Study Plan')}</span>
            <span>{text('السجل الأكاديمي', 'Academic Record')}</span>
            <span>{text('المساعدة', 'Help')}</span>
          </div>
          <div className="upm-login-rail-footer">{text('جامعة الأمير مقرن', 'UPM')}<b>2026–2027</b></div>
        </aside>
        <section className="upm-login-calendar" aria-label={text('معاينة الجدول الأسبوعي', 'Weekly timetable preview')}>
          <div className="upm-login-calendar-head"><span>{text('جدولي الدراسي', 'My timetable')}</span><span>{text('الفصل الدراسي الأول 2026–2027', 'Fall Semester 2026–2027')}</span></div>
          <div className="upm-login-calendar-body">
            <div className="upm-login-calendar-grid" dir={isArabic ? 'rtl' : 'ltr'}>
              <span className="upm-login-day">{text('الوقت', 'Time')}</span>
              {(isArabic ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']).map(day => <span className="upm-login-day" key={day}>{day}</span>)}
              {['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'].map(hour => <React.Fragment key={hour}><span className="upm-login-time">{hour}</span>{Array.from({ length: 5 }, (_, index) => <span key={`${hour}-${index}`} />)}</React.Fragment>)}
            </div>
            <div className="upm-login-welcome"><b>{text('أهلاً بك في بوابة الطالب', 'Welcome to the student portal')}</b><span>{text('سجّل الدخول لعرض جدولك ومقرراتك المتاحة.', 'Sign in to view your timetable and available courses.')}</span></div>
          </div>
        </section>
        <main className="upm-login-main">
          <section className="upm-login-card">
            <div className="upm-login-card-title"><div><span className="upm-kicker">UPM · SIS</span><h2>{text('تسجيل الدخول', 'Sign in')}</h2><p>{text('أدخل بياناتك الجامعية للمتابعة', 'Enter your university account details to continue')}</p></div><span className="upm-login-icon"><Lock size={18} /></span></div>
            {errorMessage && <div className="upm-login-error" role="alert"><AlertCircle size={15} /><span>{errorMessage}</span></div>}
            <form onSubmit={submit}>
              <label htmlFor="upm-user">{text('الرقم الجامعي', 'Student ID')}</label>
              <div className="upm-login-input"><User size={15} /><input id="upm-user" value={userId} onChange={e => setUserId(e.target.value)} placeholder={text('مثال: 441019283', 'e.g. 441019283')} aria-label={text('الرقم الجامعي', 'Student ID')} disabled={isLoading} required /></div>
              <label htmlFor="upm-password">{text('كلمة المرور', 'Password')}</label>
              <div className="upm-login-input"><Lock size={15} /><input id="upm-password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={text('كلمة المرور', 'Password')} aria-label={text('كلمة المرور', 'Password')} disabled={isLoading} required /><button type="button" aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} title={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div>
              <button className="upm-login-submit" type="submit" disabled={isLoading}>{isLoading ? <><Loader2 size={15} className="animate-spin" /> {text('جارٍ تسجيل الدخول', 'Signing in')}</> : <>{text('دخول إلى البوابة', 'Sign in to portal')} <ArrowLeft size={15} /></>}</button>
            </form>
            <div className="upm-demo-title"><span>{text('حسابات تجريبية', 'Demo accounts')}</span><i /></div>
            <div className="upm-demo-list">
              {DEMO_STUDENTS.map((demo, index) => (
                <button type="button" key={demo.id} onClick={() => signInDemo(demo)} disabled={isLoading} className="upm-demo-row">
                  <span className="upm-demo-avatar">{demo.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span>
                  <span className="upm-demo-info"><b>{demo.name}</b><small>{demo.department} · {demo.id}</small></span>
                  <span className="upm-demo-enter">{text(index === 0 ? 'دخول' : 'اختيار', index === 0 ? 'Sign in' : 'Choose')} <ArrowLeft size={12} /></span>
                </button>
              ))}
            </div>
            <p className="upm-login-help">{text('نسيت كلمة المرور؟', 'Forgot your password?')} <button type="button" onClick={() => window.alert('لإعادة تعيين كلمة المرور، يرجى التواصل مع الدعم الفني على helpdesk@upm.edu.sa.')}>{text('تواصل مع الدعم الفني', 'Contact support')}</button></p>
          </section>
        </main>
      </div>
    </div>
  );
};
