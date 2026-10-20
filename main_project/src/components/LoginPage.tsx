import React, { useState } from 'react';
import type { StudentUser } from '../types/auth';
import { authService, DEMO_STUDENTS } from '../services/authService';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Globe,
  ChevronDown,
  Loader2,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';

interface LoginPageProps {
  onLogin: (user: StudentUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [userId, setUserId] = useState('441019283');
  const [department, setDepartment] = useState('AI');
  const [password, setPassword] = useState('••••••••');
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
      const user = await authService.login({ emailOrId: userId, password, department });
      setIsLoading(false);
      onLogin(user);
    } catch (err: unknown) {
      setIsLoading(false);
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to sign in. Please verify your User ID and password.');
      }
    }
  };

  const handleQuickAutofill = async (demo = DEMO_STUDENTS[0]) => {
    setUserId(demo.id);
    setDepartment(demo.department);
    setPassword('demopass123');
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const user = await authService.login({ emailOrId: demo.id, password: 'demopass123', department: demo.department });
      setIsLoading(false);
      onLogin(user);
    } catch (err: unknown) {
      setIsLoading(false);
      if (err instanceof Error) {
        setErrorMessage(err.message);
      }
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#072538] font-sans selection:bg-cyan-500 selection:text-white">
      {/* ========================================================================= */}
      {/* LEFT HERO BANNER (Approx 75% width on desktop)                            */}
      {/* Deep ocean-blue gradient with curved geometry & futuristic tech visual   */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-[72%] xl:w-[75%] relative flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden bg-gradient-to-br from-[#0e3d59] via-[#092c42] to-[#072538] text-white select-none min-h-[480px] lg:min-h-screen">
        {/* Soft curved geometric wave overlays */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <svg className="w-full h-full object-cover" viewBox="0 0 1440 900" fill="none" preserveAspectRatio="none">
            <path
              d="M-100 200 C300 100, 600 350, 1100 180 C1300 110, 1500 250, 1600 200 L1600 900 L-100 900 Z"
              fill="url(#waveGrad1)"
            />
            <path
              d="M-100 450 C400 300, 700 600, 1200 400 C1400 320, 1500 500, 1600 460 L1600 900 L-100 900 Z"
              fill="url(#waveGrad2)"
            />
            <defs>
              <linearGradient id="waveGrad1" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#0369a1" stopOpacity="0.05" />
              </linearGradient>
              <linearGradient id="waveGrad2" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#0e3d59" stopOpacity="0.1" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Ambient radial glow points */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 left-1/3 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* --- Top Header Row across Hero --- */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          {/* Top-Left: University Logo Mark & Dual-Language Institution Text */}
          <div className="flex items-center gap-3.5">
            {/* UPM Golden Crest Seal */}
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 p-0.5 shadow-lg shadow-amber-900/30 flex items-center justify-center shrink-0">
              <div className="w-full h-full rounded-[10px] bg-[#0c2e44] flex items-center justify-center border border-amber-300/40">
                <div className="relative flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-amber-400 rounded-full flex items-center justify-center">
                    <div className="w-2.5 h-2.5 bg-amber-400 rotate-45" />
                  </div>
                </div>
              </div>
            </div>

            {/* Institution Typography */}
            <div>
              <div className="text-base sm:text-lg font-bold text-white tracking-normal font-serif leading-tight">
                جامعة الأمير مقرن بن عبد العزيز
              </div>
              <div className="text-[11px] sm:text-xs text-cyan-200 tracking-wider font-semibold uppercase">
                University of Prince Mugrin
              </div>
            </div>
          </div>

          {/* Top-Right: Prominent Dual-Language Portal Title */}
          <div className="text-left sm:text-right border-l sm:border-l-0 sm:border-r-2 border-cyan-400/40 pl-3 sm:pl-0 sm:pr-4">
            <div className="text-xs sm:text-sm font-semibold tracking-widest text-cyan-300 uppercase">
              Student Information System
            </div>
            <div className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-normal leading-tight font-serif mt-0.5 drop-shadow-sm">
              نظام معلومات الطالب
            </div>
          </div>
        </div>

        {/* --- Center: Futuristic Laptop & Cyber Portal Motif --- */}
        <div className="relative z-10 my-8 lg:my-auto flex flex-col items-center justify-center py-6">
          <div className="w-full max-w-xl relative flex items-center justify-center">
            {/* Holographic Glowing Base */}
            <div className="absolute -bottom-6 w-3/4 h-12 bg-cyan-400/20 rounded-full blur-2xl" />

            {/* Stylized Laptop Illustration with Digital Cyber Hologram */}
            <svg
              viewBox="0 0 640 420"
              className="w-full h-auto max-h-[340px] drop-shadow-2xl"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Laptop Screen Body */}
              <rect x="90" y="30" width="460" height="280" rx="14" fill="#0b1e2d" stroke="#1e4968" strokeWidth="3" />
              <rect x="106" y="46" width="428" height="248" rx="8" fill="#061522" />

              {/* Digital Screen Content */}
              {/* Screen Top Bar */}
              <rect x="106" y="46" width="428" height="24" fill="#0a2538" />
              <circle cx="122" cy="58" r="4" fill="#ef4444" opacity="0.8" />
              <circle cx="134" cy="58" r="4" fill="#f59e0b" opacity="0.8" />
              <circle cx="146" cy="58" r="4" fill="#10b981" opacity="0.8" />
              <text x="320" y="62" fill="#38bdf8" fontSize="10" fontFamily="monospace" textAnchor="middle" letterSpacing="2">
                UPM SIS SECURE ACCESS GATEWAY
              </text>

              {/* Screen Cyber Grid Background */}
              <path
                d="M106 110 H534 M106 160 H534 M106 210 H534 M106 260 H534 M180 70 V294 M260 70 V294 M340 70 V294 M420 70 V294 M500 70 V294"
                stroke="#143e5e"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.6"
              />

              {/* Central Glowing Biometric/Shield Card on Screen */}
              <rect
                x="230"
                y="95"
                width="180"
                height="160"
                rx="10"
                fill="#0d2b3e"
                stroke="#38bdf8"
                strokeWidth="1.5"
                opacity="0.95"
              />
              <circle cx="320" cy="145" r="26" fill="#072030" stroke="#06b6d4" strokeWidth="2" />
              <path
                d="M312 145 L318 151 L330 137"
                stroke="#34d399"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              <text x="320" y="190" fill="#ffffff" fontSize="11" fontWeight="bold" textAnchor="middle">
                IDENTITY VERIFIED
              </text>
              <text x="320" y="206" fill="#94a3b8" fontSize="8.5" fontFamily="monospace" textAnchor="middle">
                FALL SEMESTER 2026-2027
              </text>

              {/* Left Live Status Indicators on Screen */}
              <rect x="122" y="105" width="85" height="42" rx="6" fill="#0d2537" stroke="#1d4d70" strokeWidth="1" />
              <circle cx="134" cy="120" r="3" fill="#10b981" />
              <text x="144" y="123" fill="#e2e8f0" fontSize="8" fontWeight="bold">COURSE MATRIX</text>
              <text x="134" y="138" fill="#38bdf8" fontSize="7.5" fontFamily="monospace">SYNCED ACTIVE</text>

              <rect x="122" y="160" width="85" height="42" rx="6" fill="#0d2537" stroke="#1d4d70" strokeWidth="1" />
              <circle cx="134" cy="175" r="3" fill="#38bdf8" />
              <text x="144" y="178" fill="#e2e8f0" fontSize="8" fontWeight="bold">SECURITY TLS</text>
              <text x="134" y="193" fill="#a7f3d0" fontSize="7.5" fontFamily="monospace">AES 256-BIT</text>

              {/* Right Schedule Stream on Screen */}
              <rect x="430" y="105" width="90" height="42" rx="6" fill="#0d2537" stroke="#1d4d70" strokeWidth="1" />
              <text x="440" y="122" fill="#facc15" fontSize="8" fontWeight="bold">TIMETABLE</text>
              <text x="440" y="137" fill="#cbd5e1" fontSize="7.5" fontFamily="monospace">08:00 - 21:00</text>

              <rect x="430" y="160" width="90" height="42" rx="6" fill="#0d2537" stroke="#1d4d70" strokeWidth="1" />
              <text x="440" y="177" fill="#a78bfa" fontSize="8" fontWeight="bold">MAX CREDITS</text>
              <text x="440" y="192" fill="#cbd5e1" fontSize="7.5" fontFamily="monospace">18 CR / TERM</text>

              {/* Laptop Keyboard Base & Hinge */}
              <path d="M40 310 L600 310 L560 380 L80 380 Z" fill="#0d2232" stroke="#1e4968" strokeWidth="2" />
              {/* Trackpad */}
              <rect x="270" y="340" width="100" height="30" rx="4" fill="#081824" stroke="#193b54" strokeWidth="1" />
              {/* Keyboard Keys Glow Area */}
              <path d="M90 316 L550 316 L530 335 L110 335 Z" fill="#071b29" stroke="#1d4e73" strokeWidth="1" />
              {/* Keyboard key notches */}
              <path
                d="M130 326 H510 M170 316 V335 M220 316 V335 M270 316 V335 M320 316 V335 M370 316 V335 M420 316 V335 M470 316 V335"
                stroke="#38bdf8"
                strokeWidth="1"
                opacity="0.4"
              />
              {/* Front Lip */}
              <rect x="80" y="378" width="480" height="6" rx="2" fill="#14344c" />
            </svg>
          </div>

          <div className="mt-4 text-center max-w-lg">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Smart Institutional Registration Portal
            </h2>
            <p className="text-xs sm:text-sm text-cyan-200/80 mt-1 leading-relaxed">
              Empowering UPM students with real-time schedule conflict intelligence, live credit
              tracking, and instant course registration.
            </p>
          </div>
        </div>

        {/* --- Bottom Row: Institutional Footnote --- */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-cyan-500/20 text-[11px] text-cyan-200/70">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Madinah Munawwarah • Kingdom of Saudi Arabia</span>
          </div>
          <div>
            <span>Official University Student Information Portal • v4.2</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RIGHT SIGN-IN FORM (Approx 25% width on desktop)                          */}
      {/* Clean white background, full height-aligned, official UPM emblem & links  */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-[28%] xl:w-[25%] min-h-screen bg-white flex flex-col justify-between p-6 sm:p-8 lg:p-10 shadow-2xl z-20 border-l border-slate-200">
        <div>
          {/* Top: Official UPM Seal/Emblem */}
          <div className="flex flex-col items-center text-center pt-2">
            {/* Circular University Emblem */}
            <div className="w-20 h-20 rounded-full p-1 bg-gradient-to-tr from-amber-500 via-amber-300 to-amber-600 shadow-md flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-[#16325c] flex flex-col items-center justify-center p-1 text-center border border-amber-300">
                <div className="w-8 h-8 rounded-full border border-amber-300/80 flex items-center justify-center">
                  <span className="text-amber-400 font-bold text-xs font-serif">UPM</span>
                </div>
                <span className="text-[7px] text-amber-200 font-bold uppercase tracking-tighter mt-0.5">
                  EST. 2017
                </span>
              </div>
            </div>

            <div className="mt-2.5">
              <h1 className="text-xs font-bold text-slate-800 tracking-wide font-serif">
                جامعة الأمير مقرن بن عبد العزيز
              </h1>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                University of Prince Mugrin
              </p>
            </div>
          </div>

          {/* Form Header */}
          <div className="mt-7 text-left">
            <h2 className="text-xl font-bold text-[#16325c] tracking-tight">
              Please Sign In
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              To enter in your account
            </p>
          </div>

          {/* Error Message Alert */}
          {errorMessage && (
            <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3 flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form Inputs */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* User ID Field */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                User ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="e.g. 4211780 or 441019283"
                  disabled={isLoading}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded border border-slate-300 focus:border-[#16325c] focus:ring-1 focus:ring-[#16325c] outline-hidden transition-colors bg-white font-mono"
                  required
                />
              </div>
            </div>

            {/* Academic Major / التخصص الأكاديمي */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>Academic Major / التخصص الأكاديمي</span>
                <span className="text-[10px] text-emerald-700 font-semibold font-sans">Official Study Plan</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <GraduationCap className="w-4 h-4 text-emerald-600" />
                </div>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  disabled={isLoading}
                  className="w-full pl-9 pr-8 py-2 text-xs rounded border border-slate-300 focus:border-[#16325c] focus:ring-1 focus:ring-[#16325c] outline-hidden appearance-none bg-white text-slate-800 cursor-pointer font-medium"
                >
                  <option value="AI">B.S. in Artificial Intelligence (الذكاء الاصطناعي)</option>
                  <option value="SE">B.S. in Software Engineering (هندسة البرمجيات)</option>
                  <option value="FC">B.S. in Cyber Security & Forensic Computing (الأمن السيبراني)</option>
                  <option value="CS">B.S. in Computer Science (علوم الحاسب)</option>
                  <option value="CE">B.S. in Civil Engineering (الهندسة المدنية)</option>
                  <option value="EE">B.S. in Electrical Engineering (الهندسة الكهربائية)</option>
                  <option value="AE">B.S. in Architectural Engineering (الهندسة المعمارية)</option>
                  <option value="BSA">B.S. in Business Analytics (تحليل الأعمال)</option>
                  <option value="IHM">B.S. in International Hospitality Management (إدارة الضيافة)</option>
                  <option value="INTD">B.S. in Interior Design Engineering (التصميم الداخلي)</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-400">
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  disabled={isLoading}
                  className="w-full pl-9 pr-9 py-2 text-xs rounded border border-slate-300 focus:border-[#16325c] focus:ring-1 focus:ring-[#16325c] outline-hidden transition-colors bg-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Select Language Dropdown */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                Select a Language
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Globe className="w-4 h-4" />
                </div>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'English' | 'Arabic')}
                  disabled={isLoading}
                  className="w-full pl-9 pr-8 py-2 text-xs rounded border border-slate-300 focus:border-[#16325c] focus:ring-1 focus:ring-[#16325c] outline-hidden appearance-none bg-white text-slate-800 cursor-pointer"
                >
                  <option value="English">English</option>
                  <option value="Arabic">العربية (Arabic)</option>
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-400">
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Sign In Action Button (Classic Dark Navy #16325c) */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#16325c] hover:bg-[#0f2342] active:bg-[#0b1b33] text-white py-2.5 px-4 rounded font-bold text-xs tracking-wide shadow-sm hover:shadow transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-3"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>

            {/* Informative Hint */}
            <div className="text-[11px] text-slate-600 bg-emerald-50/70 border border-emerald-200 rounded p-2 text-center leading-relaxed">
              ✨ <span className="font-bold text-emerald-800">تنبيه:</span> عند تسجيل الدخول، ستفتح لك نافذة تحديد المقررات المجتازة لتحديث سجلك الأكاديمي وفتح المقررات المتاحة.
            </div>

            {/* Quick Demo Autofill Button for 1-Click Testing */}
            <button
              type="button"
              onClick={() => handleQuickAutofill()}
              disabled={isLoading}
              className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 py-2 px-3 rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              title="Autofill and sign in with demo student account"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Quick Demo Sign In (441019283)</span>
            </button>
          </form>

          {/* Switch Demo Student Options with Transcripts */}
          <div className="mt-4 pt-3 border-t border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
              Select Student Account (With Transcripts):
            </span>
            <div className="space-y-1.5">
              {DEMO_STUDENTS.map((demo) => {
                const transcriptDetails = demo.id === '441019283'
                  ? { credits: 67, gpa: 3.84, level: 5 }
                  : demo.id === '442005511'
                  ? { credits: 52, gpa: 3.91, level: 4 }
                  : { credits: 35, gpa: 3.68, level: 3 };

                return (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => handleQuickAutofill(demo)}
                    className="w-full text-left p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 cursor-pointer transition-all flex items-center justify-between gap-2"
                    title={`Sign in as ${demo.name} (${demo.program})`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-xs truncate">
                        {demo.name}{' '}
                        <span className="font-mono text-[10px] text-slate-500 font-normal">
                          ({demo.id})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {demo.department} Major · Level {transcriptDetails.level}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                        GPA {transcriptDetails.gpa.toFixed(2)}
                      </span>
                      <div className="text-[9px] text-emerald-700 font-semibold mt-0.5">
                        {transcriptDetails.credits} Cr Completed
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-400 mt-2 text-center">
              Student transcript and passed courses load automatically upon sign-in.
            </p>
          </div>
        </div>

        {/* Bottom Section: Footer Links & Social Media Strip */}
        <div className="pt-6 border-t border-slate-200 mt-6 space-y-4">
          {/* Footer Links (Red & Navy SIS Font) */}
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-center">
            <button
              type="button"
              onClick={() => alert('For password resets, please contact the UPM IT Service Desk at helpdesk@upm.edu.sa.')}
              className="text-[#d32f2f] hover:underline font-semibold cursor-pointer"
            >
              Forgot Password?
            </button>
            <span className="text-slate-300">•</span>
            <a
              href="https://upm.edu.sa"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#16325c] hover:underline font-semibold"
            >
              Support Center!
            </a>
            <span className="text-slate-300">•</span>
            <a
              href="https://upm.edu.sa"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#16325c] hover:underline font-semibold"
            >
              LMS
            </a>
            <span className="text-slate-300">•</span>
            <a
              href="https://upm.edu.sa"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#16325c] hover:underline font-semibold"
            >
              CSM Portal
            </a>
          </div>

          {/* Social Media Icon Strip */}
          <div className="flex items-center justify-center gap-3 text-slate-500">
            {/* Facebook */}
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-[#1877f2] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Facebook"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>

            {/* Twitter / X */}
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-black hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Twitter / X"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>

            {/* YouTube */}
            <a
              href="https://youtube.com"
              target="_blank"
              rel="noopener noreferrer"
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-[#ff0000] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="YouTube"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </a>

            {/* Instagram */}
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-[#e1306c] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Instagram"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </a>

            {/* LinkedIn */}
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-[#0a66c2] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="LinkedIn"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
              </svg>
            </a>
          </div>

          <div className="text-center text-[10px] text-slate-400">
            © 2026 University of Prince Mugrin. All Rights Reserved.
          </div>
        </div>
      </div>
    </div>
  );
};