import { TextSizeControl } from './TextSizeControl';
import { useState } from 'react';
import type { FC } from 'react';
import type { StudentUser } from '../types/auth';
import { authService } from '../services/authService';
import { DEMO_PASSWORD } from '../data/demoAccounts';
import { transcriptService } from '../services/transcriptService';
import { readTranscriptFile } from '../services/transcriptFile';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  AlertCircle,
  ArrowLeft,
  GraduationCap,
  ShieldCheck,
  Moon,
  Sun,
  FileText,
  UploadCloud,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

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
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadSuccessInfo, setUploadSuccessInfo] = useState<string | null>(null);
  const [detectedDept, setDetectedDept] = useState<string | null>(null);
  const isArabic = language === 'Arabic';
  const text = (ar: string, en: string) => isArabic ? ar : en;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setErrorMessage(null);
    setUploadSuccessInfo(null);
    try {
      const parsed = await readTranscriptFile(file);
      setUploadedFileName(file.name);
      const studentId = parsed.studentId || userId.trim() || '4310001';
      const dept = parsed.majorCode || detectedDept || (studentId === '4310001' ? 'EE' : 'AI');
      const studentName = parsed.studentName || (studentId === '4310001' ? 'Tariq Al-Mansoor' : undefined);
      setDetectedDept(dept);

      if (parsed.studentId) {
        setUserId(parsed.studentId);
      }

      const studentTrans = transcriptService.applyUploadedTranscript(parsed, studentId, dept, studentName);
      const gpaText = studentTrans.cumulativeGpa ? studentTrans.cumulativeGpa.toFixed(2) : '—';
      const count = studentTrans.totalCreditsEarned;
      const deptName = studentTrans.department;
      const nameText = studentTrans.studentName;

      setUploadSuccessInfo(
        isArabic
          ? `تم استخراج البيانات بنجاح! الطالب: ${nameText} | الرقم: ${studentTrans.studentId} | التخصص: ${deptName} | المعدل: ${gpaText} | الساعات المجتازة: ${count} ساعة`
          : `Extracted successfully! Student: ${nameText} | ID: ${studentTrans.studentId} | Major: ${deptName} | GPA: ${gpaText} | Earned: ${count} credits`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : text('حدث خطأ أثناء قراءة ملف السجل الأكاديمي.', 'Failed to parse transcript file.');
      setErrorMessage(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!userId.trim()) { setErrorMessage(text('يرجى إدخال الرقم الجامعي.', 'Please enter your student ID.')); return; }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const studentId = userId.trim();
      // Look up an uploaded transcript without creating one (a sample record must not count as an upload).
      const savedTrans = transcriptService.findUploadedTranscript(studentId.replace(/@.*$/, '').replace(/^s(?=\d)/i, ''));
      const chosenDept = detectedDept || savedTrans?.department || undefined;
      const user = await authService.login({ emailOrId: userId, password, department: chosenDept, language: portalLanguage });
      onLogin(user);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : text('تعذر تسجيل الدخول. تحقق من بياناتك.', 'Sign in failed. Check your credentials.'));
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
          <TextSizeControl language={portalLanguage} />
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

            {/* Step-by-Step Instructions & Transcript Upload Box */}
            <div className="bg-emerald-50/90 border border-emerald-300/80 rounded-xl p-3.5 text-xs text-slate-800 space-y-2.5 my-3 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-950 text-[13px]">
                <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{text('كيف تستخرج سجلك الأكاديمي الحقيقي (PDF) من الجامعة:', 'How to get your official transcript (PDF) from UPM SIS:')}</span>
              </div>
              
              <ol className="list-decimal list-inside space-y-1 text-slate-700 leading-relaxed font-medium text-[11px]">
                <li>
                  {text('سجّل الدخول إلى بوابة الجامعة الرسمية:', 'Sign in to the official UPM SIS portal:')}{' '}
                  <a href="https://sis.upm.edu.sa/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-800 underline font-bold hover:text-emerald-950">
                    sis.upm.edu.sa <ExternalLink className="w-3 h-3 inline" />
                  </a>
                </li>
                <li>
                  {text('انتقل إلى: ', 'Navigate to: ')}
                  <strong className="text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200">Self Service</strong>
                  {' ➔ '}
                  <strong className="text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200">Academic Records</strong>
                </li>
                <li>
                  {text('اضغط على: ', 'Click on: ')}
                  <strong className="text-emerald-900 bg-emerald-100/90 px-1.5 py-0.5 rounded border border-emerald-300 font-bold">View All Requested Reports</strong>
                  {' '}{text('(لفتح ملف السجل بصيغة PDF)', '(to open your academic record PDF)')}
                </li>
                <li>
                  {text('احفظ ملف الـ PDF ثم ارفعه هنا أدناه:', 'Save the PDF file and upload it in the box below:')}
                </li>
              </ol>

              {/* Upload Input Area */}
              <div className="pt-1">
                <div className="relative border-2 border-dashed border-emerald-400 hover:border-emerald-600 bg-white rounded-lg p-2.5 text-center cursor-pointer transition-colors shadow-2xs">
                  <input
                    type="file"
                    accept=".pdf,.csv,.tsv,.txt"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isUploading}
                    aria-label="Upload transcript file"
                  />
                  {isUploading ? (
                    <div className="flex items-center justify-center gap-2 text-emerald-800 font-semibold py-1">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{text('جارٍ قراءة وفحص ملف السجل...', 'Parsing and verifying transcript...')}</span>
                    </div>
                  ) : uploadedFileName ? (
                    <div className="flex items-center justify-center gap-2 text-emerald-900 font-bold py-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{text(`تم استيراد: ${uploadedFileName}`, `Imported: ${uploadedFileName}`)}</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2 text-slate-700 py-1">
                      <UploadCloud className="w-5 h-5 text-emerald-700" />
                      <span className="font-semibold">{text('اضغط هنا لرفع ملف الـ PDF المسحوب من الجامعة', 'Click here to upload your UPM transcript PDF')}</span>
                    </div>
                  )}
                </div>
                {uploadSuccessInfo && (
                  <div className="mt-2 text-[11px] bg-emerald-100 border border-emerald-300 text-emerald-950 font-medium rounded p-2 flex items-start gap-1.5 leading-normal">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
                    <span>{uploadSuccessInfo}</span>
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={submit}>
              <label htmlFor="upm-user">{text('الرقم الجامعي أو البريد الجامعي', 'Student ID or university email')}</label>
              <div className="upm-login-input"><User size={18} aria-hidden="true" /><input id="upm-user" value={userId} onChange={e => setUserId(e.target.value)} placeholder={text('أدخل رقمك الجامعي أو بريدك', 'Enter your student ID or email')} autoComplete="username" aria-label={text('الرقم الجامعي أو البريد الجامعي', 'Student ID or university email')} disabled={isLoading} required /></div>
              <label htmlFor="upm-password">{text('كلمة المرور', 'Password')}</label>
              <div className="upm-login-input"><Lock size={18} aria-hidden="true" /><input id="upm-password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={text('أدخل كلمة المرور', 'Enter your password')} autoComplete="current-password" aria-label={text('كلمة المرور', 'Password')} disabled={isLoading} required /><button type="button" aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} title={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              <button className="upm-login-submit" type="submit" disabled={isLoading}>{isLoading ? <><Loader2 size={17} className="animate-spin" /> {text('جارٍ تسجيل الدخول', 'Signing in')}</> : <>{text('دخول إلى بوابة الطالب', 'Sign in to student portal')} <ArrowLeft size={17} /></>}</button>
            </form>
            <p className="text-[11px] text-center text-slate-500 mt-2.5">
              {text(`حسابات تجريبية: 4310001 أو 441019283 أو 442005511 أو 443007890 — كلمة المرور ${DEMO_PASSWORD}. أو ارفع سجلك الأكاديمي أعلاه ثم سجّل الدخول برقمك الجامعي.`, `Demo accounts: 4310001, 441019283, 442005511 or 443007890 — password ${DEMO_PASSWORD}. Or upload your transcript above, then sign in with your student ID.`)}
            </p>
            <p className="upm-login-help">{text('هل نسيت كلمة المرور؟', 'Forgot your password?')} <button type="button" onClick={() => window.alert(text('لإعادة تعيين كلمة المرور، يرجى التواصل مع الدعم الفني على helpdesk@upm.edu.sa.', 'To reset your password, contact the IT helpdesk at helpdesk@upm.edu.sa.'))}>{text('تواصل مع الدعم الفني', 'Contact IT support')}</button></p>
          </div>
          <p className="upm-login-footer">{text('© جامعة الأمير مقرن بن عبد العزيز', '© University of Prince Mugrin')} · 2026–2027</p>
        </section>
      </main>
    </div>
  );
};
