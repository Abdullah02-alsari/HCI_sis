import './_redesigned.css';
import React, { useState } from 'react';
import type { StudentUser } from './_auth';
import { authService, DEMO_STUDENTS } from './_demo';
import {
  User, Lock, Eye, EyeOff, Globe, ChevronDown, Loader2, AlertCircle,
  Sparkles, ShieldCheck, ArrowUpRight, BookOpen, CalendarDays,
} from 'lucide-react';

interface LoginPageProps {
  onLogin?: (user: StudentUser) => void;
}

export const Redesigned: React.FC<LoginPageProps> = ({ onLogin = () => {} }) => {
  const [userId, setUserId] = useState('441019283');
  const [password, setPassword] = useState('');
  const [language, setLanguage] = useState<'English' | 'Arabic'>('English');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!userId.trim()) {
      setErrorMessage('Please enter your User ID.');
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
    <main className="upm-login min-h-[100dvh] w-full">
      <section className="login-story" aria-label="University of Prince Mugrin">
        <div className="story-top">
          <img className="story-logo" src="/__mockup/brand/logo-white.png" alt="University of Prince Mugrin" />
          <div className="portal-label"><span className="portal-dot" /> Student information system</div>
        </div>

        <div className="story-content">
          <p className="eyebrow">YOUR ACADEMIC JOURNEY, IN ONE PLACE</p>
          <h1>Make room<br />for what’s <em>next.</em></h1>
          <p className="story-copy">A clear view of your semester — plan your courses, shape your week, and keep your degree moving forward.</p>
          <div className="story-features">
            <div><span className="feature-icon"><CalendarDays /></span><span><strong>Plan your week</strong><small>See your schedule take shape</small></span></div>
            <div><span className="feature-icon"><BookOpen /></span><span><strong>Know your progress</strong><small>Connect today’s courses to your degree</small></span></div>
          </div>
        </div>
        <div className="story-bottom">
          <span><ShieldCheck /> Madinah, Saudi Arabia</span>
          <span>University of Prince Mugrin <b>·</b> 2026–2027</span>
        </div>
        <div className="story-orbit orbit-one" />
        <div className="story-orbit orbit-two" />
        <div className="story-gold-rule" />
      </section>

      <section className="login-panel">
        <div className="login-panel-inner">
          <div className="mobile-brand">
            <img src="/__mockup/brand/logo-color.png" alt="University of Prince Mugrin" />
            <span>Student Information System</span>
          </div>
          <div className="welcome">
            <div className="welcome-kicker">UPM STUDENT PORTAL</div>
            <h2>Welcome back</h2>
            <p>Sign in to continue to your academic workspace.</p>
          </div>

          {errorMessage && (
            <div className="login-error" role="alert">
              <AlertCircle aria-hidden="true" /><span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="upm-user-id">Student ID</label>
              <div className="login-input-wrap">
                <User aria-hidden="true" />
                <input id="upm-user-id" type="text" value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="e.g. 441019283" disabled={isLoading} required autoComplete="username" />
              </div>
            </div>
            <div className="login-field">
              <label htmlFor="upm-password">Password</label>
              <div className="login-input-wrap">
                <Lock aria-hidden="true" />
                <input id="upm-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" disabled={isLoading} required autoComplete="current-password" />
                <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </div>
            <div className="login-field">
              <label htmlFor="upm-language">Language</label>
              <div className="login-input-wrap select-wrap">
                <Globe aria-hidden="true" />
                <select id="upm-language" value={language} onChange={(e) => setLanguage(e.target.value as 'English' | 'Arabic')} disabled={isLoading}>
                  <option value="English">English</option>
                  <option value="Arabic">العربية (Arabic)</option>
                </select>
                <ChevronDown className="select-chevron" aria-hidden="true" />
              </div>
            </div>
            <button type="submit" disabled={isLoading} className="login-submit">
              {isLoading ? <><Loader2 className="spin-icon" /><span>Connecting to UPM SIS…</span></> : <><span>Sign in</span><ArrowUpRight /></>}
            </button>
            <button type="button" onClick={() => handleQuickAutofill()} disabled={isLoading} className="demo-primary">
              <Sparkles /><span>Quick demo sign in</span><small>AI Major</small>
            </button>
          </form>

          <div className="demo-accounts">
            <div className="demo-heading"><span>Explore a student account</span><span>DEMO PROFILES</span></div>
            <div className="demo-list">
              {DEMO_STUDENTS.map((demo) => {
                const transcriptDetails = demo.id === '441019283'
                  ? { credits: 67, gpa: 3.84, level: 5 }
                  : demo.id === '442005511'
                  ? { credits: 52, gpa: 3.91, level: 4 }
                  : { credits: 35, gpa: 3.68, level: 3 };
                return (
                  <button key={demo.id} type="button" onClick={() => handleQuickAutofill(demo)} className="demo-account" title={`Sign in as ${demo.name} (${demo.program})`}>
                    <span className="demo-avatar">{demo.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}</span>
                    <span className="demo-person">
                      <strong>{demo.name}</strong>
                      <small>{demo.id} · {demo.department} · Level {transcriptDetails.level}</small>
                    </span>
                    <span className="demo-gpa"><strong>{transcriptDetails.gpa.toFixed(2)} GPA</strong><small>{transcriptDetails.credits} credits completed</small></span>
                    <ArrowUpRight className="demo-arrow" />
                  </button>
                );
              })}
            </div>
            <p className="demo-note">Transcript and completed courses load automatically after sign-in.</p>
          </div>

          <footer className="login-footer">
            <div className="footer-links">
              <button type="button" onClick={() => alert('For password resets, please contact the UPM IT Service Desk at helpdesk@upm.edu.sa.')}>Forgot password?</button>
              <a href="https://upm.edu.sa" target="_blank" rel="noopener noreferrer">Support center</a>
              <a href="https://upm.edu.sa" target="_blank" rel="noopener noreferrer">LMS</a>
              <a href="https://upm.edu.sa" target="_blank" rel="noopener noreferrer">CSM Portal</a>
            </div>
            <div className="social-links" aria-label="University social media">
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" title="Facebook">Facebook</a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" title="Twitter / X">X</a>
              <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" title="YouTube">YouTube</a>
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" title="Instagram">Instagram</a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" title="LinkedIn">LinkedIn</a>
            </div>
            <span>© 2026 University of Prince Mugrin</span>
          </footer>
        </div>
      </section>
    </main>
  );
};
