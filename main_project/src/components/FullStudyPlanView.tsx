import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  GraduationCap,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { Course, CourseSection, EnrolledSection } from '../types/course';
import type { StudentTranscript } from '../types/transcript';
import type { PlanPeriod, PlanRequirement } from '../types/studyPlan';
import { studyPlans } from '../data/studyPlansData';
import { getPlanPeriods, getRequiredCredits, getRequirementCodes, normalizeCourseCode } from '../utils/studyPlan';
import { transcriptService } from '../services/transcriptService';
import { StudyPlanCourseDetailDialog, type StudyPlanCourseDetail } from './StudyPlanCourseDetailDialog';

type PlanStatus = 'completed' | 'available' | 'not-offered' | 'enrolled';
type StatusFilter = 'all' | PlanStatus;

interface FullStudyPlanViewProps {
  language: 'ar' | 'en';
  planId: string;
  onSelectPlan: (id: string) => void;
  route: 'standard' | 'coop';
  onSelectRoute: (route: 'standard' | 'coop') => void;
  courses: Course[];
  enrolledSections: EnrolledSection[];
  transcript: StudentTranscript | null;
  getSectionIssue: (section: CourseSection, course: Course) => string | null;
  onSelectSection: (section: CourseSection, course: Course) => void;
  onDropSection: (crn: string) => void;
  onOpenTranscript: () => void;
}

export const FullStudyPlanView = ({
  language,
  planId,
  onSelectPlan,
  route,
  onSelectRoute,
  courses,
  enrolledSections,
  transcript,
  getSectionIssue,
  onSelectSection,
  onDropSection,
  onOpenTranscript,
}: FullStudyPlanViewProps) => {
  const isArabic = language === 'ar';
  const t = (ar: string, en: string) => isArabic ? ar : en;
  const [selectedLevel, setSelectedLevel] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPeriods, setExpandedPeriods] = useState<Record<string, boolean>>({});
  const [activeCourseRequirement, setActiveCourseRequirement] = useState<{
    requirement: PlanRequirement;
    period: PlanPeriod;
  } | null>(null);

  const plan = studyPlans.find((item) => item.id === planId) ?? studyPlans[0];
  const majorPlans = studyPlans.filter((item) => item.majorCode === plan.majorCode);
  const majors = studyPlans.filter(
    (item, index, all) => all.findIndex((candidate) => candidate.majorCode === item.majorCode) === index,
  );
  const periods = useMemo(() => getPlanPeriods(plan, route), [plan, route]);
  const totalRequiredCredits = useMemo(() => getRequiredCredits(periods), [periods]);
  const courseMap = useMemo(
    () => new Map(courses.map((course) => [normalizeCourseCode(course.courseCode), course])),
    [courses],
  );

  const getStatus = (requirement: PlanRequirement) => transcriptService.getRequirementStatus(
    getRequirementCodes(requirement),
    transcript,
    courseMap,
    enrolledSections,
  );

  const stats = useMemo(() => {
    let completedCredits = 0;

    for (const period of periods) {
      for (const requirement of period.requirements) {
        const resolved = transcriptService.getRequirementStatus(
          getRequirementCodes(requirement),
          transcript,
          courseMap,
          enrolledSections,
        );
        if (requirement.counted !== false && resolved.status === 'completed') {
          completedCredits += requirement.credits;
        }
      }
    }

    return { completedCredits };
  }, [periods, transcript, courseMap, enrolledSections]);

  const filteredPeriods = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return periods
      .filter((period) => selectedLevel === 'all' || String(period.level) === selectedLevel)
      .map((period) => ({
        ...period,
        requirements: period.requirements.filter((requirement) => {
          if (statusFilter !== 'all') {
            const status = transcriptService.getRequirementStatus(
              getRequirementCodes(requirement),
              transcript,
              courseMap,
              enrolledSections,
            ).status;
            if (status !== statusFilter) return false;
            if (statusFilter === 'available' && !getRequirementCodes(requirement).some(code => {
              const course = courseMap.get(normalizeCourseCode(code));
              return course?.sections.some(section => !getSectionIssue(section, course));
            })) return false;
          }
          if (!query) return true;
          return [
            requirement.title,
            requirement.code ?? '',
            ...(requirement.alternatives ?? []),
            requirement.prerequisites ?? '',
          ].join(' ').toLocaleLowerCase().includes(query);
        }),
      }))
      .filter((period) => period.requirements.length > 0);
  }, [periods, selectedLevel, statusFilter, searchQuery, transcript, courseMap, enrolledSections, getSectionIssue]);

  const isPeriodExpanded = (periodId: string) =>
    expandedPeriods[periodId] ?? periodId === filteredPeriods[0]?.id;
  const allVisibleExpanded = filteredPeriods.length > 0 &&
    filteredPeriods.every((period) => isPeriodExpanded(period.id));
  const toggleAllPeriods = () => {
    const nextState = !allVisibleExpanded;
    setExpandedPeriods((previous) => {
      const next = { ...previous };
      filteredPeriods.forEach((period) => { next[period.id] = nextState; });
      return next;
    });
  };

  const completionPercent = totalRequiredCredits > 0
    ? Math.min(100, Math.round((stats.completedCredits / totalRequiredCredits) * 100))
    : 0;

  const formatPeriodLabel = (label: string) => {
    if (!isArabic) return label;
    const match = label.match(/Year\s+(\d+),\s*semester\s+(\d+)/i);
    return match ? `السنة ${match[1]}، الفصل ${match[2]}` : label;
  };

  const openRequirement = (requirement: PlanRequirement, period: PlanPeriod) => {
    setActiveCourseRequirement({ requirement, period });
  };

  const activeCourseData = useMemo<StudyPlanCourseDetail | null>(() => {
    if (!activeCourseRequirement) return null;
    const { requirement } = activeCourseRequirement;
    const codes = getRequirementCodes(requirement);
    const resolved = transcriptService.getRequirementStatus(codes, transcript, courseMap, enrolledSections);
    const offerings = codes
      .map((code) => courseMap.get(normalizeCourseCode(code)))
      .filter((course): course is Course => !!course && course.sections.length > 0);
    const offeringCourse = offerings.find(course => normalizeCourseCode(course.courseCode) === normalizeCourseCode(resolved.enrolledSection?.courseCode ?? ''))
      ?? offerings.find(course => course.sections.some(section => !getSectionIssue(section, course)))
      ?? offerings[0];

    return { requirement, codes, resolved, offeringCourse, period: activeCourseRequirement.period };
  }, [activeCourseRequirement, transcript, courseMap, enrolledSections, getSectionIssue]);

  const statusText = (status: PlanStatus) => ({
    completed: t('مكتمل', 'Completed'),
    available: t('متاح', 'Available'),
    enrolled: t('في الجدول', 'In schedule'),
    'not-offered': t('غير مطروح', 'Not offered'),
  })[status];

  const statusIcon = (status: PlanStatus) => {
    if (status === 'completed') return <CheckCircle2 size={14} />;
    if (status === 'enrolled') return <CalendarDays size={14} />;
    if (status === 'available') return <Plus size={14} />;
    return <AlertCircle size={14} />;
  };

  return (
    <div className="studyplan-redesign" dir={isArabic ? 'rtl' : 'ltr'} lang={language}>
      <div className="sp-fixed-top">
        <header className="sp-page-header">
          <div className="sp-page-heading">
            <span className="sp-program-mark"><BookOpen size={19} /></span>
            <div className="sp-program-title">
              <div className="sp-title-line">
                <h1>{t(`الخطة الدراسية: ${plan.majorName}`, `${plan.majorName} degree plan`)}</h1>
                <span className="sp-major-code">{plan.majorCode}</span>
              </div>
              <p>{plan.college} <span>·</span> {plan.version} <span>·</span> {plan.statedCredits ?? totalRequiredCredits} {t('ساعة معتمدة', 'program credits')}</p>
            </div>
          </div>
          <button type="button" className="sp-transcript-link" onClick={onOpenTranscript}>
            <GraduationCap size={15} />
            <span>{t('السجل الأكاديمي الرسمي', 'Official transcript')}</span>
            {transcript && <strong>GPA {transcript.cumulativeGpa.toFixed(2)}</strong>}
          </button>
        </header>

        <div className="sp-control-row">
          <div className="sp-plan-selectors">
            <label className="sr-only" htmlFor="full-plan-major">{t('التخصص', 'Major')}</label>
            <select
              id="full-plan-major"
              value={plan.majorCode}
              onChange={(event) => {
                const targetMajor = event.target.value;
                const fallbackPlan = studyPlans.find((item) => item.majorCode === targetMajor && item.id === 'ai-v2')
                  ?? studyPlans.find((item) => item.majorCode === targetMajor);
                if (fallbackPlan) {
                  onSelectPlan(fallbackPlan.id);
                  setExpandedPeriods({});
                }
              }}
            >
              {majors.map((item) => (
                <option key={item.majorCode} value={item.majorCode}>{item.majorName} ({item.majorCode})</option>
              ))}
            </select>

            {majorPlans.length > 1 && (
              <>
                <label className="sr-only" htmlFor="full-plan-version">{t('إصدار الخطة', 'Plan version')}</label>
                <select
                  id="full-plan-version"
                  value={plan.id}
                  onChange={(event) => {
                    onSelectPlan(event.target.value);
                    setExpandedPeriods({});
                  }}
                >
                  {majorPlans.map((item) => <option key={item.id} value={item.id}>{item.version}</option>)}
                </select>
              </>
            )}

            {plan.coop && (
              <>
                <label className="sr-only" htmlFor="full-plan-route">{t('المسار الدراسي', 'Study route')}</label>
                <select
                  id="full-plan-route"
                  value={route}
                  onChange={(event) => {
                    onSelectRoute(event.target.value as 'standard' | 'coop');
                    setExpandedPeriods({});
                  }}
                >
                  <option value="standard">{t('المسار العادي', 'Standard route')}</option>
                  <option value="coop">{t('مسار التدريب التعاوني (9 ساعات)', 'Co-op route (9 credits)')}</option>
                </select>
              </>
            )}
          </div>

          <div className="sp-progress-inline">
            <div className="sp-progress-copy">
              <span>{t('إكمال الخطة', 'Degree completion')}</span>
              <strong>{completionPercent}% <small>{stats.completedCredits} / {totalRequiredCredits} {t('ساعة', 'cr')}</small></strong>
            </div>
            <div
              className="sp-progress-track"
              role="progressbar"
              aria-label={t('نسبة إكمال الخطة', 'Degree completion')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={completionPercent}
            >
              <span style={{ width: `${completionPercent}%` }} />
            </div>
          </div>
        </div>

        <div className="sp-toolbar">
          <label className="sp-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">{t('البحث في المقررات', 'Search courses')}</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t('ابحث برمز المقرر أو اسمه', 'Search course code or name')}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} aria-label={t('مسح البحث', 'Clear search')}>
                <X size={14} />
              </button>
            )}
          </label>

          <label className="sr-only" htmlFor="sp-level-filter">{t('المستوى الدراسي', 'Academic level')}</label>
          <select id="sp-level-filter" value={selectedLevel} onChange={(event) => setSelectedLevel(event.target.value)}>
            <option value="all">{t('كل المستويات', 'All levels')}</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((level) => (
              <option key={level} value={level}>{t(`المستوى ${level}`, `Level ${level}`)}</option>
            ))}
          </select>

          <label className="sr-only" htmlFor="sp-status-filter">{t('حالة المقرر', 'Course status')}</label>
          <select
            id="sp-status-filter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
          >
            <option value="all">{t('كل الحالات', 'All statuses')}</option>
            <option value="completed">{t('مكتمل', 'Completed')}</option>
            <option value="enrolled">{t('في الجدول', 'In schedule')}</option>
            <option value="available">{t('متاح للتسجيل', 'Available')}</option>
            <option value="not-offered">{t('غير مطروح هذا الفصل', 'Not offered this term')}</option>
          </select>

          <button type="button" className="sp-expand-all" onClick={toggleAllPeriods}>
            {allVisibleExpanded ? <ChevronsDownUp size={15} /> : <ChevronsUpDown size={15} />}
            {allVisibleExpanded ? t('طي الفصول', 'Collapse terms') : t('توسيع الفصول', 'Expand terms')}
          </button>
          {(statusFilter !== 'all' || selectedLevel !== 'all' || searchQuery) && (
            <button
              type="button"
              className="sp-clear-filters"
              onClick={() => {
                setStatusFilter('all');
                setSelectedLevel('all');
                setSearchQuery('');
              }}
            >
              {t('مسح التصفية', 'Clear filters')}
            </button>
          )}
        </div>
      </div>

      <div className="sp-plan-scroll">
        {filteredPeriods.length === 0 ? (
          <div className="sp-empty-state">
            <Search size={20} />
            <strong>{t('لا توجد مقررات مطابقة', 'No matching courses')}</strong>
            <span>{t('غيّر البحث أو خيارات التصفية.', 'Change your search or filters.')}</span>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedLevel('all');
                setStatusFilter('all');
              }}
            >
              {t('إعادة ضبط', 'Reset filters')}
            </button>
          </div>
        ) : (
          <div className="sp-semester-list">
            {filteredPeriods.map((period) => {
              const periodRequiredCredits = getRequiredCredits([period]);
              const periodCompletedCredits = period.requirements.reduce((sum, requirement) => (
                requirement.counted !== false && getStatus(requirement).status === 'completed' ? sum + requirement.credits : sum
              ), 0);
              const percent = periodRequiredCredits
                ? Math.min(100, Math.round((periodCompletedCredits / periodRequiredCredits) * 100))
                : 0;
              const expanded = isPeriodExpanded(period.id);

              return (
                <section className={`sp-semester ${expanded ? 'is-expanded' : ''}`} key={period.id}>
                  <button
                    type="button"
                    className="sp-semester-trigger"
                    aria-expanded={expanded}
                    onClick={() => setExpandedPeriods((previous) => ({
                      ...previous,
                      [period.id]: !isPeriodExpanded(period.id),
                    }))}
                  >
                    <span className="sp-level-badge">L{period.level ?? '—'}</span>
                    <span className="sp-semester-name">
                      <strong>{formatPeriodLabel(period.label)}</strong>
                      <small>{period.requirements.length} {t('مقررات', 'courses')} <span>·</span> {periodRequiredCredits} {t('ساعة معتمدة', 'credits')}</small>
                    </span>
                    <span className="sp-semester-progress">
                      <strong>{periodCompletedCredits} / {periodRequiredCredits} {t('ساعة مكتملة', 'credits complete')}</strong>
                      <span className="sp-semester-track"><span style={{ width: `${percent}%` }} /></span>
                    </span>
                    <ChevronDown className="sp-semester-chevron" size={17} />
                  </button>

                  {expanded && (
                    <div className="sp-course-list">
                      {period.requirements.map((requirement) => {
                        const resolved = getStatus(requirement);
                        const status = resolved.status as PlanStatus;
                        const courseCode = requirement.alternatives?.join(' / ') ?? requirement.code ?? t('مقرر اختياري', 'Elective slot');
                        return (
                          <button
                            type="button"
                            className={`sp-course-row sp-course-${status}`}
                            key={requirement.id}
                            onClick={() => openRequirement(requirement, period)}
                            aria-label={`${t('تفاصيل المقرر', 'Course details')}: ${requirement.title}`}
                          >
                            <span className="sp-course-code">{courseCode}</span>
                            <span className="sp-course-main">
                              <strong>{requirement.title}</strong>
                              {requirement.prerequisites && (
                                <small>{t('المتطلب السابق', 'Prerequisite')}: {requirement.prerequisites}</small>
                              )}
                            </span>
                            <span className={`sp-course-status sp-label-${status}`}>
                              {statusIcon(status)}{statusText(status)}
                            </span>
                            <span className="sp-course-credits">{requirement.credits} {t('س', 'cr')}</span>
                            <span className="sp-course-action">
                              {resolved.status === 'available' ? t('تسجيل', 'Register') :
                                resolved.status === 'enrolled' ? t('إدارة', 'Manage') :
                                  resolved.status === 'completed' ? t('التقدير', 'Grade') : t('تفاصيل', 'Details')}
                              <ChevronRight size={14} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {activeCourseData && (
        <StudyPlanCourseDetailDialog
          language={language}
          detail={activeCourseData}
          enrolledSections={enrolledSections}
          getSectionIssue={getSectionIssue}
          onSelectSection={onSelectSection}
          onDropSection={onDropSection}
          onClose={() => setActiveCourseRequirement(null)}
        />
      )}
    </div>
  );
};
