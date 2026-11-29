import React from 'react';
import { Mic, Radio, Sparkles, Bot } from 'lucide-react';

interface VoiceControlTriggerProps {
  isListening: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onToggleListening?: (e: React.MouseEvent) => void;
  language: 'ar' | 'en';
  hasActiveAction?: boolean;
}

export const VoiceControlTrigger: React.FC<VoiceControlTriggerProps> = ({
  isListening,
  isOpen,
  onToggleOpen,
  onToggleListening,
  language,
  hasActiveAction,
}) => {
  const isAr = language === 'ar';

  const handleClick = (e: React.MouseEvent) => {
    if (onToggleListening && isOpen) {
      onToggleListening(e);
    } else {
      onToggleOpen();
    }
  };

  return (
    <div
      className={`hidden md:flex fixed z-40 transition-all duration-300 bottom-6 ${
        isAr ? 'left-6' : 'right-6'
      } items-center gap-3 group select-none`}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Expanded status pill with Avatar Persona identity */}
      <div
        onClick={onToggleOpen}
        className={`cursor-pointer hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-full shadow-xl border backdrop-blur-md transition-all text-xs font-semibold ${
          isListening
            ? 'bg-rose-950/90 text-rose-100 border-rose-500 animate-pulse'
            : isOpen
            ? 'bg-emerald-950/90 text-emerald-100 border-emerald-500'
            : 'bg-slate-900/90 text-slate-200 border-slate-700/80 hover:bg-slate-800 hover:border-emerald-500/50'
        }`}
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            isListening
              ? 'bg-rose-400 animate-ping'
              : isOpen
              ? 'bg-emerald-400'
              : 'bg-teal-400'
          }`}
        />
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="text-white font-bold">
              {isAr ? 'الروبوت الأكاديمي زياد' : 'Robot Zaid'}
            </span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 font-normal">
              {isAr ? 'روبوت ذكي' : 'AI Mascot'}
            </span>
          </div>
          <span className="text-[10px] text-slate-400">
            {isListening
              ? isAr
                ? 'جاري الاستماع لصوتك...'
                : 'Listening to your voice...'
              : isAr
              ? 'انقر للتحدث أو إدارة المقررات'
              : 'Click to speak or manage courses'}
          </span>
        </div>
        <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white/10 rounded text-slate-300 border border-white/10">
          Alt+V
        </kbd>
      </div>

      {/* Main floating circular avatar & microphone button */}
      <button
        type="button"
        onClick={handleClick}
        aria-label={isAr ? 'تشغيل الروبوت الذكي زياد' : 'Toggle AI Robot Zaid'}
        title={isAr ? 'الروبوت الذكي زياد (Alt+V)' : 'AI Robot Zaid (Alt+V)'}
        className={`relative flex items-center justify-center w-16 h-16 rounded-full shadow-2xl transition-all transform hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus:ring-4 ${
          isListening
            ? 'bg-gradient-to-tr from-rose-600 to-red-500 text-white ring-rose-300/50 shadow-rose-500/40 animate-pulse'
            : isOpen
            ? 'bg-gradient-to-tr from-cyan-600 to-blue-600 text-white ring-cyan-300/50 shadow-cyan-500/40'
            : 'bg-gradient-to-tr from-[#00a69c] to-[#04608c] text-white hover:shadow-cyan-500/30 ring-teal-400/30'
        }`}
      >
        {/* Glowing pulse rings when mic is active */}
        {isListening && (
          <>
            <span className="absolute inset-0 rounded-full bg-rose-500 opacity-75 animate-ping" />
            <span className="absolute -inset-1 rounded-full bg-rose-400 opacity-40 animate-pulse" />
          </>
        )}

        {/* Character Icon / Mic visual */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          {isListening ? (
            <Radio className="w-6 h-6 animate-spin" />
          ) : isOpen ? (
            <Sparkles className="w-6 h-6 text-cyan-200" />
          ) : (
            <div className="flex flex-col items-center">
              <Bot className="w-5 h-5 mb-0.5 text-cyan-100" />
              <Mic className="w-3.5 h-3.5 text-cyan-200" />
            </div>
          )}
        </div>

        {/* Action badge indicator */}
        {hasActiveAction && !isListening && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-400 border-2 border-slate-900 rounded-full" />
        )}
      </button>
    </div>
  );
};
