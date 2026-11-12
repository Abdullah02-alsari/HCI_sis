import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpLeft,
  BookOpen,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  GraduationCap,
  Languages,
  Moon,
  Send,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { StudentTranscript } from '../../../types/transcript';
import type { StudyPlan } from '../../../types/studyPlan';
import { studyPlans } from '../../../data/studyPlansData';
import { DEMO_TRANSCRIPTS } from '../../../services/transcriptService';
import { analyzeCurriculumOfferingAndBottlenecks } from '../../../utils/courseOffering';
import { normalizeCourseCode } from '../../../utils/studyPlan';
import './_group.css';
import './Redesign.css';

type Area = 'chat' | 'critical' | 'offerings';
type Filter = 'ALL' | 'SINGLE' | 'BOTH';
type Message = { id: number; from: 'advisor' | 'student'; text: string };

const transcript: StudentTranscript = DEMO_TRANSCRIPTS['441019283'];
const prompts = [
  { key: 'critical', ar: 'ما المواد ذات الأولوية هذا الفصل؟', en: 'Which courses should I prioritize this term?' },
  { key: 'single', ar: 'ما المقررات التي تطرح مرة واحدة؟', en: 'Which courses are offered once a year?' },
  { key: 'both', ar: 'ما المواد المتاحة في الفصلين؟', en: 'Which courses run in both semesters?' },
  { key: 'credits', ar: 'كم ساعة متبقية لي؟', en: 'How many credits do I have left?' },
];

function findPlan(department: string): StudyPlan | null {
  const code = (department || 'AI').toUpperCase();
  return studyPlans.find((plan) => plan.majorCode === code && plan.id === 'ai-v2')
    ?? studyPlans.find((plan) => plan.majorCode === code)
    ?? studyPlans[0]
    ?? null;
}

function courseSummary(course: { code: string; title: string; frequencyLabelAr: string; frequencyLabelEn: string }, locale: 'ar' | 'en') {
  return `${course.code} — ${course.title} · ${locale === 'ar' ? course.frequencyLabelAr : course.frequencyLabelEn}`;
}

export function Redesign() {
  const [area, setArea] = useState<Area>('chat');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [locale, setLocale] = useState<'ar' | 'en'>('ar');
  const [dark, setDark] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      from: 'advisor',
      text: 'أهلاً بك. راجعت خطتك وسجلك الأكاديمي. يمكنني مساعدتك في ترتيب أولويات التسجيل، أو توضيح دورية طرح المقررات ومتطلباتها.',
    },
  ]);
  const plan = useMemo(() => findPlan(transcript.department), []);
  const completedCodes = useMemo(() => {
    const passed = new Set<string>();
    transcript.terms.forEach((term) => term.courses.forEach((course) => {
      if (course.status === 'Passed') passed.add(normalizeCourseCode(course.courseCode));
    }));
    return passed;
  }, []);
  const analysis = useMemo(() => plan
    ? analyzeCurriculumOfferingAndBottlenecks(plan, completedCodes, 'Fall')
    : { criticalMustTakeCourses: [], singleTermCourses: [], bothTermsCourses: [], totalStatedCredits: 132, completedCredits: 0, estimatedCurrentLevel: 1 },
  [plan, completedCodes]);
  const completed = transcript.totalCreditsEarned || analysis.completedCredits;
  const stated = plan?.statedCredits || analysis.totalStatedCredits;
  const remaining = Math.max(0, stated - completed);
  const t = (ar: string, en: string) => locale === 'ar' ? ar : en;
  const displayed = filter === 'SINGLE' ? analysis.singleTermCourses
    : filter === 'BOTH' ? analysis.bothTermsCourses
      : [...analysis.singleTermCourses, ...analysis.bothTermsCourses].sort((a, b) => a.level - b.level);

  const answer = (question: string) => {
    const q = question.toLowerCase();
    if (question.includes('مرة واحدة') || question.includes('ترم واحد') || q.includes('once a year') || q.includes('single term')) {
      const courses = analysis.singleTermCourses.slice(0, 4);
      return courses.length
        ? `${t('هذه مقررات الخطة التي تُطرح في فصل واحد فقط:', 'These plan courses are offered in one semester only:')}\n${courses.map((course) => courseSummary(course, locale)).join('\n')}`
        : t('لا توجد مقررات أحادية الطرح في الخطة المعروضة.', 'No single-term courses were found in this plan.');
    }
    if (question.includes('الفصلين') || question.includes('ترمين') || q.includes('both semesters')) {
      const courses = analysis.bothTermsCourses.slice(0, 4);
      return `${t('من المقررات المتاحة في الفصلين:', 'Courses available in both semesters include:')}\n${courses.map((course) => courseSummary(course, locale)).join('\n')}`;
    }
    if (question.includes('ساعة') || q.includes('credit')) {
      return t(`أنجزت ${completed} ساعة من أصل ${stated}، ويتبقى ${remaining} ساعة حسب الخطة.`, `You have earned ${completed} of ${stated} plan credits; ${remaining} credits remain.`);
    }
    if (question.includes('استثناء') || q.includes('override')) {
      return t('يمكنك بدء طلب استثناء للقسم. ستحتاج إلى توضيح المقرر وسبب تعذّر التسجيل.', 'You can start a department override request. Include the course and why registration is blocked.');
    }
    const courses = analysis.criticalMustTakeCourses.slice(0, 3);
    return courses.length
      ? `${t('بحسب المتطلبات ودورية الطرح، ابدأ بمراجعة:', 'Based on prerequisites and offering frequency, review first:')}\n${courses.map((course) => `${course.code} — ${course.title}`).join('\n')}`
      : t('لا تظهر مقررات حرجة مؤهلة حالياً في التحليل. راجع تبويب دورية الطرح قبل اعتماد جدولك.', 'No eligible critical bottlenecks were identified. Review offering frequency before finalizing your schedule.');
  };

  const ask = (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    setMessages((previous) => [
      ...previous,
      { id: Date.now(), from: 'student', text: trimmed },
      { id: Date.now() + 1, from: 'advisor', text: answer(trimmed) },
    ]);
    setInput('');
  };

  const openOverride = () => ask(locale === 'ar' ? 'أريد طلب استثناء لمقرر' : 'I need a course override');

  return (
    <main className={`advisor-preview${dark ? ' is-dark' : ''}`} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <section className="advisor-shell" aria-label={t('المرشد الأكاديمي', 'Academic advisor')}>
        <header className="advisor-header">
          <div className="advisor-brand">
            <div className="advisor-mark"><GraduationCap size={21} strokeWidth={1.8} /></div>
            <div>
              <div className="advisor-eyebrow">UPM · STUDENT PORTAL</div>
              <h1>{t('المرشد الأكاديمي', 'Academic advisor')}</h1>
            </div>
            <span className="advisor-status"><i />{t('متصل بسجلك', 'Plan reviewed')}</span>
          </div>
          <div className="advisor-tools">
            <button type="button" className="tool-button" aria-label={t('تغيير اللغة', 'Change language')} onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}>
              <Languages size={16} /><span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
            <button type="button" className="tool-button theme-button" aria-label={t('تغيير المظهر', 'Toggle appearance')} onClick={() => setDark(!dark)}>
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button type="button" className="tool-button close-button" aria-label={t('إغلاق', 'Close')} onClick={() => {}}><X size={17} /></button>
          </div>
        </header>

        <div className="student-strip">
          <div className="student-id">
            <span className="student-avatar">ع</span>
            <div><strong>{t('طالب الذكاء الاصطناعي', 'Artificial Intelligence')}</strong><small>{transcript.studentId} <span>·</span> {t('خطة البكالوريوس', 'Bachelor plan')}</small></div>
          </div>
          <div className="progress-summary">
            <div className="credit-line"><span>{t('الساعات المنجزة', 'Credits earned')}</span><strong>{completed}<small> / {stated}</small></strong></div>
            <div className="credit-track"><i style={{ width: `${Math.min(100, (completed / stated) * 100)}%` }} /></div>
            <span className="remaining">{t(`متبقي ${remaining} ساعة`, `${remaining} credits remaining`)}</span>
          </div>
          <div className="level-chip"><span>{t('المستوى التقديري', 'Estimated level')}</span><strong>{analysis.estimatedCurrentLevel}</strong></div>
        </div>

        <div className="advisor-body">
          <section className="advisor-main">
            <nav className="advisor-tabs" aria-label={t('أقسام المرشد', 'Advisor areas')}>
              <button className={area === 'chat' ? 'active' : ''} type="button" onClick={() => setArea('chat')}><Bot size={16} />{t('المحادثة', 'Ask advisor')}</button>
              <button className={area === 'critical' ? 'active critical-tab' : ''} type="button" onClick={() => setArea('critical')}><AlertCircle size={16} />{t('أولوية التسجيل', 'Priority courses')}<b>{analysis.criticalMustTakeCourses.length}</b></button>
              <button className={area === 'offerings' ? 'active' : ''} type="button" onClick={() => setArea('offerings')}><CalendarDays size={16} />{t('دورية الطرح', 'Offering frequency')}</button>
            </nav>

            {area === 'chat' && (
              <div className="chat-panel">
                <div className="chat-intro">
                  <div className="advisor-avatar"><Sparkles size={17} /></div>
                  <div><strong>{t('مرشدك جاهز للمساعدة', 'Your advisor is ready')}</strong><p>{t('إجابات مرتبطة بخطتك الدراسية وسجلك.', 'Guidance grounded in your study plan and transcript.')}</p></div>
                </div>
                <div className="message-list" aria-live="polite">
                  {messages.map((message) => (
                    <div key={message.id} className={`message-row ${message.from === 'student' ? 'from-student' : ''}`}>
                      {message.from === 'advisor' && <span className="message-icon"><Bot size={14} /></span>}
                      <p>{message.text}</p>
                    </div>
                  ))}
                </div>
                <div className="quick-questions">
                  <span className="quick-label">{t('ابدأ بسؤال', 'QUICK QUESTIONS')}</span>
                  {prompts.map((prompt) => <button type="button" key={prompt.key} onClick={() => ask(prompt[locale])}>{prompt[locale]}<ChevronLeft size={14} /></button>)}
                  <button type="button" className="override-quick" onClick={openOverride}><BookOpen size={14} />{t('طلب استثناء لمقرر', 'Request a course override')}</button>
                </div>
                <form className="chat-form" onSubmit={(event) => { event.preventDefault(); ask(input); }}>
                  <input value={input} onChange={(event) => setInput(event.target.value)} placeholder={t('اكتب سؤالك عن خطتك أو مقرراتك…', 'Ask about your plan or courses…')} aria-label={t('اكتب سؤالك', 'Write your question')} />
                  <button type="submit" aria-label={t('إرسال السؤال', 'Send question')} disabled={!input.trim()}>{locale === 'ar' ? <ArrowUpLeft size={17} /> : <ArrowDownLeft size={17} />}<Send className="send-fallback" size={16} /></button>
                </form>
              </div>
            )}

            {area === 'critical' && (
              <div className="insight-panel">
                <div className="section-heading">
                  <span className="section-icon urgent"><AlertCircle size={17} /></span>
                  <div><h2>{t('مقررات تستحق الانتباه', 'Courses to review first')}</h2><p>{t('مبنية على المتطلبات السابقة ومستوى الطالب ودورية الطرح.', 'Derived from prerequisites, your level, and course frequency.')}</p></div>
                </div>
                {analysis.criticalMustTakeCourses.length ? (
                  <div className="course-stack">
                    {analysis.criticalMustTakeCourses.map((course) => (
                      <article className="course-card priority-card" key={course.code}>
                        <div className="course-card-top"><span className="course-code">{course.code}</span><span className={`frequency-badge ${course.frequency === 'BOTH_TERMS' ? 'both' : 'annual'}`}>{locale === 'ar' ? course.frequencyLabelAr : course.frequencyLabelEn}</span></div>
                        <h3>{course.title}</h3>
                        <div className="course-meta"><span>{t(`المستوى ${course.level}`, `Level ${course.level}`)}</span><span>{course.credits} {t('ساعات', 'credits')}</span></div>
                        {course.mustTakeReasonsAr.length > 0 && <div className="reason-box"><strong>{t('سبب الأولوية', 'Why it matters')}</strong><span>{locale === 'ar' ? course.mustTakeReasonsAr[0] : course.mustTakeReasonsEn[0]}</span></div>}
                        <button type="button" className="browse-button" onClick={() => { /* Preview-only catalog callback: safely no-op. */ }}>{t('استعراض المقرر في الدليل', 'Browse course in catalog')}<ChevronLeft size={15} /></button>
                      </article>
                    ))}
                  </div>
                ) : <div className="empty-state"><CheckCircle2 size={25} /><strong>{t('لا توجد مقررات حرجة ظاهرة', 'No critical bottlenecks found')}</strong><p>{t('وفق البيانات الحالية، لا توجد سلسلة متطلب متأخرة تستدعي أولوية عاجلة.', 'Based on the current data, no delayed prerequisite chain requires urgent priority.')}</p></div>}
              </div>
            )}

            {area === 'offerings' && (
              <div className="insight-panel offering-panel">
                <div className="section-heading">
                  <span className="section-icon"><CalendarDays size={17} /></span>
                  <div><h2>{t('متى يُطرح المقرر؟', 'When courses are offered')}</h2><p>{t('دورية مستنتجة من الخطة؛ تحقق من الشعب المطروحة قبل التسجيل.', 'Frequency inferred from the plan; confirm sections before registering.')}</p></div>
                </div>
                <div className="frequency-key">
                  <div><span className="key-dot annual-dot" /><strong>{t('فصل واحد', 'One semester')}</strong><small>{t('خريف أو ربيع', 'Fall or spring')}</small></div>
                  <div><span className="key-dot both-dot" /><strong>{t('الفصلان', 'Both semesters')}</strong><small>{t('خريف وربيع', 'Fall and spring')}</small></div>
                </div>
                <div className="offering-filters" role="group" aria-label={t('تصفية حسب دورية الطرح', 'Filter by offering frequency')}>
                  {(['ALL', 'SINGLE', 'BOTH'] as Filter[]).map((option) => <button key={option} type="button" onClick={() => setFilter(option)} className={filter === option ? 'selected' : ''}>{option === 'ALL' ? t('الكل', 'All') : option === 'SINGLE' ? t('فصل واحد', 'One term') : t('الفصلان', 'Both')}</button>)}
                </div>
                <div className="offering-list">
                  {displayed.map((course) => {
                    const passed = completedCodes.has(normalizeCourseCode(course.code));
                    const both = course.frequency === 'BOTH_TERMS';
                    return <article className={`offering-row ${passed ? 'is-passed' : ''}`} key={course.code}>
                      <div className="row-code">{passed && <Check size={13} />}<strong>{course.code}</strong><span>{t(`المستوى ${course.level}`, `Level ${course.level}`)}</span></div>
                      <div className="row-title">{course.title}{course.unlocksCount > 0 && <small>{t(`يفتح ${course.unlocksCount} مقررات لاحقة`, `Unlocks ${course.unlocksCount} later courses`)}</small>}</div>
                      <span className={`frequency-badge ${both ? 'both' : 'annual'}`}>{locale === 'ar' ? course.frequencyLabelAr : course.frequencyLabelEn}</span>
                    </article>;
                  })}
                  {!displayed.length && <div className="empty-state compact"><Clock3 size={22} /><strong>{t('لا توجد مقررات ضمن هذا التصنيف', 'No courses in this category')}</strong></div>}
                </div>
              </div>
            )}
          </section>

          <aside className="advisor-rail">
            <div className="rail-kicker">{t('ملخص أكاديمي', 'ACADEMIC SNAPSHOT')}</div>
            <div className="rail-course-count"><span>{t('المقررات الحرجة', 'Priority courses')}</span><strong>{analysis.criticalMustTakeCourses.length.toString().padStart(2, '0')}</strong><small>{t('بحسب تحليل الخطة', 'Plan analysis')}</small></div>
            <div className="rail-divider" />
            <div className="next-step">
              <div className="next-step-icon"><Clock3 size={16} /></div>
              <div><strong>{t('خطوة مقترحة', 'Suggested next step')}</strong><p>{analysis.criticalMustTakeCourses[0]
                ? t(`راجع ${analysis.criticalMustTakeCourses[0].code} قبل اعتماد جدولك.`, `Review ${analysis.criticalMustTakeCourses[0].code} before finalizing your schedule.`)
                : t('قارن دورية الطرح مع الشعب المتاحة في التسجيل.', 'Compare offering frequency with available registration sections.')}</p></div>
            </div>
            <button type="button" className="rail-action" onClick={() => setArea('critical')}>{t('مراجعة الأولويات', 'Review priorities')}<ChevronLeft size={15} /></button>
            <div className="rail-footnote"><CheckCircle2 size={15} /><span>{t('المعلومات إرشادية. تأكد من الخطة المعتمدة والقسم.', 'Guidance only. Confirm details with your approved plan and department.')}</span></div>
          </aside>
        </div>
        <footer className="advisor-footer"><span>UPM · {t('خدمات الإرشاد الأكاديمي', 'Academic guidance')}</span><span>{t('محدّث من بيانات الخطة والسجل', 'Based on plan and transcript data')}</span></footer>
      </section>
    </main>
  );
}
