import React, { useState, useEffect, useRef } from 'react';
import type { AvatarState } from '../types/avatar';
import type { AcademicMaterial, SubjectSummary, VoiceActionResult } from '../types/voiceAgent';
import { InteractiveAiAvatar } from './InteractiveAiAvatar';
import { voiceService } from '../services/voiceService';
import { voiceAgentEngine, type VoiceAgentAppContext } from '../services/voiceAgentEngine';
import { academicMaterialsService } from '../services/academicMaterialsService';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Maximize2,
  Minimize2,
  Sparkles,
  Download,
  FileText,
  Search,
  CheckCircle2,
  Radio,
  Send,
  Languages,
  BookOpen,
  ChevronRight,
  GraduationCap,
  Building2,
  ExternalLink,
} from 'lucide-react';
import { UniversityServicesHub } from './UniversityServicesHub';
import type { UpmProcedureGuide, GeneratedDraft, AssistanceLevel } from '../types/universityServices';

interface AiCharacterStudioProps {
  isOpen: boolean;
  onClose: () => void;
  appContext: VoiceAgentAppContext;
  language: 'ar' | 'en';
}

interface MessageHistoryItem {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  lang: 'ar' | 'en';
  badge?: { label: string; icon?: string; type?: 'success' | 'info' | 'warning' };
  downloadMaterial?: AcademicMaterial;
  procedureGuide?: UpmProcedureGuide;
  generatedDraft?: GeneratedDraft;
  portalUrl?: string;
  assistanceLevel?: AssistanceLevel;
  timestamp: string;
}

export const AiCharacterStudio: React.FC<AiCharacterStudioProps> = ({
  isOpen,
  onClose,
  appContext,
  language,
}) => {
  const isAr = language === 'ar';

  // Avatar and Stage Presentation
  const [avatarState, setAvatarState] = useState<AvatarState>('idle');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const studioContainerRef = useRef<HTMLDivElement>(null);
  const [isVoiceMuted, setIsVoiceMuted] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'university_hub' | 'materials' | 'subjects'>('chat');

  // Interaction State
  const [isListening, setIsListening] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastSubtitle, setLastSubtitle] = useState('');

  // Academic Catalog Data
  const [subjectsList, setSubjectsList] = useState<SubjectSummary[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [materialsSearch, setMaterialsSearch] = useState('');
  const [availableMaterials, setAvailableMaterials] = useState<AcademicMaterial[]>([]);

  // Conversation history
  const [messages, setMessages] = useState<MessageHistoryItem[]>([
    {
      id: 'welcome-1',
      sender: 'agent',
      text: isAr
        ? 'مرحباً بك! أنا الروبوت الأكاديمي زياد، المساعد الذكي لموقع جامعة الأمير مقرن. كيف يمكنني مساعدتك اليوم؟ يمكنك سؤالي عن المواد، تحميل التوصيفات، أو إرشادك في أي إجراء جامعي.'
        : 'Welcome! I am Robot Zaid, your AI academic assistant for Prince Mugrin University. How can I help you today? You can ask me to find materials, download syllabi, or guide you through procedures.',
      lang: isAr ? 'ar' : 'en',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimTranscript]);

  // Load dynamically discovered subjects and materials on mount
  useEffect(() => {
    if (isOpen) {
      setSubjectsList(academicMaterialsService.getAllSubjects());
      setAvailableMaterials(academicMaterialsService.searchMaterials(''));
    }
  }, [isOpen]);

  // Update initial welcome message if language changes
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome-1') {
        return [
          {
            id: 'welcome-1',
            sender: 'agent',
            text: isAr
              ? 'مرحباً بك! أنا الروبوت الأكاديمي زياد. كيف يمكنني مساعدتك في الإجراءات الجامعية أو تحميل المناهج اليوم؟'
              : 'Welcome! I am Robot Zaid. How can I assist you with university procedures or downloading materials today?',
            lang: isAr ? 'ar' : 'en',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      }
      return prev;
    });
  }, [isAr]);

  // Stop speech synthesis & listening when studio closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      voiceService.stopSpeaking();
      voiceService.stopListening();
      setIsListening(false);
      setAvatarState('idle');
    }
  }, [isOpen]);

  // Restart speech recognition automatically if language changes while actively listening
  useEffect(() => {
    if (isListening) {
      voiceService.stopListening();
      startVoiceListening(language);
    }
  }, [language]);

  // Handle Fullscreen synchronization and Esc key recovery
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (studioContainerRef.current?.requestFullscreen) {
          await studioContainerRef.current.requestFullscreen();
        } else if ((studioContainerRef.current as any)?.webkitRequestFullscreen) {
          await (studioContainerRef.current as any).webkitRequestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any)?.webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      // Graceful fallback to pure CSS full-window mode if Fullscreen API is restricted
      setIsFullscreen((prev) => !prev);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const startVoiceListening = (targetLang: 'ar' | 'en') => {
    setAvatarState('listening');
    const started = voiceService.startListening({
      language: targetLang,
      continuous,
      onStart: () => {
        setIsListening(true);
        setAvatarState('listening');
      },
      onEnd: () => {
        if (!continuous) {
          setIsListening(false);
          setAvatarState((curr) => (curr === 'listening' ? 'idle' : curr));
        }
      },
      onInterimResult: (text) => {
        setInterimTranscript(text);
        setAvatarState('listening');
      },
      onFinalResult: (text) => {
        setInterimTranscript('');
        handleExecuteCommand(text);
      },
      onError: (errEn, errAr) => {
        setIsListening(false);
        setAvatarState('error');
        appContext.showToast(isAr ? errAr || errEn : errEn, 'error');
        setTimeout(() => setAvatarState('idle'), 3000);
      },
    });

    if (!started && !voiceService.isSupported()) {
      appContext.showToast(
        isAr
          ? 'المتصفح لا يدعم التعرف الصوتي المباشر. يمكنك استخدام مربع الكتابة بالأسفل.'
          : 'Web Speech API is not supported in this browser. Please use the text input below.',
        'info'
      );
      setAvatarState('idle');
    }
  };

  // Execute an academic command through VoiceAgentEngine
  const handleExecuteCommand = async (commandText: string) => {
    const trimmed = commandText.trim();
    if (!trimmed) return;

    // Immediately interrupt any ongoing speech so new interaction is responsive
    voiceService.stopSpeaking();

    // Add user message to history
    const userDetectedLang = voiceService.detectLanguage(trimmed);
    const userMsg: MessageHistoryItem = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      lang: userDetectedLang,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setTextInput('');
    setInterimTranscript('');
    setIsProcessing(true);
    setAvatarState('thinking');

    try {
      const result: VoiceActionResult = await voiceAgentEngine.executeCommand(trimmed, appContext);

      // Determine response language: when in Arabic mode, always respond in Arabic unless explicit English
      const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
      const isExplicitEnglish = !hasArabic && /^[a-zA-Z0-9\s.,?!'"_-]+$/.test(trimmed) && trimmed.replace(/[^a-zA-Z]/g, '').length >= 4;
      const responseLang: 'ar' | 'en' = hasArabic ? 'ar' : (isAr ? (isExplicitEnglish ? 'en' : 'ar') : 'en');
      const responseText = (responseLang === 'ar' ? result.messageAr : result.messageEn) || result.messageAr || result.messageEn || 'تم استلام طلبك بنجاح.';
      setLastSubtitle(responseText.replace(/\*\*/g, ''));

      // Add agent response to history
      const agentMsg: MessageHistoryItem = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        text: responseText,
        lang: responseLang,
        badge: result.actionBadge,
        downloadMaterial: result.downloadedMaterial,
        procedureGuide: result.procedureGuide,
        generatedDraft: result.generatedDraft,
        portalUrl: result.portalUrl,
        assistanceLevel: result.assistanceLevel,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, agentMsg]);

      // Release processing lock immediately so text input and buttons are fully interactive
      setIsProcessing(false);

      // Check if this action was a success worth celebrating
      const isCelebratory = result.success && (
        result.actionBadge?.icon === 'enroll' ||
        result.actionBadge?.icon === 'download' ||
        result.downloadedMaterial !== undefined ||
        result.generatedDraft !== undefined ||
        result.assistanceLevel === 'INTEGRATION'
      );

      // Play response aloud with lip-sync non-blockingly
      if (!isVoiceMuted) {
        setAvatarState('speaking');
        voiceService.speak(
          responseText,
          responseLang,
          () => {
            if (isCelebratory) {
              setAvatarState('happy');
              setTimeout(() => setAvatarState('idle'), 2500);
            } else {
              setAvatarState('idle');
            }
          },
          () => {
            setAvatarState('idle');
          }
        );
      } else {
        if (isCelebratory) {
          setAvatarState('happy');
          setTimeout(() => setAvatarState('idle'), 2500);
        } else {
          setAvatarState('idle');
        }
      }
    } catch (err: any) {
      console.error('Command execution error:', err);
      setIsProcessing(false);
      setAvatarState('error');
      const errorMsg: MessageHistoryItem = {
        id: `error-${Date.now()}`,
        sender: 'agent',
        text: isAr
          ? `عذراً، حدث خطأ أثناء تنفيذ طلبك: ${err.message || 'يرجى المحاولة مجدداً.'}`
          : `Sorry, an error occurred while processing: ${err.message || 'Please try again.'}`,
        lang: isAr ? 'ar' : 'en',
        badge: { label: isAr ? 'خطأ في التنفيذ' : 'Execution Error', type: 'warning' },
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
      setTimeout(() => setAvatarState('idle'), 3000);
    } finally {
      setIsProcessing(false);
    }
  };

  // Toggle microphone listening
  const handleToggleListening = () => {
    if (isListening) {
      voiceService.stopListening();
      setIsListening(false);
      setAvatarState('idle');
    } else {
      startVoiceListening(language);
    }
  };

  // Quick download helper
  const handleDownloadMaterial = async (mat: AcademicMaterial) => {
    const success = await academicMaterialsService.downloadMaterial(mat);
    if (success) {
      appContext.showToast(
        isAr ? `جاري تحميل ${mat.fileName}` : `Downloading ${mat.fileName}`,
        'success'
      );
      setAvatarState('happy');
      setTimeout(() => setAvatarState('idle'), 2500);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      ref={studioContainerRef}
      dir={isAr ? 'rtl' : 'ltr'}
      className={`fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-md animate-fade-in ${
        isFullscreen ? 'p-0 w-screen h-screen' : 'p-0 sm:p-4 md:p-6'
      }`}
    >
      {/* Main Studio Frame */}
      <div
        className={`relative w-full bg-slate-900/95 border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col transition-all duration-300 ${
          isFullscreen
            ? 'w-full h-full max-w-none max-h-none rounded-none border-0'
            : 'max-w-6xl h-[100dvh] sm:h-[92dvh] sm:max-h-[820px] rounded-none sm:rounded-3xl'
        }`}
      >
        {/* Studio Header Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-800 bg-slate-950/80 backdrop-blur-md z-30">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <span
                className={`absolute -bottom-1 -right-1 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border-2 border-slate-950 ${
                  avatarState === 'listening'
                    ? 'bg-emerald-400 animate-ping'
                    : avatarState === 'speaking'
                    ? 'bg-sky-400'
                    : avatarState === 'thinking'
                    ? 'bg-purple-400 animate-pulse'
                    : 'bg-emerald-500'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-bold text-white tracking-wide truncate">
                  {isAr ? 'الروبوت زياد' : 'Zaid AI'}
                </h2>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                  {isAr ? 'تميمة آلية ذكية' : 'AI Robot Mascot'}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-slate-400">
                {isAr
                  ? 'التميمة الآلية الذكية ورفيق الطالب الجامعي • جامعة الأمير مقرن'
                  : 'Smart Academic Robot Companion • Prince Mugrin University'}
              </p>
            </div>
          </div>

          {/* Header Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Language Switcher */}
            <button
              onClick={() => appContext.setLanguage(isAr ? 'en' : 'ar')}
              title={isAr ? 'Switch to English' : 'التحويل إلى العربية'}
              className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/70 transition-colors"
            >
              <Languages className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>

            {/* Voice Mute Toggle */}
            <button
              onClick={() => {
                if (!isVoiceMuted) voiceService.stopSpeaking();
                setIsVoiceMuted((v) => !v);
              }}
              title={isVoiceMuted ? (isAr ? 'تشغيل الصوت' : 'Unmute voice') : (isAr ? 'كتم الصوت' : 'Mute voice')}
              className={`p-1.5 sm:p-2 rounded-xl text-xs transition-colors border ${
                isVoiceMuted
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
            >
              {isVoiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
            </button>

            {/* Stop Voice Playback */}
            <button
              onClick={() => {
                voiceService.stopSpeaking();
                if (avatarState === 'speaking') setAvatarState('neutral');
              }}
              title={isAr ? 'إيقاف نطق الصوت' : 'Stop voice playback'}
              className="hidden sm:inline-flex p-2 rounded-xl text-xs transition-colors border bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border-slate-700"
            >
              <span className="font-mono text-xs font-bold">⏹️</span>
            </button>

            {/* Fullscreen Mode Button */}
            <button
              onClick={toggleFullscreen}
              title={
                isAr
                  ? isFullscreen
                    ? 'إنهاء ملء الشاشة'
                    : 'عرض ملء الشاشة'
                  : isFullscreen
                  ? 'Exit Fullscreen'
                  : 'Enter Fullscreen'
              }
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className={`hidden sm:flex p-2 rounded-xl border text-xs transition-colors items-center justify-center ${
                isFullscreen
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 hover:bg-cyan-500/30'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4 text-cyan-400" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Close Studio */}
            <button
              onClick={() => {
                voiceService.stopListening();
                voiceService.stopSpeaking();
                onClose();
              }}
              aria-label={isAr ? 'إغلاق المساعد الصوتي' : 'Close Assistant'}
              title={isAr ? 'إغلاق' : 'Close'}
              className="flex items-center gap-1 px-2.5 py-1.5 sm:py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 transition-colors text-xs font-bold"
            >
              <X className="w-4 h-4" />
              <span>{isAr ? 'إغلاق' : 'Close'}</span>
            </button>
          </div>
        </div>

        {/* Studio Body: Split View (Avatar on Left/Right, Assistant Workspace) */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden relative">
          {/* =========================================================
              LEFT PANEL: INTERACTIVE AVATAR STAGE
          ========================================================= */}
          <div className="shrink-0 w-full md:w-5/12 lg:w-4/12 flex flex-col items-center justify-between p-3 sm:p-6 bg-gradient-to-b from-slate-950/80 via-slate-900/60 to-slate-950/90 border-b md:border-b-0 md:border-r border-slate-800/80 relative overflow-hidden">
            {/* Studio Ambient Backlight Effect */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* 2D Academic Robot Mascot Component */}
            <div className="flex-1 flex flex-col items-center justify-center my-auto w-full">
              <InteractiveAiAvatar
                state={avatarState}
                language={language}
                size="lg"
                onClick={handleToggleListening}
                subtitleText={lastSubtitle}
                isSubtitleActive={avatarState === 'speaking' || avatarState === 'thinking'}
              />

              {/* Four Basic Expressions Switcher (Neutral, Happy, Thinking, Speaking) */}
              <div className="w-full max-w-xs mt-3 p-2 rounded-2xl bg-slate-950/70 border border-slate-800/90 shadow-xl flex flex-col gap-1.5 z-20">
                <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 text-center">
                  {isAr ? 'التعبيرات الأربعة للروبوت الأكاديمي' : 'Four Robot Expressions'}
                </span>
                <div className="grid grid-cols-4 gap-1.5 w-full">
                  <button
                    type="button"
                    onClick={() => setAvatarState('neutral')}
                    className={`flex flex-col items-center py-1.5 px-1 rounded-xl text-[11px] font-bold transition-all ${
                      avatarState === 'neutral' || avatarState === 'idle'
                        ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/50 shadow-sm'
                        : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400 border border-transparent'
                    }`}
                  >
                    <span className="text-base">🤖</span>
                    <span>{isAr ? 'طبيعي' : 'Neutral'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarState('happy')}
                    className={`flex flex-col items-center py-1.5 px-1 rounded-xl text-[11px] font-bold transition-all ${
                      avatarState === 'happy'
                        ? 'bg-amber-500/25 text-amber-300 border border-amber-500/50 shadow-sm'
                        : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400 border border-transparent'
                    }`}
                  >
                    <span className="text-base">🎉</span>
                    <span>{isAr ? 'سعيد' : 'Happy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarState('thinking')}
                    className={`flex flex-col items-center py-1.5 px-1 rounded-xl text-[11px] font-bold transition-all ${
                      avatarState === 'thinking'
                        ? 'bg-purple-500/25 text-purple-300 border border-purple-500/50 shadow-sm'
                        : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400 border border-transparent'
                    }`}
                  >
                    <span className="text-base">💡</span>
                    <span>{isAr ? 'يفكر' : 'Thinking'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarState('speaking')}
                    className={`flex flex-col items-center py-1.5 px-1 rounded-xl text-[11px] font-bold transition-all ${
                      avatarState === 'speaking'
                        ? 'bg-sky-500/25 text-sky-300 border border-sky-500/50 shadow-sm'
                        : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400 border border-transparent'
                    }`}
                  >
                    <span className="text-base">🗣️</span>
                    <span>{isAr ? 'يتحدث' : 'Speaking'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Interactive Microphone Button & Status */}
            <div className="w-full flex flex-col items-center gap-3 pt-3 border-t border-slate-800/60 z-20">
              <div className="flex items-center gap-3 w-full justify-center">
                {/* Big Push-to-Talk / Toggle Mic Button */}
                <button
                  onClick={handleToggleListening}
                  className={`flex items-center gap-2.5 px-6 py-3 rounded-2xl font-bold text-sm shadow-xl transition-all duration-300 transform active:scale-95 ${
                    isListening
                      ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/30 ring-4 ring-rose-500/20 animate-pulse'
                      : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/25 ring-2 ring-emerald-400/30'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-5 h-5" />
                      <span>{isAr ? 'إيقاف الاستماع' : 'Stop Listening'}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-5 h-5 animate-bounce-subtle" />
                      <span>{isAr ? 'تحدث مع زياد' : 'Talk with Zaid'}</span>
                    </>
                  )}
                </button>

                {/* Continuous listening toggle */}
                <button
                  onClick={() => setContinuous((c) => !c)}
                  title={
                    continuous
                      ? isAr
                        ? 'الوضع المستمر مفعل'
                        : 'Continuous mode ON'
                      : isAr
                      ? 'تفعيل الوضع المستمر'
                      : 'Turn continuous mode ON'
                  }
                  className={`p-3 rounded-2xl border text-xs font-semibold transition-colors ${
                    continuous
                      ? 'bg-purple-600/20 text-purple-300 border-purple-500/50'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-400 border-slate-700'
                  }`}
                >
                  <Radio className={`w-4 h-4 ${continuous ? 'animate-pulse text-purple-400' : ''}`} />
                </button>
              </div>

              {/* Status Note */}
              <p className="text-[11px] text-slate-400 text-center font-medium">
                {isListening
                  ? isAr
                    ? 'المستشار يستمع لصوتك الآن... تحدث بوضوح'
                    : 'Zaid is listening to your voice... Speak clearly'
                  : isAr
                  ? 'انقر على الزر أعلاه أو اضغط Alt+V للبدء'
                  : 'Click above or press Alt+V to start voice interaction'}
              </p>
            </div>
          </div>

          {/* =========================================================
              RIGHT PANEL: CONVERSATION, MATERIALS & ACADEMIC HUB
          ========================================================= */}
          <div className="flex-1 min-h-[420px] md:min-h-0 flex flex-col md:h-full overflow-hidden bg-slate-900/40">
            {/* Panel Tabs Navigation */}
            <div className="shrink-0 flex items-center justify-between px-3 sm:px-5 pt-2 sm:pt-3 border-b border-slate-800/80 bg-slate-950/40 overflow-x-auto">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl transition-all border-b-2 ${
                    activeTab === 'chat'
                      ? 'border-emerald-500 text-emerald-400 bg-slate-800/60'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isAr ? 'المحادثة والمهام' : 'Chat & Actions'}</span>
                  {messages.length > 1 && (
                    <span className="w-5 h-5 rounded-full text-[10px] bg-slate-700 flex items-center justify-center text-slate-200">
                      {messages.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('university_hub')}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl transition-all border-b-2 ${
                    activeTab === 'university_hub'
                      ? 'border-emerald-500 text-emerald-400 bg-slate-800/60'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Building2 className="w-4 h-4 text-purple-400" />
                  <span>{isAr ? 'خدمات ولوائح الجامعة (3 مستويات)' : 'UPM 3-Tier Services'}</span>
                  <span className="px-1.5 py-0.2 rounded text-[10px] bg-purple-500/20 text-purple-300 font-bold">
                    UPM
                  </span>
                </button>

                <button
                  onClick={() => setActiveTab('materials')}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl transition-all border-b-2 ${
                    activeTab === 'materials'
                      ? 'border-emerald-500 text-emerald-400 bg-slate-800/60'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Download className="w-4 h-4" />
                  <span>{isAr ? 'المناهج والملفات' : 'Materials & Files'}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-400 font-mono">
                    40+
                  </span>
                </button>

                <button
                  onClick={() => setActiveTab('subjects')}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl transition-all border-b-2 ${
                    activeTab === 'subjects'
                      ? 'border-emerald-500 text-emerald-400 bg-slate-800/60'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{isAr ? 'كافة المقررات' : 'All Subjects'}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-500/10 text-blue-400 font-mono">
                    {subjectsList.length}
                  </span>
                </button>
              </div>

              {/* Quick Academic Profile Mini Badge */}
              {appContext.currentUser && (
                <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-800/50 border border-slate-700/50 text-[11px] text-slate-300">
                  <span className="font-semibold text-emerald-400">{appContext.currentUser.name}</span>
                  <span className="text-slate-500">•</span>
                  <span>{appContext.totalCredits}/{appContext.maxCredits} {isAr ? 'ساعة' : 'Credits'}</span>
                </div>
              )}
            </div>

            {/* TAB CONTENT 1: CONVERSATION & ACTIONS */}
            {activeTab === 'chat' && (
              <div className="flex-1 flex flex-col h-full overflow-hidden">
                {/* Messages Stream */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                  {messages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} animate-fade-in`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[11px] font-semibold text-slate-400">
                            {isUser ? (isAr ? 'أنت' : 'You') : (isAr ? 'الروبوت زياد' : 'Robot Zaid')}
                          </span>
                          <span className="text-[10px] text-slate-500">{msg.timestamp}</span>
                        </div>

                        <div
                          className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-md ${
                            isUser
                              ? 'bg-emerald-600 text-white rounded-tr-none'
                              : 'bg-slate-800/90 text-slate-100 border border-slate-700/80 rounded-tl-none'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">
                            {msg.text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                              part.startsWith('**') && part.endsWith('**')
                                ? <strong key={idx}>{part.slice(2, -2)}</strong>
                                : <span key={idx}>{part}</span>
                            )}
                          </p>

                          {/* Action Badge */}
                          {msg.badge && (
                            <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-700/60">
                              <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-xs font-semibold text-emerald-300">
                                  {msg.badge.label}
                                </span>
                              </div>
                              {msg.badge.icon === 'confirm' && (
                                <button
                                  type="button"
                                  onClick={() => handleExecuteCommand(isAr ? 'تأكيد' : 'Confirm')}
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white transition-colors flex items-center gap-1"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'تأكيد العملية' : 'Confirm Action'}</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Direct Download Attachment */}
                          {msg.downloadMaterial && (
                            <div className="mt-2.5 p-2 rounded-xl bg-slate-900/60 border border-emerald-500/30 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2 overflow-hidden">
                                <FileText className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                                <span className="text-xs font-medium text-slate-200 truncate">
                                  {msg.downloadMaterial.fileName}
                                </span>
                              </div>
                              <button
                                onClick={() => handleDownloadMaterial(msg.downloadMaterial!)}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white transition-colors flex items-center gap-1 flex-shrink-0"
                              >
                                <Download className="w-3 h-3" />
                                <span>{isAr ? 'تحميل' : 'Download'}</span>
                              </button>
                            </div>
                          )}

                          {/* Level 1 Guidance Card Attachment */}
                          {msg.procedureGuide && (
                            <div className="mt-2.5 p-3 rounded-xl bg-slate-900/80 border border-blue-500/40 text-xs space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-blue-300">
                                  {isAr ? msg.procedureGuide.titleAr : msg.procedureGuide.titleEn}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-400 font-semibold uppercase">
                                  Level 1 Guide
                                </span>
                              </div>
                              <p className="text-slate-300 text-[11px] leading-relaxed">
                                {isAr ? msg.procedureGuide.officialPolicyAr : msg.procedureGuide.officialPolicyEn}
                              </p>
                              <div className="pt-1 flex items-center justify-between">
                                <button
                                  onClick={() => setActiveTab('university_hub')}
                                  className="text-[11px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
                                >
                                  <span>{isAr ? 'عرض الإجراء كاملاً' : 'View Full Procedure'}</span>
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                                {msg.procedureGuide.officialPortalUrl && (
                                  <a
                                    href={msg.procedureGuide.officialPortalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[10px] font-semibold text-emerald-400 hover:underline flex items-center gap-1"
                                  >
                                    <span>{isAr ? 'البوابة الرسمية' : 'Official Portal'}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Level 2 Generated Draft Attachment */}
                          {msg.generatedDraft && (
                            <div className="mt-2.5 p-3 rounded-xl bg-slate-900/80 border border-purple-500/40 text-xs space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-purple-300">
                                  {isAr ? msg.generatedDraft.titleAr : msg.generatedDraft.titleEn}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-400 font-semibold uppercase">
                                  Level 2 Draft
                                </span>
                              </div>
                              <p className="text-slate-300 text-[11px] font-mono whitespace-pre-wrap line-clamp-3 bg-black/30 p-2 rounded-lg">
                                {isAr ? msg.generatedDraft.bodyAr : msg.generatedDraft.bodyEn}
                              </p>
                              <div className="flex items-center justify-between pt-1">
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(
                                      isAr ? msg.generatedDraft!.bodyAr : msg.generatedDraft!.bodyEn
                                    );
                                    appContext.showToast(isAr ? 'تم نسخ الطلب' : 'Draft copied', 'success');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-750 text-[11px] text-slate-200 border border-slate-700"
                                >
                                  {isAr ? 'نسخ النص' : 'Copy Draft'}
                                </button>
                                {msg.generatedDraft.type === 'COURSE_OVERRIDE_PETITION' ? (
                                  <button
                                    onClick={() => {
                                      if (appContext.onOpenOverrideModal) {
                                        appContext.onOpenOverrideModal(
                                          'AI 418',
                                          'Human-Computer Interaction',
                                          '10842'
                                        );
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                  >
                                    {isAr ? 'تأكيد الرفع (Screen S4)' : 'Confirm Submission (S4)'}
                                  </button>
                                ) : msg.generatedDraft.recipientEmail ? (
                                  <a
                                    href={`mailto:${msg.generatedDraft.recipientEmail}?subject=${encodeURIComponent(
                                      msg.generatedDraft.subjectEn
                                    )}`}
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
                                  >
                                    {isAr ? 'فتح البريد' : 'Open in Mail'}
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          )}

                          {/* Level 3 Direct Portal Link */}
                          {msg.portalUrl && !msg.generatedDraft && !msg.procedureGuide && (
                            <div className="mt-2.5 p-2 rounded-xl bg-slate-900/60 border border-emerald-500/30 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-300 truncate">{msg.portalUrl}</span>
                              <a
                                href={msg.portalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 flex-shrink-0"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>{isAr ? 'فتح البوابة' : 'Open Portal'}</span>
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Real-time Interim Transcription Bubble */}
                  {interimTranscript && (
                    <div className="flex flex-col items-end animate-fade-in">
                      <div className="max-w-[80%] rounded-2xl px-4 py-2.5 text-sm bg-emerald-700/40 border border-emerald-500/40 text-emerald-200 italic rounded-tr-none">
                        <span className="animate-pulse">{interimTranscript}...</span>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Quick Voice Prompt Suggestions */}
                <div className="px-4 py-2 bg-slate-950/40 border-t border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="text-[11px] font-semibold text-slate-400 flex-shrink-0">
                    {isAr ? 'اقتراحات سريعة:' : 'Quick prompts:'}
                  </span>
                  {(isAr
                    ? [
                        'مرحباً يا زياد، كيف تساعدني؟',
                        'كيف أطلب استثناء سعة شعبة؟',
                        'صيغ لي طلب استثناء لمقرر AI 418',
                        'أين مكتب دكتور عثمان صوفان؟',
                        'افتح منصة D2L',
                        'تحميل توصيف مقرر AI 418',
                        'كم عدد ساعاتي ومعدلي؟',
                        'من أنت وما هي خدماتك؟',
                      ]
                    : [
                        'Hello Zaid, how can you help me?',
                        'How to request a course override?',
                        'Draft override petition for AI 418',
                        'Where is Dr. Othman Soufan office?',
                        'Open D2L portal',
                        'Download syllabus for AI 418',
                        'Check my credits and GPA',
                        'Who are you and what can you do?',
                      ]
                  ).map((prompt, i) => (
                    <button
                      key={i}
                      onClick={() => handleExecuteCommand(prompt)}
                      className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-800/90 hover:bg-emerald-500/20 hover:text-emerald-300 text-slate-300 border border-slate-700/70 whitespace-nowrap transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {/* Text Fallback Input Bar */}
                <div className="p-3 sm:p-4 bg-slate-950/70 border-t border-slate-800">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleExecuteCommand(textInput);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder={
                        isAr
                          ? 'اكتب سؤالك أو أمرك للروبوت زياد (مثال: كيف أطلب استثناء؟)، أو اضغط الميكروفون...'
                          : 'Type your command or question for Robot Zaid, or use microphone...'
                      }
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    />
                    <button
                      type="submit"
                      disabled={!textInput.trim() || isProcessing}
                      className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:pointer-events-none text-white font-semibold transition-colors shadow-md shadow-emerald-500/20"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB CONTENT: UNIVERSITY 3-TIER SERVICES HUB */}
            {activeTab === 'university_hub' && (
              <div className="flex-1 flex flex-col h-full overflow-hidden">
                <UniversityServicesHub
                  appContext={appContext}
                  language={language}
                />
              </div>
            )}

            {/* TAB CONTENT 2: MATERIALS & FILES */}
            {activeTab === 'materials' && (
              <div className="flex-1 flex flex-col h-full overflow-hidden p-4 sm:p-5">
                {/* Search Bar */}
                <div className="relative mb-4">
                  <Search className="w-4 h-4 absolute top-3 left-3 text-slate-400" />
                  <input
                    type="text"
                    value={materialsSearch}
                    onChange={(e) => {
                      setMaterialsSearch(e.target.value);
                      setAvailableMaterials(academicMaterialsService.searchMaterials(e.target.value));
                    }}
                    placeholder={
                      isAr
                        ? 'ابحث في المناهج، السلايدات، التوصيفات، أو رمز المادة (AI 418, SWE 301)...'
                        : 'Search syllabi, slides, documents, or course code (AI 418, SWE 301)...'
                    }
                    className="w-full bg-slate-950/80 border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>

                {/* Materials List */}
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                  {availableMaterials.length === 0 ? (
                    <div className="text-center py-12 text-slate-400">
                      <FileText className="w-12 h-12 mx-auto mb-2 opacity-40 text-slate-500" />
                      <p>{isAr ? 'لم يتم العثور على ملفات مطابقة.' : 'No materials found matching query.'}</p>
                    </div>
                  ) : (
                    availableMaterials.map((mat) => (
                      <div
                        key={mat.id}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/70 transition-all group"
                      >
                        <div className="flex items-center gap-3 overflow-hidden">
                          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="overflow-hidden">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-white">{mat.courseCode || mat.subjectCode}</span>
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-700 text-slate-300 uppercase">
                                {mat.fileType}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 truncate">
                              {isAr && mat.titleAr ? mat.titleAr : mat.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {mat.fileSize || 'PDF'} • {mat.subjectCode}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDownloadMaterial(mat)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white transition-colors shadow-sm flex-shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تحميل' : 'Download'}</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB CONTENT 3: ALL SUBJECTS DISCOVERY */}
            {activeTab === 'subjects' && (
              <div className="flex-1 flex flex-col h-full overflow-hidden p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {isAr ? 'كافة التخصصات والأقسام الأكاديمية' : 'All Academic Subjects & Disciplines'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {isAr
                        ? 'يمكن للمستشار زياد البحث وتحميل أي مقرر دراسي من بين كافة التخصصات أدناه.'
                        : 'Advisor Zaid dynamically retrieves syllabi and resources for all subjects below.'}
                    </p>
                  </div>
                  {selectedSubject && (
                    <button
                      onClick={() => setSelectedSubject(null)}
                      className="px-2 py-1 text-xs rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    >
                      {selectedSubject} ✕
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
                  {subjectsList.map((sub) => (
                    <div
                      key={sub.code}
                      onClick={() => {
                        setSelectedSubject(sub.code);
                        setActiveTab('materials');
                        setMaterialsSearch(sub.code);
                        setAvailableMaterials(academicMaterialsService.searchMaterials(sub.code));
                      }}
                      className="p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-750 border border-slate-700/80 hover:border-emerald-500/50 cursor-pointer transition-all flex items-center justify-between group"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-emerald-400">{sub.code}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
                            {sub.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 mt-1">
                          {isAr && sub.nameAr ? sub.nameAr : sub.name}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {sub.courseCount} {isAr ? 'مقررات مسجلة' : 'courses listed'}
                        </p>
                      </div>

                      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
