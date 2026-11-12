import React, { useState, useMemo } from 'react';
import type { StudentTranscript } from '../types/transcript';
import type { StudyPlan } from '../types/studyPlan';
import { studyPlans } from '../data/studyPlansData';
import { normalizeCourseCode } from '../utils/studyPlan';
import { analyzeCurriculumOfferingAndBottlenecks } from '../utils/courseOffering';
import {
  Sparkles,
  X,
  Bot,
  Send,
  GraduationCap,
  Flame,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
} from 'lucide-react';

interface AiAdvisorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transcript: StudentTranscript | null;
  department: string;
  onOpenOverrideModal?: () => void;
  onBrowseCourse?: (courseCode: string) => void;
}

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
}

type AdvisorTab = 'chat' | 'mustTake' | 'offerings';

export const AiAdvisorDrawer: React.FC<AiAdvisorDrawerProps> = ({
  isOpen,
  onClose,
  transcript,
  department,
  onOpenOverrideModal,
  onBrowseCourse,
}) => {
  const [activeTab, setActiveTab] = useState<AdvisorTab>('chat');
  const [offeringFilter, setOfferingFilter] = useState<'ALL' | 'SINGLE' | 'BOTH'>('ALL');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: `مرحباً بك! أنا مرشدك الأكاديمي الذكي (AdaptiveSIS Advisor). قمت بتحليل سجلك الأكاديمي وخطتك لتخصص ${department}.\n\nأعرفك على المقررات التي تُطرح في ترم واحد vs ترمين، والمقررات الحرجة التي "لازم لازم تنزلها" هذا الفصل لتفادي تأخير التخرج. كيف يمكنني مساعدتك؟`,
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

  // 3. Deep Curriculum Analysis (Offerings + Bottlenecks)
  const curriculumAnalysis = useMemo(() => {
    if (!activePlan) {
      return {
        criticalMustTakeCourses: [],
        singleTermCourses: [],
        bothTermsCourses: [],
        totalStatedCredits: 132,
        completedCredits: 0,
        estimatedCurrentLevel: 1,
      };
    }
    return analyzeCurriculumOfferingAndBottlenecks(activePlan, completedCodes, 'Fall');
  }, [activePlan, completedCodes]);

  const totalCreditsEarned = transcript?.totalCreditsEarned || curriculumAnalysis.completedCredits;
  const statedCredits = activePlan?.statedCredits || curriculumAnalysis.totalStatedCredits;
  const creditsRemaining = Math.max(0, statedCredits - totalCreditsEarned);

  // Quick preset questions handler
  const handleQuickQuestion = (question: string) => {
    const userMsg: Message = { id: String(Date.now()), sender: 'user', text: question };
    let aiReply = '';

    if (question.includes('لازم') || question.includes('الحرجة') || question.includes('إجبارية')) {
      if (curriculumAnalysis.criticalMustTakeCourses.length === 0) {
        aiReply = `ممتاز! بناءً على سجلك الأكاديمي الحالي، لا توجد مقررات حرجة متأخرة أو سلاسل معطلة. يمكنك اختيار المقررات المقترحة المتاحة لك بحرية.`;
      } else {
        const list = curriculumAnalysis.criticalMustTakeCourses
          .slice(0, 4)
          .map(
            (c, i) =>
              `${i + 1}. **${c.code}** (${c.title}) - ${c.credits} ساعات\n   • ${c.mustTakeReasonsAr.join('\n   • ')}`
          )
          .join('\n\n');
        aiReply = `🚨 **المقررات الحرجة التي (لازم لازم تنزلها) هذا الفصل:**\n\n${list}\n\n⚠️ **نصيحة المرشد:** إهمال هذه المقررات سيؤدي إلى تعطيل سلاسل مقررات لاحقة أو تأخير تخرجك سنة كاملة نظراً لطرح بعضها سنوياً فقط!`;
      }
    } else if (question.includes('ترمين') || question.includes('فصلين')) {
      const bothList = curriculumAnalysis.bothTermsCourses
        .slice(0, 6)
        .map((c) => `• ${c.code} (${c.title}) - مستوى ${c.level}`)
        .join('\n');
      aiReply = `🟢 **المقررات التي تفتح في الترمين (خريف وربيع - Both Semesters):**\n\n${bothList}\n\n💡 **ميزة هذه المقررات:** تشمل الإعداد العام والعلوم الأساسية (مثل الرياضيات، الفيزياء، الثقافة الإسلامية، البرمجة التأسيسية). هذه المقررات مرنة جداً ويمكنك تأجيلها أو تعويضها في أي فصل دون تعطيل تخرجك.`;
    } else if (question.includes('ترم واحد') || question.includes('فصل واحد') || question.includes('سنوي')) {
      const singleList = curriculumAnalysis.singleTermCourses
        .slice(0, 6)
        .map((c) => `• ${c.code} (${c.title}) - ${c.frequencyLabelAr}`)
        .join('\n');
      aiReply = `⚠️ **المقررات التي تفتح في ترم واحد فقط (Annual Offering):**\n\n${singleList}\n\n🚨 **تحذير أكاديمي:** المقررات التخصصية المتقدمة ومشاريع التخرج لا تُطرح إلا مرة واحدة في العام الأكاديمي (الخريف فقط أو الربيع فقط). إذا فاتك التسجيل فيها هذا الفصل، ستضطر للانتظار سنة كاملة (فصلين دراسيين) لإعادة طرحها!`;
    } else if (question.includes('المتبقية') || question.includes('الساعات')) {
      aiReply = `بناءً على سجلك الأكاديمي، أنجزت حتى الآن **${totalCreditsEarned}** ساعة معتمدة من أصل **${statedCredits}** ساعة. يتبقى لك **${creditsRemaining}** ساعة معتمدة للتخرج (حوالي ${Math.ceil(
        creditsRemaining / 15
      )} فصول دراسية اعتيادية). مستواك التقديري الحالي: المستوى ${curriculumAnalysis.estimatedCurrentLevel}.`;
    } else if (question.includes('استثناء') || question.includes('ممتلئة') || question.includes('override')) {
      aiReply = `إذا واجهت شعبة ممتلئة كمتطلب تخرج، يمكنك تقديم طلب استثناء رسمي لرئيس القسم (Screen S4). سيقوم النظام آلياً بصياغة خطاب رسمي يوضح أنك خريج ويحفظ سلتك لمدة 24 ساعة.`;
    } else {
      aiReply = `تم استلام استفسارك! أنصحك بمراجعة تبويب "مواد لازم تنزلها" لمعرفة المقررات المفتاحية لهذا الفصل، وتبويب "دورية الطرح" لمعرفة المواد التي لا تطرح إلا مرة واحدة في السنة.`;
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

  // Filtered list for Offerings Tab
  const displayedOfferings = useMemo(() => {
    if (offeringFilter === 'SINGLE') return curriculumAnalysis.singleTermCourses;
    if (offeringFilter === 'BOTH') return curriculumAnalysis.bothTermsCourses;
    return [...curriculumAnalysis.singleTermCourses, ...curriculumAnalysis.bothTermsCourses].sort(
      (a, b) => a.level - b.level
    );
  }, [curriculumAnalysis, offeringFilter]);

  if (!isOpen) return null;

  return (
    <div className="upm-advisor fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200 text-slate-800 font-sans">
      {/* ========================================================================= */}
      {/* DRAWER HEADER                                                             */}
      {/* ========================================================================= */}
      <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between flex-shrink-0 shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center text-amber-300">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-1.5 m-0">
              <span>المرشد الأكاديمي الذكي</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-mono">
                AI Advisor
              </span>
            </h3>
            <p className="text-[11px] text-indigo-200 m-0 mt-0.5">
              {department} Track · دورية الطرح والمقررات الحرجة
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-indigo-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          title="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* ========================================================================= */}
      {/* STUDENT CONTEXT SUMMARY STRIP                                            */}
      {/* ========================================================================= */}
      <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
        <div className="flex items-center gap-1.5">
          <GraduationCap className="w-4 h-4 text-indigo-600" />
          <span>
            المنجز: <strong>{totalCreditsEarned}</strong> / {statedCredits} ساعة
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded font-mono font-bold">
            المستوى {curriculumAnalysis.estimatedCurrentLevel}
          </span>
          <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-mono font-bold">
            متبقي: {creditsRemaining} ساعة
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* THREE INTERACTIVE TABS                                                    */}
      {/* ========================================================================= */}
      <div className="flex items-center border-b border-slate-200 bg-white p-1 gap-1 flex-shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`flex-1 py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>المحادثة والإرشاد</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('mustTake')}
          className={`flex-1 py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer relative ${
            activeTab === 'mustTake'
              ? 'bg-red-600 text-white shadow-xs'
              : 'text-red-700 hover:bg-red-50'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-amber-300" />
          <span>مواد لازم تنزلها</span>
          {curriculumAnalysis.criticalMustTakeCourses.length > 0 && (
            <span
              className={`text-[9px] px-1.5 rounded-full font-bold ${
                activeTab === 'mustTake' ? 'bg-white text-red-700' : 'bg-red-600 text-white'
              }`}
            >
              {curriculumAnalysis.criticalMustTakeCourses.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('offerings')}
          className={`flex-1 py-2 px-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'offerings'
              ? 'bg-slate-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 text-indigo-400" />
          <span>ترم واحد vs ترمين</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: MUST-TAKE CRITICAL BOTTLENECK COURSES                             */}
      {/* ========================================================================= */}
      {activeTab === 'mustTake' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900 leading-relaxed flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold">لماذا هذه المقررات يجب تسجيلها فوراً؟</strong>
              هذه المقررات حاسمة لمسارك لأنها إما تفتح سلاسل مقررات لاحقة، أو تُطرح مرة واحدة في السنة (ترم واحد)، أو متأخرة عن مستواك الحالي.
            </div>
          </div>

          {curriculumAnalysis.criticalMustTakeCourses.length === 0 ? (
            <div className="text-center py-10 bg-white rounded-xl border border-slate-200 p-6">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-slate-800 m-0">جدولك يسير في المسار الصحيح!</h4>
              <p className="text-xs text-slate-500 mt-1 m-0">
                لا توجد مقررات حرجة معطلة أو متأخرة في سجلك حالياً. يمكنك تسجيل المقررات المقترحة بحرية.
              </p>
            </div>
          ) : (
            curriculumAnalysis.criticalMustTakeCourses.map((course) => (
              <div
                key={course.code}
                className="bg-white border-2 border-red-200 hover:border-red-400 rounded-xl p-3.5 shadow-xs transition-all space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-extrabold text-sm text-slate-900 font-mono">
                        {course.code}
                      </span>
                      <span className="text-[10px] bg-red-100 text-red-800 font-bold px-1.5 py-0.2 rounded border border-red-200">
                        مستوى {course.level}
                      </span>
                      <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-1.5 py-0.2 rounded font-mono">
                        {course.credits} ساعات
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800 mt-0.5">
                      {course.title}
                    </div>
                  </div>

                  {/* Offering Tag */}
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      course.frequency === 'FALL_ONLY'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    }`}
                  >
                    {course.frequencyLabelAr}
                  </span>
                </div>

                {/* Specific Reasons Why Student Must Take This Course */}
                <div className="bg-red-50/70 rounded-lg p-2.5 border border-red-100 space-y-1">
                  <div className="text-[11px] font-bold text-red-900 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-red-600" />
                    <span>أسباب الأولوية القصوى:</span>
                  </div>
                  <ul className="text-[11px] text-red-800 list-disc list-inside space-y-0.5 m-0 p-0">
                    {course.mustTakeReasonsAr.map((reason, idx) => (
                      <li key={idx} className="leading-snug">
                        {reason}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action button: browse in catalog */}
                {onBrowseCourse && (
                  <button
                    type="button"
                    onClick={() => {
                      onBrowseCourse(course.code);
                      onClose();
                    }}
                    className="w-full text-center text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 py-1.5 rounded-lg border border-indigo-200 transition-colors cursor-pointer"
                  >
                    🔍 استعراض الشعب في دليل المقررات
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: OFFERING FREQUENCY (ترم واحد vs ترمين)                              */}
      {/* ========================================================================= */}
      {activeTab === 'offerings' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          {/* Explanation Header */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
              <span className="font-bold flex items-center gap-1 text-[11px] text-amber-900 mb-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                ترم واحد فقط (سنوي)
              </span>
              <p className="text-[10px] text-amber-800 m-0 leading-snug">
                تُطرح مرة في السنة (خريف أو ربيع). تفويتها يؤخر التخرج سنة كاملة!
              </p>
            </div>

            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
              <span className="font-bold flex items-center gap-1 text-[11px] text-emerald-900 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ترمين (خريف وربيع)
              </span>
              <p className="text-[10px] text-emerald-800 m-0 leading-snug">
                مقررات مرنة (علوم أساسية وعامة) متاحة كل فصل يسهل تعويضها.
              </p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setOfferingFilter('ALL')}
              className={`flex-1 py-1 rounded font-bold transition-colors cursor-pointer text-center ${
                offeringFilter === 'ALL'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              الكل ({curriculumAnalysis.singleTermCourses.length + curriculumAnalysis.bothTermsCourses.length})
            </button>
            <button
              type="button"
              onClick={() => setOfferingFilter('SINGLE')}
              className={`flex-1 py-1 rounded font-bold transition-colors cursor-pointer text-center ${
                offeringFilter === 'SINGLE'
                  ? 'bg-amber-600 text-white'
                  : 'text-amber-800 hover:bg-amber-50'
              }`}
            >
              ترم واحد فقط ({curriculumAnalysis.singleTermCourses.length})
            </button>
            <button
              type="button"
              onClick={() => setOfferingFilter('BOTH')}
              className={`flex-1 py-1 rounded font-bold transition-colors cursor-pointer text-center ${
                offeringFilter === 'BOTH'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              ترمين ({curriculumAnalysis.bothTermsCourses.length})
            </button>
          </div>

          {/* Offerings List */}
          <div className="space-y-2">
            {displayedOfferings.map((c) => {
              const isSingle = c.frequency === 'FALL_ONLY' || c.frequency === 'SPRING_ONLY';
              const isPassed = completedCodes.has(normalizeCourseCode(c.code));

              return (
                <div
                  key={c.code}
                  className={`p-3 rounded-xl border bg-white flex items-center justify-between gap-3 text-xs ${
                    isPassed
                      ? 'opacity-60 bg-slate-50 border-slate-200'
                      : isSingle
                      ? 'border-amber-200 hover:border-amber-400'
                      : 'border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold font-mono text-slate-900">{c.code}</span>
                      <span className="text-[10px] text-slate-500">مستوى {c.level}</span>
                      {isPassed && (
                        <span className="text-[9px] bg-slate-200 text-slate-700 px-1 rounded font-bold">
                          مجتاز ✓
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 truncate max-w-[240px]">
                      {c.title}
                    </div>
                    {c.unlocksCount > 0 && (
                      <div className="text-[10px] text-indigo-700 font-semibold mt-0.5">
                        ⚡ يفتح {c.unlocksCount} مقررات لاحقة
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isSingle
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      }`}
                    >
                      {c.frequencyLabelAr}
                    </span>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                      {c.credits} ساعات
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SMART ADVISOR CHAT                                                 */}
      {/* ========================================================================= */}
      {activeTab === 'chat' && (
        <>
          {/* Quick Smart Insight Alert */}
          {curriculumAnalysis.criticalMustTakeCourses.length > 0 && (
            <div className="p-3 m-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-950 flex items-start gap-2">
              <Flame className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">تنبيه ذكي: لديك مقررات حرجة عاجلة!</strong>
                تم رصد ({curriculumAnalysis.criticalMustTakeCourses.length}) مقررات ذات أولوية قصوى.
                اضغط على تبويب <strong>"مواد لازم تنزلها"</strong> للاطلاع عليها فوراً.
              </div>
            </div>
          )}

          {/* Chat Messages Stream */}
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
                  className={`max-w-[85%] p-3 rounded-2xl leading-relaxed whitespace-pre-line text-xs ${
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

          {/* Quick Action Suggestion Buttons */}
          <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-1.5">
            <button
              onClick={() => handleQuickQuestion('ما هي المواد التي لازم لازم أنزلها هذا الفصل؟')}
              className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-50 border border-red-300 hover:bg-red-100 text-red-800 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
            >
              <Flame className="w-3 h-3 text-red-600" />
              <span>مواد لازم أنزلها</span>
            </button>
            <button
              onClick={() => handleQuickQuestion('ما هي المواد التي تفتح في ترم واحد فقط؟')}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Clock className="w-3 h-3 text-amber-600" />
              <span>ترم واحد فقط</span>
            </button>
            <button
              onClick={() => handleQuickQuestion('ما هي المواد التي تفتح في ترمين؟')}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-emerald-900 transition-colors cursor-pointer flex items-center gap-1"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>ترمين (خريف وربيع)</span>
            </button>
            <button
              onClick={() => handleQuickQuestion('كم عدد الساعات المتبقية لي للتخرج؟')}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-slate-300 hover:border-indigo-400 text-slate-700 hover:text-indigo-600 transition-colors cursor-pointer flex items-center gap-1"
            >
              <HelpCircle className="w-3 h-3 text-slate-400" />
              <span>الساعات المتبقية</span>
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

          {/* Chat Input Form */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="اسأل المرشد الأكاديمي عن المواد وتأخير التخرج..."
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-sans"
            />
            <button
              type="submit"
              className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
              title="إرسال"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
