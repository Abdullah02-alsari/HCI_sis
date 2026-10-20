import React, { useState, useMemo } from 'react';
import type { StudentTranscript } from '../types/transcript';
import type { StudyPlan } from '../types/studyPlan';
import { studyPlans } from '../data/studyPlansData';
import { normalizeCourseCode } from '../utils/studyPlan';
import {
  Sparkles,
  X,
  Bot,
  Send,
  Lightbulb,
  GraduationCap,
} from 'lucide-react';

interface AiAdvisorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transcript: StudentTranscript | null;
  department: string;
  onOpenOverrideModal?: () => void;
}

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export const AiAdvisorDrawer: React.FC<AiAdvisorDrawerProps> = ({
  isOpen,
  onClose,
  transcript,
  department,
  onOpenOverrideModal,
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: `مرحباً بك! أنا مرشدك الأكاديمي الذكي (AdaptiveSIS Advisor). قمت بتحليل سجلك الأكاديمي وخطتك لتخصص ${department}. كيف يمكنني مساعدتك اليوم في تسجيل جدولك؟`,
    },
  ]);
  const [inputVal, setInputVal] = useState('');

  // 1. Resolve active study plan
  const activePlan: StudyPlan | null = useMemo(() => {
    const dept = (department || 'AI').toUpperCase();
    return (
      studyPlans.find((p) => p.majorCode === dept && p.id === 'ai-v2') ??
      studyPlans.find((p) => p.majorCode === dept) ??
      studyPlans[0] ??
      null
    );
  }, [department]);

  // 2. Identify passed courses
  const completedCodes = useMemo(() => {
    const set = new Set<string>();
    if (!transcript) return set;
    for (const term of transcript.terms) {
      for (const course of term.courses) {
        if (course.status === 'Passed') {
          set.add(normalizeCourseCode(course.courseCode));
        }
      }
    }
    return set;
  }, [transcript]);

  // 3. Smart calculation: Recommended next courses (prerequisites completed, not yet taken)
  const nextRecommendedCourses = useMemo(() => {
    if (!activePlan) return [];
    const recommended: { code: string; title: string; credits: number; prereq: string }[] = [];

    for (const period of activePlan.periods) {
      for (const req of period.requirements) {
        if (req.code && req.kind === 'course') {
          const norm = normalizeCourseCode(req.code);
          if (!completedCodes.has(norm)) {
            // Check prerequisites
            const prereqClean = (req.prerequisites || '').trim();
            const prereqMet = !prereqClean || completedCodes.has(normalizeCourseCode(prereqClean));
            if (prereqMet) {
              recommended.push({
                code: req.code,
                title: req.title,
                credits: req.credits,
                prereq: prereqClean,
              });
            }
          }
        }
      }
    }
    return recommended.slice(0, 4);
  }, [activePlan, completedCodes]);

  const totalCreditsEarned = transcript?.totalCreditsEarned || 0;
  const statedCredits = activePlan?.statedCredits || 132;
  const creditsRemaining = Math.max(0, statedCredits - totalCreditsEarned);

  // Quick preset questions handler
  const handleQuickQuestion = (question: string) => {
    const userMsg: Message = { id: String(Date.now()), sender: 'user', text: question };
    let aiReply = '';

    if (question.includes('المتبقية') || question.includes('الساعات')) {
      aiReply = `بناءً على سجلك الأكاديمي، أنجزت حتى الآن ${totalCreditsEarned} ساعة معتمدة من أصل ${statedCredits} ساعة. يتبقى لك ${creditsRemaining} ساعة معتمدة للتخرج (حوالي ${Math.ceil(creditsRemaining / 15)} فصول دراسية اعتيادية).`;
    } else if (question.includes('المقترحة') || question.includes('المواد')) {
      const courseList = nextRecommendedCourses.map((c) => `• ${c.code} (${c.title}) - ${c.credits} ساعات`).join('\n');
      aiReply = `أفضل المقررات المتاحة لك للتسجيل هذا الفصل لاكتمال متطلباتها السابقة:\n${courseList}\n\nننصح بتسجيل هذه المواد لتجنب تأخير سلاسل المقررات الإجبارية.`;
    } else if (question.includes('استثناء') || question.includes('ممتلئة') || question.includes('override')) {
      aiReply = `إذا واجهت شعبة ممتلئة كمتطلب تخرج، يمكنك تقديم طلب استثناء رسمي لرئيس القسم (Screen S4). سيقوم النظام آلياً بصياغة خطاب رسمي يوضح أنك خريج ويحفظ سلتك لمدة 24 ساعة.`;
    } else {
      aiReply = `تم استلام استفسارك! أنصحك بمراجعة خطة دراستك لتخصص ${department} والتأكد من عدم وجود تعارض زمني بين المحاضرات والمختبرات قبل تأكيد الجدول النهائي.`;
    }

    const aiMsg: Message = { id: String(Date.now() + 1), sender: 'ai', text: aiReply };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputVal.trim()) return;

    handleQuickQuestion(inputVal);
    setInputVal('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[440px] bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200 text-slate-800">
      
      {/* ========================================================================= */}
      {/* DRAWER HEADER                                                             */}
      {/* ========================================================================= */}
      <div className="p-4 bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center text-indigo-200">
            <Sparkles className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h3 className="text-sm font-black flex items-center gap-1.5">
              <span>المرشد الأكاديمي الذكي</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                AI Advisor
              </span>
            </h3>
            <p className="text-[11px] text-indigo-200">
              {department} Track · Degree Audit Engine
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1 rounded-lg text-indigo-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* ========================================================================= */}
      {/* STUDENT CONTEXT SUMMARY PILL                                             */}
      {/* ========================================================================= */}
      <div className="p-3 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-slate-700">
          <GraduationCap className="w-4 h-4 text-indigo-600" />
          <span>المنجز: <strong>{totalCreditsEarned}</strong> / {statedCredits} ساعة</span>
        </div>
        <span className="font-semibold text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200 text-[11px]">
          المتبقي: {creditsRemaining} ساعة
        </span>
      </div>

      {/* ========================================================================= */}
      {/* QUICK SMART INSIGHT CARD                                                  */}
      {/* ========================================================================= */}
      {nextRecommendedCourses.length > 0 && (
        <div className="p-3.5 m-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-amber-900 mb-1.5">
            <Lightbulb className="w-4 h-4 text-amber-600" />
            <span>المقررات المقترحة للتسجيل التالي:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {nextRecommendedCourses.map((c) => (
              <span
                key={c.code}
                className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-amber-950 font-bold text-[11px] shadow-2xs"
                title={c.title}
              >
                {c.code}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CHAT MESSAGES STREAM                                                      */}
      {/* ========================================================================= */}
      <div className="flex-1 p-4 overflow-y-auto space-y-3.5 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start gap-2 ${
              m.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs ${
                m.sender === 'user'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'bg-indigo-600 text-white'
              }`}
            >
              {m.sender === 'user' ? 'أنت' : <Bot className="w-3.5 h-3.5" />}
            </div>

            <div
              className={`max-w-[82%] p-3 rounded-2xl leading-relaxed whitespace-pre-line text-xs ${
                m.sender === 'user'
                  ? 'bg-indigo-600 text-white rounded-tr-none'
                  : 'bg-slate-100 text-slate-800 border border-slate-200/80 rounded-tl-none'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
      </div>

      {/* ========================================================================= */}
      {/* QUICK ACTION BUTTONS                                                      */}
      {/* ========================================================================= */}
      <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-1.5">
        <button
          onClick={() => handleQuickQuestion('ما هي المواد المقترحة لي هذا الفصل؟')}
          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-slate-300 hover:border-indigo-400 text-slate-700 hover:text-indigo-600 transition-colors cursor-pointer"
        >
          💡 المواد المقترحة
        </button>
        <button
          onClick={() => handleQuickQuestion('كم عدد الساعات المتبقية لي للتخرج؟')}
          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-slate-300 hover:border-indigo-400 text-slate-700 hover:text-indigo-600 transition-colors cursor-pointer"
        >
          🎓 الساعات المتبقية
        </button>
        {onOpenOverrideModal && (
          <button
            onClick={() => {
              onClose();
              onOpenOverrideModal();
            }}
            className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
          >
            📝 طلب استثناء (S4)
          </button>
        )}
      </div>

      {/* ========================================================================= */}
      {/* CHAT INPUT FORM                                                           */}
      {/* ========================================================================= */}
      <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="اسأل المرشد الأكاديمي الذكي عن خطتك..."
          className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        />
        <button
          type="submit"
          className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
          title="إرسال"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
};
