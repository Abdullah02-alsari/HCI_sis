import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Sparkles,
  Download,
  FileText,
  Search,
  CheckCircle2,
  AlertCircle,
  Radio,
  Send,
  ChevronRight,
  Layers,
} from 'lucide-react';
import type { AcademicMaterial, SubjectSummary, VoiceActionResult } from '../types/voiceAgent';
import { academicMaterialsService } from '../services/academicMaterialsService';
import { voiceService } from '../services/voiceService';
import { voiceAgentEngine, type VoiceAgentAppContext } from '../services/voiceAgentEngine';

interface VoiceAgentHUDProps {
  isOpen: boolean;
  onClose: () => void;
  appContext: VoiceAgentAppContext;
  language: 'ar' | 'en';
}

export const VoiceAgentHUD: React.FC<VoiceAgentHUDProps> = ({
  isOpen,
  onClose,
  appContext,
  language,
}) => {
  const isAr = language === 'ar';
  const [activeTab, setActiveTab] = useState<'voice' | 'materials' | 'subjects'>('voice');
  const [isListening, setIsListening] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [isVoiceMuted, setIsVoiceMuted] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [lastResult, setLastResult] = useState<VoiceActionResult | null>(null);
  const [audioBars, setAudioBars] = useState<number[]>([12, 24, 18, 32, 20, 16, 28, 14]);
  const [subjectsList, setSubjectsList] = useState<SubjectSummary[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [materialsSearch, setMaterialsSearch] = useState('');
  const [availableMaterials, setAvailableMaterials] = useState<AcademicMaterial[]>([]);
  const animFrameRef = useRef<number | null>(null);

  // Load all subjects and materials dynamically
  useEffect(() => {
    if (isOpen) {
      const subs = academicMaterialsService.getAllSubjects();
      setSubjectsList(subs);
      setAvailableMaterials(academicMaterialsService.searchMaterials(''));
    }
  }, [isOpen]);

  // Audio waveform animation when microphone is listening
  useEffect(() => {
    if (!isListening) {
      setAudioBars([12, 16, 14, 20, 18, 14, 16, 12]);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }

    const updateWaveform = () => {
      const freq = voiceService.getAudioFrequencyData();
      if (freq && freq.length > 0) {
        // Sample frequencies
        const bars: number[] = [];
        const step = Math.floor(freq.length / 8) || 1;
        for (let i = 0; i < 8; i++) {
          const val = freq[i * step] || 0;
          bars.push(Math.max(10, Math.min(val / 2.5, 48)));
        }
        setAudioBars(bars);
      } else {
        // Fallback pulsing heights
        setAudioBars(Array.from({ length: 8 }, () => Math.floor(Math.random() * 32) + 12));
      }
      animFrameRef.current = requestAnimationFrame(updateWaveform);
    };

    animFrameRef.current = requestAnimationFrame(updateWaveform);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isListening]);

  // Execute a command (either from speech recognition or text fallback)
  const handleExecute = async (commandText: string) => {
    if (!commandText.trim()) return;
    setIsExecuting(true);
    setTranscript(commandText);
    setInterimTranscript('');

    try {
      const result = await voiceAgentEngine.executeCommand(commandText, appContext);
      setLastResult(result);

      // Read response aloud hands-free if unmuted
      if (!isVoiceMuted) {
        const textToSpeak = isAr ? result.messageAr : result.messageEn;
        await voiceService.speak(textToSpeak, language);
      }
    } catch (err: any) {
      const errResult: VoiceActionResult = {
        success: false,
        intent: 'unknown',
        messageEn: `Execution error: ${err.message || 'Action could not be completed.'}`,
        messageAr: `خطأ في التنفيذ: ${err.message || 'تعذر إتمام الإجراء.'}`,
      };
      setLastResult(errResult);
    } finally {
      setIsExecuting(false);
    }
  };

  // Toggle listening
  const toggleListening = () => {
    if (isListening) {
      voiceService.stopListening();
      setIsListening(false);
    } else {
      const started = voiceService.startListening({
        language,
        continuous,
        onStart: () => setIsListening(true),
        onEnd: () => {
          if (!continuous) setIsListening(false);
        },
        onInterimResult: (text) => setInterimTranscript(text),
        onFinalResult: (text) => {
          setTranscript(text);
          setInterimTranscript('');
          handleExecute(text);
        },
        onError: (err) => {
          setIsListening(false);
          appContext.showToast(err, 'error');
        },
      });
      if (!started && !voiceService.isSupported()) {
        appContext.showToast(
          isAr
            ? 'المتصفح لا يدعم التعرف الصوتي المباشر، يمكنك استخدام مربع الكتابة بالأسفل.'
            : 'Web Speech API not supported in this browser. Please use text input fallback.',
          'info'
        );
      }
    }
  };

  // Quick prompt click
  const handleQuickPrompt = (prompt: string) => {
    setTextInput('');
    handleExecute(prompt);
  };

  // Direct download material
  const handleDownload = async (mat: AcademicMaterial) => {
    const ok = await academicMaterialsService.downloadMaterial(mat);
    if (ok) {
      appContext.showToast(
        isAr ? `جاري تحميل ${mat.fileName}` : `Downloading ${mat.fileName}`,
        'success'
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-teal-950/60 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00a69c] to-cyan-500 flex items-center justify-center shadow-lg shadow-teal-500/30">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <span>
                  {isAr
                    ? 'المرشد الأكاديمي الصوتي الذكي'
                    : 'Voice AI Academic Agent'}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  UPM SIS
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? 'تحكم صوتي كامل في التسجيل، واسترجاع وتحميل جميع المقررات والمصادر'
                  : 'Hands-free registration, navigation & universal materials access'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Mute/Unmute Speech TTS */}
            <button
              type="button"
              onClick={() => {
                const next = !isVoiceMuted;
                setIsVoiceMuted(next);
                if (next) voiceService.stopSpeaking();
              }}
              title={
                isVoiceMuted
                  ? isAr
                    ? 'تشغيل الصوت'
                    : 'Unmute speech'
                  : isAr
                  ? 'كتم الصوت'
                  : 'Mute speech'
              }
              className={`p-2 rounded-lg border transition-all cursor-pointer ${
                isVoiceMuted
                  ? 'bg-amber-950/40 border-amber-600/50 text-amber-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {isVoiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                voiceService.stopListening();
                voiceService.stopSpeaking();
                setIsListening(false);
                onClose();
              }}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-900/60 px-5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('voice')}
            className={`py-2.5 px-4 flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'voice'
                ? 'border-teal-400 text-teal-300 bg-teal-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{isAr ? 'التفاعل الصوتي' : 'Voice Interaction'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('materials')}
            className={`py-2.5 px-4 flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'materials'
                ? 'border-teal-400 text-teal-300 bg-teal-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'المواد والمصادر الأكاديمية' : 'All Course Materials'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('subjects')}
            className={`py-2.5 px-4 flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'subjects'
                ? 'border-teal-400 text-teal-300 bg-teal-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isAr ? 'استكشاف جميع التخصصات' : 'All University Subjects'}</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0">
          {activeTab === 'voice' && (
            <div className="space-y-4">
              {/* Voice Listening Waveform & Mic Section */}
              <div
                className={`p-5 rounded-xl border flex flex-col items-center justify-center text-center transition-all ${
                  isListening
                    ? 'bg-rose-950/20 border-rose-500/60 shadow-lg shadow-rose-900/20'
                    : 'bg-slate-800/40 border-slate-700/60'
                }`}
              >
                {/* Waveform Visualization */}
                <div className="flex items-center justify-center gap-1.5 h-14 mb-3">
                  {audioBars.map((height, idx) => (
                    <div
                      key={idx}
                      className={`w-2 rounded-full transition-all duration-75 ${
                        isListening
                          ? 'bg-gradient-to-t from-rose-500 to-amber-300'
                          : 'bg-teal-500/40'
                      }`}
                      style={{ height: `${height}px` }}
                    />
                  ))}
                </div>

                {/* Status text */}
                <p className="text-xs font-semibold mb-3">
                  {isListening ? (
                    <span className="text-rose-400 flex items-center gap-2">
                      <Radio className="w-4 h-4 animate-spin inline" />
                      {isAr
                        ? 'أستمع إليك الآن... تحدث بأمرك'
                        : 'Listening to your voice... Speak your command'}
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      {isAr
                        ? 'انقر على الميكروفون لبدء التحدث'
                        : 'Click the microphone below to start speaking'}
                    </span>
                  )}
                </p>

                {/* Main Microphone Action Button */}
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={toggleListening}
                    aria-label={isListening ? 'Stop listening' : 'Start listening'}
                    className={`w-16 h-16 rounded-full flex items-center justify-center shadow-xl transition-all transform hover:scale-105 active:scale-95 cursor-pointer ${
                      isListening
                        ? 'bg-rose-600 hover:bg-rose-500 text-white ring-4 ring-rose-400/40 animate-pulse'
                        : 'bg-gradient-to-tr from-[#00a69c] to-cyan-500 hover:from-teal-500 hover:to-cyan-400 text-white ring-4 ring-teal-500/30'
                    }`}
                  >
                    {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
                  </button>
                </div>

                {/* Hands-free Continuous Toggle */}
                <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
                  <input
                    type="checkbox"
                    id="handsFreeToggle"
                    checked={continuous}
                    onChange={(e) => setContinuous(e.target.checked)}
                    className="accent-teal-500 cursor-pointer"
                  />
                  <label htmlFor="handsFreeToggle" className="cursor-pointer">
                    {isAr
                      ? 'الوضع التلقائي المستمر (Hands-free mode)'
                      : 'Continuous Hands-free listening mode'}
                  </label>
                </div>
              </div>

              {/* Live Transcript / Interim Output */}
              {(transcript || interimTranscript) && (
                <div className="p-3 bg-slate-800/60 border border-slate-700 rounded-xl text-xs">
                  <span className="text-[10px] text-slate-400 font-bold block mb-1 uppercase tracking-wider">
                    {isAr ? 'الأمر الصوتي المستلم:' : 'Captured Voice Command:'}
                  </span>
                  <div className="font-medium text-slate-200">
                    <span>{transcript}</span>
                    {interimTranscript && (
                      <span className="text-teal-400 italic"> {interimTranscript}...</span>
                    )}
                  </div>
                </div>
              )}

              {/* Agent Execution Result Card */}
              {lastResult && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-2 transition-all ${
                    lastResult.success
                      ? 'bg-teal-950/30 border-teal-600/50'
                      : 'bg-amber-950/30 border-amber-600/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {lastResult.success ? (
                        <CheckCircle2 className="w-4 h-4 text-teal-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-400" />
                      )}
                      <span className="font-bold text-slate-100">
                        {isAr ? 'استجابة المرشد الأكاديمي:' : 'AI Agent Response:'}
                      </span>
                    </div>

                    {lastResult.actionBadge && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30 flex items-center gap-1">
                        {lastResult.actionBadge.icon === 'download' && (
                          <Download className="w-3 h-3" />
                        )}
                        {lastResult.actionBadge.icon === 'navigate' && (
                          <ChevronRight className="w-3 h-3" />
                        )}
                        {lastResult.actionBadge.icon === 'enroll' && (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        <span>{lastResult.actionBadge.label}</span>
                      </span>
                    )}
                  </div>

                  <p className="text-slate-200 leading-relaxed font-sans text-[13px]">
                    {isAr ? lastResult.messageAr : lastResult.messageEn}
                  </p>

                  {/* If material was downloaded or found */}
                  {lastResult.downloadedMaterial && (
                    <div className="mt-2 p-2.5 bg-slate-900/80 rounded-lg border border-slate-700 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-5 h-5 text-teal-400 shrink-0" />
                        <div className="truncate">
                          <strong className="block text-slate-200 truncate">
                            {lastResult.downloadedMaterial.title}
                          </strong>
                          <span className="text-[10px] text-slate-400">
                            {lastResult.downloadedMaterial.fileName} ·{' '}
                            {lastResult.downloadedMaterial.fileSize || 'Standard Resource'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownload(lastResult.downloadedMaterial!)}
                        className="px-2.5 py-1 text-[11px] font-bold rounded bg-teal-600 hover:bg-teal-500 text-white flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>{isAr ? 'تحميل مجدداً' : 'Download'}</span>
                      </button>
                    </div>
                  )}

                  {/* Matched materials list if any */}
                  {lastResult.matchedMaterials && lastResult.matchedMaterials.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                        {isAr ? 'المواد والمصادر المطابقة:' : 'Associated Resources:'}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {lastResult.matchedMaterials.slice(0, 4).map((m) => (
                          <div
                            key={m.id}
                            className="p-2 bg-slate-900/60 rounded border border-slate-800 hover:border-teal-500/40 flex items-center justify-between gap-2"
                          >
                            <div className="truncate min-w-0">
                              <span className="font-semibold block truncate text-[11px] text-slate-200">
                                {m.title}
                              </span>
                              <span className="text-[9px] text-slate-400 block truncate">
                                {m.courseCode || m.subjectCode} · {m.fileType.toUpperCase()}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDownload(m)}
                              className="p-1 rounded bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Quick Voice Prompt Suggestions */}
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  {isAr
                    ? 'أوامر سريعة للتجربة الفورية (انقر للتشغيل):'
                    : 'Quick Voice Commands (Click to test hands-free):'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    isAr ? 'تحميل توصيف مقرر AI 418' : 'Download AI 418 syllabus',
                    isAr ? 'تحميل محاضرات AI 305' : 'Download AI 305 lectures',
                    isAr ? 'عرض مواد الرياضيات MATH 303' : 'Download Math 303 materials',
                    isAr ? 'تحميل خطة هندسة البرمجيات' : 'Download SE study plan',
                    isAr ? 'إضافة مادة AI 305' : 'Add course AI 305',
                    isAr ? 'عرض الجدول الأسبوعي' : 'Show weekly schedule',
                    isAr ? 'عرض الخطة الدراسية' : 'Show study plan',
                    isAr ? 'كم عدد ساعاتي المسجلة؟' : 'How many credits do I have?',
                    isAr ? 'عرض السجل الأكاديمي' : 'Show academic transcript',
                    isAr ? 'تفعيل الوضع الداكن' : 'Toggle dark mode',
                  ].map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleQuickPrompt(prompt)}
                      className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-teal-900/50 hover:text-teal-200 border border-slate-700/80 text-[11px] text-slate-300 transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Sparkles className="w-2.5 h-2.5 text-teal-400" />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Academic Materials Tab */}
          {activeTab === 'materials' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={materialsSearch}
                    onChange={(e) => {
                      setMaterialsSearch(e.target.value);
                      setAvailableMaterials(
                        academicMaterialsService.searchMaterials(e.target.value)
                      );
                    }}
                    placeholder={
                      isAr
                        ? 'ابحث بالرمز أو العنوان (مثال: AI 418, MATH, SE)...'
                        : 'Search materials by code or topic (e.g. AI 418, MATH, SE)...'
                    }
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {selectedSubject && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-teal-950/50 border border-teal-500/40 rounded-xl text-xs">
                  <span className="text-teal-200">
                    {isAr ? 'تصفية حسب التخصص:' : 'Filtered by Subject:'} <b className="font-mono text-white">{selectedSubject}</b>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSubject(null)}
                    className="text-[11px] font-bold text-teal-400 hover:text-white underline cursor-pointer"
                  >
                    {isAr ? 'عرض الكل' : 'Clear filter'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(selectedSubject
                  ? availableMaterials.filter(
                      (m) => m.subjectCode.toUpperCase() === selectedSubject.toUpperCase()
                    )
                  : availableMaterials
                ).map((mat) => (
                  <div
                    key={mat.id}
                    className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/80 hover:border-teal-500/50 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="px-2 py-0.5 rounded text-[9px] font-bold font-mono bg-teal-500/20 text-teal-300">
                          {mat.courseCode || mat.subjectCode}
                        </span>
                        <span className="text-[10px] text-slate-400 uppercase font-mono">
                          {mat.fileType} · {mat.fileSize || 'Doc'}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-200 mb-1 leading-snug">
                        {isAr ? mat.titleAr || mat.title : mat.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 line-clamp-2 mb-2">
                        {mat.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownload(mat)}
                      className="w-full py-1.5 px-3 rounded-lg bg-teal-600/90 hover:bg-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تحميل الملف' : 'Download Resource'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Subjects Explorer Tab */}
          {activeTab === 'subjects' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                {isAr
                  ? 'اكتشاف جميع التخصصات والأقسام المتاحة عبر كليات الجامعة مع الوصول الفوري للمناهج والخطط الدراسية:'
                  : 'Universal subject catalog dynamically discovered across all UPM colleges:'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {subjectsList.map((sub) => (
                  <div
                    key={sub.code}
                    className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/80 hover:border-teal-500/60 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-cyan-500/20 text-cyan-300">
                          {sub.code}
                        </span>
                        <span className="text-[9px] text-slate-400 font-medium">
                          {sub.category}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-200 mb-1">{sub.name}</h4>
                      <div className="text-[10px] text-slate-400 flex items-center gap-3">
                        <span>{sub.courseCount} Courses</span>
                        <span>{sub.materialsCount} Materials</span>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-700/60 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          appContext.setActiveDept(sub.code);
                          appContext.setActiveTab('schedule');
                          onClose();
                        }}
                        className="flex-1 py-1 px-2 rounded bg-slate-700/80 hover:bg-slate-600 text-[10px] font-semibold text-slate-200 cursor-pointer"
                      >
                        {isAr ? 'عرض المقررات' : 'Courses'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubject(sub.code);
                          setActiveTab('materials');
                        }}
                        className="py-1 px-2 rounded bg-cyan-900/60 hover:bg-cyan-800 text-[10px] font-semibold text-cyan-200 border border-cyan-700/60 cursor-pointer"
                      >
                        {isAr ? 'المصادر' : 'Materials'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExecute(`Download study plan for ${sub.code}`)}
                        className="py-1 px-2 rounded bg-teal-600/80 hover:bg-teal-500 text-[10px] font-semibold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>{isAr ? 'الخطة' : 'Plan'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Fallback Text Input & Action Bar */}
        <div className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && textInput.trim()) {
                handleExecute(textInput);
                setTextInput('');
              }
            }}
            placeholder={
              isAr
                ? 'اكتب أمراً للأدمن الصوتي أو استخدم الميكروفون (مثال: "تحميل توصيف AI 418")...'
                : 'Type a voice command or request (e.g. "Download AI 418 syllabus", "Add AI 305")...'
            }
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />

          <button
            type="button"
            onClick={() => {
              if (textInput.trim()) {
                handleExecute(textInput);
                setTextInput('');
              }
            }}
            disabled={!textInput.trim() || isExecuting}
            className="p-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white disabled:opacity-40 cursor-pointer"
            title={isAr ? 'إرسال' : 'Send'}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
