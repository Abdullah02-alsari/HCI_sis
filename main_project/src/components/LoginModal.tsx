import React, { useState } from 'react';
import type { StudentUser } from '../types/auth';
import { authService, DEMO_STUDENTS } from '../services/authService';
import {
  GraduationCap,
  X,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  UserCheck,
  ShieldCheck,
  Sparkles,
  ChevronDown,
} from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: StudentUser) => void;
  currentUser: StudentUser | null;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  currentUser,
}) => {
  const [emailOrId, setEmailOrId] = useState(currentUser?.email || '');
  const [department, setDepartment] = useState(currentUser?.department || 'AI');
  const [password, setPassword] = useState('••••••••');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!emailOrId.trim()) {
      setErrorMessage('Please enter your student ID or email.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const user = await authService.login({ emailOrId, password, department });
      setIsLoading(false);
      onLoginSuccess(user);
      onClose();
    } catch (err: unknown) {
      setIsLoading(false);
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to sign in. Please verify your credentials.');
      }
    }
  };

  const handleSelectDemo = async (demo: StudentUser) => {
    setEmailOrId(demo.email);
    setDepartment(demo.department);
    setPassword('demopass123');
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const user = await authService.login({ emailOrId: demo.email, password: 'demopass123', department: demo.department });
      setIsLoading(false);
      onLoginSuccess(user);
      onClose();
    } catch (err: unknown) {
      setIsLoading(false);
      if (err instanceof Error) {
        setErrorMessage(err.message);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        {/* Institutional Top Header */}
        <div className="bg-slate-900 text-white px-6 py-5 border-b border-slate-800 relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-inner">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-white tracking-tight m-0">
                  UPM Student Portal
                </h3>
                <span className="text-[9px] bg-emerald-500/20 text-emerald-300 font-bold px-1.5 py-0.2 rounded border border-emerald-500/30">
                  SIS SSO
                </span>
              </div>
              <p className="text-xs text-slate-400 m-0 mt-0.5">
                University of Prince Mugrin • Single Sign-On
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="absolute top-4 right-4 text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[80vh]">
          {/* Error notice */}
          {errorMessage && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2.5 text-xs text-red-800 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Student ID or Email input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 tracking-wide">
                Student ID or University Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={emailOrId}
                  onChange={(e) => setEmailOrId(e.target.value)}
                  placeholder="e.g. 441019283 or s441019283@upm.edu.sa"
                  disabled={isLoading}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden transition-all bg-slate-50 focus:bg-white"
                  required
                />
              </div>
              <span className="text-[10px] text-slate-500 block">
                Enter your university student ID or official university email.
              </span>
            </div>

            {/* Academic Major / التخصص الأكاديمي */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 tracking-wide">
                Academic Major / التخصص الأكاديمي
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <GraduationCap className="w-4 h-4 text-emerald-600" />
                </div>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  disabled={isLoading}
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden transition-all bg-slate-50 focus:bg-white text-slate-800 cursor-pointer font-medium appearance-none"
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

            {/* Password input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 tracking-wide">
                  Password
                </label>
                <span className="text-[10px] text-slate-400 italic">
                  (Demo accepts any password)
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  disabled={isLoading}
                  className="w-full pl-9 pr-9 py-2 text-xs rounded-lg border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden transition-all bg-slate-50 focus:bg-white"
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

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white py-2.5 px-4 rounded-lg font-bold text-xs shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4" />
                  <span>Sign In to SIS Portal</span>
                </>
              )}
            </button>
          </form>

          {/* Quick 1-Click Demo Profiles */}
          <div className="pt-2 border-t border-slate-200">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>1-Click Demo Profiles (Testing):</span>
            </div>

            <div className="space-y-1.5">
              {DEMO_STUDENTS.map((demo) => {
                const isCurrent = currentUser?.id === demo.id;
                const transcriptDetails = demo.id === '441019283'
                  ? { credits: 67, gpa: 3.84, level: 5 }
                  : demo.id === '442005511'
                  ? { credits: 52, gpa: 3.91, level: 4 }
                  : { credits: 35, gpa: 3.68, level: 3 };

                return (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => handleSelectDemo(demo)}
                    disabled={isLoading}
                    className={`w-full text-left p-2.5 rounded-lg border transition-all flex items-center justify-between gap-3 text-xs cursor-pointer ${
                      isCurrent
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {demo.name}{' '}
                        <span className="text-[10px] font-mono text-slate-500 font-normal">
                          ({demo.id})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
                        <span>{demo.department} Major</span>
                        <span>•</span>
                        <span className="font-mono text-amber-800 font-bold bg-amber-100/80 px-1 rounded">
                          GPA {transcriptDetails.gpa.toFixed(2)}
                        </span>
                        <span>•</span>
                        <span className="text-emerald-700 font-semibold">
                          {transcriptDetails.credits} Cr Completed
                        </span>
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="text-[10px] bg-emerald-600 text-white font-bold px-2 py-0.5 rounded-full shrink-0">
                        Active
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 hover:text-emerald-700 font-semibold underline shrink-0">
                        Switch
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 text-center flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>UPM Academic Security • Encrypted Session SSO</span>
        </div>
      </div>
    </div>
  );
};