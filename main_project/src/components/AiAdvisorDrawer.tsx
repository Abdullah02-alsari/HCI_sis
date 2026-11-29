import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { StudentTranscript } from '../types/transcript';
import type { StudyPlan } from '../types/studyPlan';
import { studyPlans } from '../data/studyPlansData';
import { normalizeCourseCode } from '../utils/studyPlan';
import { analyzeCurriculumOfferingAndBottlenecks } from '../utils/courseOffering';
import {
  AlertTriangle,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Flame,
  GraduationCap,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

type AdvisorTab = 'chat' | 'mustTake' | 'offerings';
type OfferingFilter = 'ALL' | 'SINGLE' | 'BOTH';
type AdvisorIntent = 'critical' | 'single' | 'both' | 'credits' | 'override' | 'general';

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
}

interface AiAdvisorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transcript: StudentTranscript | null;
  department: string;
  language: 'ar' | 'en';
  onOpenOverrideModal?: () => void;
  onBrowseCourse?: (courseCode: string) => void;
}

const welcomeMessage = (isArabic: boolean, department: string) => isArabic
  ? `مرحباً بك. أنا مرشدك الأكاديمي الذكي. راجعت سجلك وخطتك لتخصص ${department}، ويمكنني مساعدتك في المقررات ذات الأولوية، ودورية طرحها، والساعات المتبقية. كيف أساعدك؟`
  : `Welcome. I’m your academic advisor. I’ve reviewed your ${department} plan and can help you spot priority courses, understand term availability, and estimate your remaining credits. What would you like to check?`;

export const AiAdvisorDrawer = ({
  isOpen,
  onClose,
  transcript,
  department,
  language,
  onOpenOverrideModal,
  onBrowseCourse,
}: AiAdvisorDrawerProps) => {
  const isArabic = language === 'ar';
  const t = (ar: string, en: string) => isArabic ? ar : en;
  const [activeTab, setActiveTab] = useState<AdvisorTab>('chat');
  const [offeringFilter, setOfferingFilter] = useState<OfferingFilter>('ALL');
  const [messages, setMessages] = useState<Message[]>(() => [
    { id: 'welcome', sender: 'ai', text: welcomeMessage(isArabic, department) },
  ]);
  const [inputVal, setInputVal] = useState('');
  const messageIdCounter = useRef(0);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeTab]);

  const activePlan: StudyPlan | null = useMemo(() => {
    const dept = (department || 'AI').toUpperCase();
    return (
      studyPlans.find((plan) => plan.majorCode === dept && plan.id === 'ai-v2') ??
      studyPlans.find((plan) => plan.majorCode === dept) ??
      studyPlans[0] ??
      null
    );
  }, [department]);

  const completedCodes = useMemo(() => {
    const completed = new Set<string>();
    if (!transcript) return completed;
    for (const term of transcript.terms) {
      for (const course of term.courses) {
        if (course.status === 'Passed') completed.add(normalizeCourseCode(course.courseCode));
      }
    }
    return completed;
  }, [transcript]);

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

  const displayedOfferings = useMemo(() => {
    if (offeringFilter === 'SINGLE') return curriculumAnalysis.singleTermCourses;
    if (offeringFilter === 'BOTH') return curriculumAnalysis.bothTermsCourses;
    return [...curriculumAnalysis.singleTermCourses, ...curriculumAnalysis.bothTermsCourses]
      .sort((first, second) => first.level - second.level);
  }, [curriculumAnalysis, offeringFilter]);

  const resolveIntent = (question: string): AdvisorIntent => {
    const normalized = question.toLocaleLowerCase();
    if (
      question.includes('لازم') || question.includes('الحرجة') || question.includes('إجبارية') ||
      /critical|must[- ]?take|urgent|priority|bottleneck/.test(normalized)
    ) return 'critical';
    if (
      question.includes('ترمين') || question.includes('فصلين') ||
      /both terms|two semesters|every semester/.test(normalized)
    ) return 'both';
    if (
      question.includes('ترم واحد') || question.includes('فصل واحد') || question.includes('سنوي') ||
      /single term|one term|annual|once a year|fall only|spring only/.test(normalized)
    ) return 'single';
    if (
      question.includes('المتبقية') || question.includes('الساعات') ||
      /remaining credits|credits left|graduate|graduation/.test(normalized)
    ) return 'credits';
    if (
      question.includes('استثناء') || question.includes('ممتلئة') || question.includes('override') ||
      /full section|closed section|registration exception/.test(normalized)
    ) return 'override';
    return 'general';
  };

  const handleQuickQuestion = (question: string, intent?: AdvisorIntent) => {
    const userMessage: Message = { id: `user-${messageIdCounter.current++}`, sender: 'user', text: question };
    const selectedIntent = intent ?? resolveIntent(question);
    let response: string;

    if (selectedIntent === 'critical') {
      if (curriculumAnalysis.criticalMustTakeCourses.length === 0) {
        response = t(
          'لا توجد مقررات حرجة متأخرة أو سلاسل معطلة في خطتك حالياً. يمكنك التركيز على المقررات المتاحة التي تناسب جدولك.',
          'There are no delayed bottleneck courses in your current plan. You can focus on the eligible courses that fit your schedule.',
        );
      } else {
        const list = curriculumAnalysis.criticalMustTakeCourses.slice(0, 4).map((course, index) => {
          const reasons = isArabic ? course.mustTakeReasonsAr : course.mustTakeReasonsEn;
          return `${index + 1}. **${course.code}** · ${course.title} · ${course.credits} ${t('ساعات', 'credits')}\n${reasons.map((reason) => `• ${reason}`).join('\n')}`;
        }).join('\n\n');
        response = t(
          `المقررات ذات الأولوية هذا الفصل:\n\n${list}\n\nراجع المتطلبات السابقة ومواعيد طرح كل مقرر قبل التسجيل.`,
          `Priority courses to consider this term:\n\n${list}\n\nCheck each prerequisite and offering term before registering.`,
        );
      }
    } else if (selectedIntent === 'both') {
      const list = curriculumAnalysis.bothTermsCourses.slice(0, 6)
        .map((course) => `• **${course.code}** · ${course.title} · ${t('المستوى', 'Level')} ${course.level}`)
        .join('\n');
      response = t(
        `المقررات التي تُطرح في الفصلين:\n\n${list || 'لا توجد مقررات ضمن هذه الفئة.'}\n\nتمنحك هذه المقررات مرونة أكبر في اختيار الفصل.`,
        `Courses offered in both terms:\n\n${list || 'No courses are listed in this category.'}\n\nThese courses give you more flexibility when planning your term.`,
      );
    } else if (selectedIntent === 'single') {
      const list = curriculumAnalysis.singleTermCourses.slice(0, 6)
        .map((course) => `• **${course.code}** · ${course.title} · ${isArabic ? course.frequencyLabelAr : course.frequencyLabelEn}`)
        .join('\n');
      response = t(
        `المقررات التي تُطرح مرة واحدة في السنة:\n\n${list || 'لا توجد مقررات ضمن هذه الفئة.'}\n\nتحقق من الفصل المحدد للمقرر حتى لا يتأخر تسجيله إلى العام التالي.`,
        `Courses offered once per academic year:\n\n${list || 'No courses are listed in this category.'}\n\nCheck each course’s term so a missed offering does not delay your sequence.`,
      );
    } else if (selectedIntent === 'credits') {
      response = t(
        `أنجزت ${totalCreditsEarned} من أصل ${statedCredits} ساعة معتمدة، ويتبقى ${creditsRemaining} ساعة. التقدير الحالي للمستوى: ${curriculumAnalysis.estimatedCurrentLevel}.`,
        `You have completed ${totalCreditsEarned} of ${statedCredits} credits, with ${creditsRemaining} remaining. Your estimated current level is ${curriculumAnalysis.estimatedCurrentLevel}.`,
      );
    } else if (selectedIntent === 'override') {
      response = t(
        'إذا كانت الشعبة ممتلئة لمقرر مطلوب، يمكنك تقديم طلب استثناء رسمي للقسم. استخدم زر طلب الاستثناء لفتح النموذج.',
        'If a required course section is full, you can submit an official department exception request. Use the request action to open the form.',
      );
    } else {
      response = t(
        'أستطيع مساعدتك في تحديد المقررات ذات الأولوية، ومواعيد طرحها، والساعات المتبقية. اختر أحد الأسئلة المقترحة أو اسألني مباشرة.',
        'I can help identify priority courses, term availability, and remaining credits. Choose a suggested question or ask me directly.',
      );
    }

    const aiMessage: Message = { id: `advisor-${messageIdCounter.current++}`, sender: 'ai', text: response };
    setMessages((previous) => [...previous, userMessage, aiMessage]);
  };

  const handleSendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!inputVal.trim()) return;
    handleQuickQuestion(inputVal.trim());
    setInputVal('');
  };

  if (!isOpen) return null;

  const visibleMessages = messages.map((message) => (
    message.id === 'welcome'
      ? { ...message, text: welcomeMessage(isArabic, department) }
      : message
  ));
  const tabs: { id: AdvisorTab; label: string; shortLabel: string; icon: typeof Bot }[] = [
    { id: 'chat', label: t('المحادثة والإرشاد', 'Chat and guidance'), shortLabel: t('المحادثة', 'Chat'), icon: Bot },
    { id: 'mustTake', label: t('مقررات ذات أولوية', 'Priority courses'), shortLabel: t('الأولوية', 'Priority'), icon: Flame },
    { id: 'offerings', label: t('دورية الطرح', 'Course offerings'), shortLabel: t('الطرح', 'Offerings'), icon: CalendarDays },
  ];

  const promptActions: { label: string; question: string; intent: AdvisorIntent; icon: typeof Bot; tone: string }[] = [
    { label: t('مقررات الأولوية', 'Priority courses'), question: t('ما هي مقررات الأولوية هذا الفصل؟', 'Which courses should I prioritize this term?'), intent: 'critical', icon: Flame, tone: 'priority' },
    { label: t('طرح سنوي', 'Annual offerings'), question: t('ما المقررات التي تُطرح مرة واحدة في السنة؟', 'Which courses are offered once a year?'), intent: 'single', icon: Clock3, tone: 'annual' },
    { label: t('الفصلان', 'Both terms'), question: t('ما المقررات التي تُطرح في الفصلين؟', 'Which courses are offered in both terms?'), intent: 'both', icon: CheckCircle2, tone: 'flexible' },
    { label: t('الساعات المتبقية', 'Credits remaining'), question: t('كم ساعة متبقية لي للتخرج؟', 'How many credits do I have left?'), intent: 'credits', icon: GraduationCap, tone: 'credits' },
  ];

  return (
    <div
      className="advisor-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="upm-advisor-redesign"
        role="dialog"
        aria-modal="true"
        aria-labelledby="advisor-title"
        dir={isArabic ? 'rtl' : 'ltr'}
        lang={language}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="advisor-header">
          <span className="advisor-mark"><Sparkles size={18} /></span>
          <div className="advisor-header-copy">
            <div className="advisor-title-line">
              <h2 id="advisor-title">{t('المرشد الأكاديمي', 'Academic advisor')}</h2>
              <span className="advisor-ai-tag">AI</span>
            </div>
            <p>{t(`إرشاد أكاديمي · ${department}`, `Academic guidance · ${department}`)}</p>
          </div>
          <button type="button" className="advisor-close" onClick={onClose} aria-label={t('إغلاق المرشد', 'Close advisor')}>
            <X size={18} />
          </button>
        </header>

        <div className="advisor-context">
          <div><GraduationCap size={15} /><span>{t('المنجز', 'Completed')}</span><strong>{totalCreditsEarned}/{statedCredits}</strong><small>{t('ساعة', 'cr')}</small></div>
          <div><CalendarDays size={14} /><span>{t('المستوى', 'Level')}</span><strong>{curriculumAnalysis.estimatedCurrentLevel}</strong></div>
          <div><Clock3 size={14} /><span>{t('المتبقي', 'Remaining')}</span><strong>{creditsRemaining}</strong><small>{t('ساعة', 'cr')}</small></div>
        </div>

        <nav className="advisor-tabs" aria-label={t('أقسام المرشد', 'Advisor sections')}>
          {tabs.map(({ id, label, shortLabel, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`advisor-tab ${activeTab === id ? 'is-active' : ''} ${id === 'mustTake' ? 'is-priority' : ''}`}
              aria-current={activeTab === id ? 'page' : undefined}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={15} />
              <span className="advisor-tab-long">{label}</span>
              <span className="advisor-tab-short">{shortLabel}</span>
              {id === 'mustTake' && curriculumAnalysis.criticalMustTakeCourses.length > 0 && (
                <strong className="advisor-tab-count">{curriculumAnalysis.criticalMustTakeCourses.length}</strong>
              )}
            </button>
          ))}
        </nav>

        {activeTab === 'chat' && (
          <section className="advisor-chat-panel">
            {curriculumAnalysis.criticalMustTakeCourses.length > 0 && (
              <div className="advisor-alert">
                <Flame size={16} />
                <p>
                  <strong>{t('لديك مقررات تستحق الانتباه', 'Some courses need attention')}</strong>
                  <span>{t(
                    `رُصد ${curriculumAnalysis.criticalMustTakeCourses.length} مقرر ذي أولوية في خطتك.`,
                    `${curriculumAnalysis.criticalMustTakeCourses.length} priority courses were found in your plan.`,
                  )}</span>
                </p>
                <button type="button" onClick={() => setActiveTab('mustTake')}>{t('عرض', 'View')}</button>
              </div>
            )}

            <div className="advisor-chat-scroll" aria-live="polite" aria-relevant="additions">
              {visibleMessages.map((message) => (
                <article className={`advisor-message ${message.sender}`} key={message.id}>
                  <span className={`advisor-avatar ${message.sender}`}>
                    {message.sender === 'ai' ? <Bot size={15} /> : t('أ', 'You')}
                  </span>
                  <div className="advisor-message-content">
                    {message.sender === 'ai' && <span className="advisor-message-label">{t('المرشد', 'Advisor')}</span>}
                    <div className="advisor-bubble">
                      {message.text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
                        part.startsWith('**') && part.endsWith('**')
                          ? <strong key={index}>{part.slice(2, -2)}</strong>
                          : <span key={index}>{part}</span>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
              <div ref={chatEndRef} />
            </div>

            <div className="advisor-prompts">
              <div className="advisor-prompts-heading">
                <span>{t('أسئلة مقترحة', 'Suggested questions')}</span>
                <ChevronRight size={13} />
              </div>
              <div className="advisor-prompt-grid">
                {promptActions.map(({ label, question, intent, icon: Icon, tone }) => (
                  <button
                    type="button"
                    className={`advisor-prompt ${tone}`}
                    key={intent}
                    onClick={() => handleQuickQuestion(question, intent)}
                  >
                    <Icon size={13} /><span>{label}</span>
                  </button>
                ))}
              </div>
              {onOpenOverrideModal && (
                <button
                  type="button"
                  className="advisor-override-link"
                  onClick={() => {
                    onClose();
                    onOpenOverrideModal();
                  }}
                >
                  {t('طلب استثناء لشعبة ممتلئة', 'Request an exception for a full section')}
                </button>
              )}
            </div>

            <form className="advisor-composer" onSubmit={handleSendMessage}>
              <input
                type="text"
                value={inputVal}
                onChange={(event) => setInputVal(event.target.value)}
                placeholder={t('اسأل عن الخطة أو المقررات...', 'Ask about your plan or courses…')}
                aria-label={t('اكتب سؤالك للمرشد', 'Ask the advisor a question')}
              />
              <button type="submit" disabled={!inputVal.trim()} aria-label={t('إرسال السؤال', 'Send question')}>
                <Send size={16} />
              </button>
            </form>
          </section>
        )}

        {activeTab === 'mustTake' && (
          <section className="advisor-tab-panel">
            <div className="advisor-panel-intro priority">
              <span className="advisor-intro-icon"><AlertTriangle size={17} /></span>
              <div>
                <h3>{t('مقررات تستحق الأولوية', 'Courses to prioritize')}</h3>
                <p>{t(
                  'تُظهر هذه القائمة المقررات المؤهلة التي قد تؤثر على تسلسل خطتك أو موعد تخرجك.',
                  'These eligible courses may affect your course sequence or graduation timeline.',
                )}</p>
              </div>
            </div>

            {curriculumAnalysis.criticalMustTakeCourses.length === 0 ? (
              <div className="advisor-empty">
                <CheckCircle2 size={26} />
                <strong>{t('خطتك تسير بشكل جيد', 'Your plan is on track')}</strong>
                <p>{t('لا توجد مقررات أولوية متأخرة في السجل الحالي.', 'There are no delayed priority courses in the current transcript.')}</p>
              </div>
            ) : (
              <div className="advisor-course-list">
                {curriculumAnalysis.criticalMustTakeCourses.map((course) => (
                  <article className="advisor-course-card" key={course.code}>
                    <div className="advisor-course-heading">
                      <div className="advisor-course-title">
                        <div className="advisor-course-tags">
                          <code>{course.code}</code>
                          <span>{t(`المستوى ${course.level}`, `Level ${course.level}`)}</span>
                          <span>{course.credits} {t('ساعات', 'cr')}</span>
                        </div>
                        <h4>{course.title}</h4>
                      </div>
                      <span className={`advisor-frequency ${course.frequency === 'BOTH_TERMS' ? 'flexible' : 'annual'}`}>
                        {isArabic ? course.frequencyLabelAr : course.frequencyLabelEn}
                      </span>
                    </div>
                    <div className="advisor-reasons">
                      <strong><Flame size={13} />{t('سبب الأولوية', 'Why it matters')}</strong>
                      <ul>
                        {(isArabic ? course.mustTakeReasonsAr : course.mustTakeReasonsEn).map((reason, index) => (
                          <li key={`${course.code}-${index}`}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                    {onBrowseCourse && (
                      <button
                        type="button"
                        className="advisor-browse"
                        onClick={() => {
                          onBrowseCourse(course.code);
                          onClose();
                        }}
                      >
                        {t('استعراض الشعب في دليل المقررات', 'Browse course sections')}
                        <ChevronRight size={14} />
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'offerings' && (
          <section className="advisor-tab-panel">
            <div className="advisor-panel-intro">
              <span className="advisor-intro-icon"><CalendarDays size={17} /></span>
              <div>
                <h3>{t('دورية طرح المقررات', 'Course offering frequency')}</h3>
                <p>{t(
                  'تحقق من موعد طرح كل مقرر عند التخطيط للفصول القادمة.',
                  'Check when each course is offered as you plan future terms.',
                )}</p>
              </div>
            </div>

            <div className="advisor-offering-guide">
              <div className="annual">
                <Clock3 size={15} />
                <div><strong>{t('فصل واحد في السنة', 'Once a year')}</strong><span>{t('راجع الفصل المحدد قبل تأجيل المقرر.', 'Check its term before postponing it.')}</span></div>
              </div>
              <div className="flexible">
                <CheckCircle2 size={15} />
                <div><strong>{t('الفصلان', 'Both terms')}</strong><span>{t('مرونة أكبر في اختيار موعد التسجيل.', 'More flexibility when choosing a term.')}</span></div>
              </div>
            </div>

            <div className="advisor-offering-filters" role="group" aria-label={t('تصفية دورية الطرح', 'Filter course offerings')}>
              <button type="button" className={offeringFilter === 'ALL' ? 'is-active' : ''} onClick={() => setOfferingFilter('ALL')}>
                {t('الكل', 'All')} <span>{curriculumAnalysis.singleTermCourses.length + curriculumAnalysis.bothTermsCourses.length}</span>
              </button>
              <button type="button" className={offeringFilter === 'SINGLE' ? 'is-active' : ''} onClick={() => setOfferingFilter('SINGLE')}>
                {t('فصل واحد', 'Once a year')} <span>{curriculumAnalysis.singleTermCourses.length}</span>
              </button>
              <button type="button" className={offeringFilter === 'BOTH' ? 'is-active' : ''} onClick={() => setOfferingFilter('BOTH')}>
                {t('الفصلان', 'Both terms')} <span>{curriculumAnalysis.bothTermsCourses.length}</span>
              </button>
            </div>

            {displayedOfferings.length === 0 ? (
              <div className="advisor-empty"><CalendarDays size={24} /><strong>{t('لا توجد مقررات في هذه الفئة', 'No courses in this category')}</strong></div>
            ) : (
              <div className="advisor-offering-list">
                {displayedOfferings.map((course) => {
                  const isSingle = course.frequency === 'FALL_ONLY' || course.frequency === 'SPRING_ONLY';
                  const isPassed = completedCodes.has(normalizeCourseCode(course.code));
                  return (
                    <article className={`advisor-offering-row ${isPassed ? 'is-passed' : ''}`} key={course.code}>
                      <div className="advisor-offering-course">
                        <div className="advisor-offering-identity">
                          <code>{course.code}</code>
                          <span>{t(`المستوى ${course.level}`, `Level ${course.level}`)}</span>
                          {isPassed && <strong><CheckCircle2 size={11} />{t('مجتاز', 'Passed')}</strong>}
                        </div>
                        <h4>{course.title}</h4>
                        {course.unlocksCount > 0 && (
                          <small>{t(
                            `يفتح ${course.unlocksCount} مقررات لاحقة`,
                            `Unlocks ${course.unlocksCount} future courses`,
                          )}</small>
                        )}
                      </div>
                      <div className="advisor-offering-meta">
                        <span className={`advisor-frequency ${isSingle ? 'annual' : 'flexible'}`}>
                          {isArabic ? course.frequencyLabelAr : course.frequencyLabelEn}
                        </span>
                        <span className="advisor-offering-credits">{course.credits} {t('ساعات', 'cr')}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </aside>
    </div>
  );
};
