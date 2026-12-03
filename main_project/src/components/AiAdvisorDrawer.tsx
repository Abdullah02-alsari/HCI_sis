import { useMemo, useState } from 'react';
import type { StudentTranscript } from '../types/transcript';
import type { StudyPlan } from '../types/studyPlan';
import { transcriptService } from '../services/transcriptService';
import { getGraduationProgress, normalizeCourseCode } from '../utils/studyPlan';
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
  Sparkles,
  X,
} from 'lucide-react';

/**
 * Plan insights (formerly the "AI Academic Advisor" drawer).
 *
 * The advisor's separate chat was merged into Ziyad, so there is one assistant to ask. This panel
 * keeps the advisor's two views (priority courses and term offerings), computed with the same
 * rules Ziyad uses, and hands questions to Ziyad.
 */
type InsightsTab = 'mustTake' | 'offerings';
type OfferingFilter = 'ALL' | 'SINGLE' | 'BOTH';

interface AiAdvisorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transcript: StudentTranscript | null;
  activePlan: StudyPlan;
  periods: StudyPlan['periods'];
  department: string;
  language: 'ar' | 'en';
  onOpenOverrideModal?: () => void;
  onBrowseCourse?: (courseCode: string) => void;
  onAskZaid?: () => void;
}

export const AiAdvisorDrawer = ({
  isOpen,
  onClose,
  transcript,
  activePlan,
  periods,
  department,
  language,
  onOpenOverrideModal,
  onBrowseCourse,
  onAskZaid,
}: AiAdvisorDrawerProps) => {
  const isArabic = language === 'ar';
  const t = (ar: string, en: string) => isArabic ? ar : en;
  const [activeTab, setActiveTab] = useState<InsightsTab>('mustTake');
  const [offeringFilter, setOfferingFilter] = useState<OfferingFilter>('ALL');

  const completedCodes = useMemo(() => new Set(transcriptService.getCompletedCoursesMap(transcript).keys()), [transcript]);
  const curriculumAnalysis = useMemo(
    () => analyzeCurriculumOfferingAndBottlenecks({ ...activePlan, periods }, completedCodes, 'Fall'),
    [activePlan, periods, completedCodes],
  );
  // Same figures as the portal header and Ziyad.
  const progress = getGraduationProgress(activePlan, periods, transcript);

  const displayedOfferings = useMemo(() => {
    if (offeringFilter === 'SINGLE') return curriculumAnalysis.singleTermCourses;
    if (offeringFilter === 'BOTH') return curriculumAnalysis.bothTermsCourses;
    return [...curriculumAnalysis.singleTermCourses, ...curriculumAnalysis.bothTermsCourses]
      .sort((first, second) => first.level - second.level);
  }, [curriculumAnalysis, offeringFilter]);

  if (!isOpen) return null;

  const tabs: { id: InsightsTab; label: string; shortLabel: string; icon: typeof Bot }[] = [
    { id: 'mustTake', label: t('مقررات ذات أولوية', 'Priority courses'), shortLabel: t('الأولوية', 'Priority'), icon: Flame },
    { id: 'offerings', label: t('دورية الطرح', 'Course offerings'), shortLabel: t('الطرح', 'Offerings'), icon: CalendarDays },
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
              <h2 id="advisor-title">{t('رؤى الخطة', 'Plan insights')}</h2>
            </div>
            <p>{t(`المقررات ذات الأولوية ودورية الطرح · ${department}`, `Priority courses and term offerings · ${department}`)}</p>
          </div>
          <button type="button" className="advisor-close" onClick={onClose} aria-label={t('إغلاق رؤى الخطة', 'Close plan insights')}>
            <X size={18} />
          </button>
        </header>

        <div className="advisor-context">
          <div><GraduationCap size={15} /><span>{t('المنجز', 'Completed')}</span><strong>{progress.earned}/{progress.required}</strong><small>{t('ساعة', 'cr')}</small></div>
          <div><CalendarDays size={14} /><span>{t('المستوى', 'Level')}</span><strong>{curriculumAnalysis.estimatedCurrentLevel}</strong></div>
          <div><Clock3 size={14} /><span>{t('المتبقي', 'Remaining')}</span><strong>{progress.remaining}</strong><small>{t('ساعة', 'cr')}</small></div>
        </div>

        <nav className="advisor-tabs" aria-label={t('أقسام رؤى الخطة', 'Plan insights sections')}>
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
                  'دورية الطرح تقديرية وتستند إلى الخطة الدراسية. راجع جدول الفصل للتأكد من الشعب المطروحة.',
                  'Term frequency is estimated from the study plan. Check the term catalog for confirmed sections.',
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
        <footer className="advisor-prompts">
          {onAskZaid && (
            <button type="button" className="advisor-prompt credits" onClick={() => { onClose(); onAskZaid(); }}>
              <Bot size={13} /><span>{t('اسأل زياد عن خطتك', 'Ask Ziyad about your plan')}</span>
            </button>
          )}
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
        </footer>
      </aside>
    </div>
  );
};
