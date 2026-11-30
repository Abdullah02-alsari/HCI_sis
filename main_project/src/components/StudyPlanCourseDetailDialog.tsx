import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  Plus,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import type { Course, CourseSection, EnrolledSection } from '../types/course';
import type { PlanPeriod, PlanRequirement } from '../types/studyPlan';
import type { CoursePlanStatus, TranscriptCourse } from '../types/transcript';

type ResolvedRequirement = {
  status: CoursePlanStatus;
  completedDetails?: TranscriptCourse;
  enrolledSection?: EnrolledSection;
  offeredCourse?: Course;
  matchingCode: string;
};

export interface StudyPlanCourseDetail {
  requirement: PlanRequirement;
  codes: string[];
  resolved: ResolvedRequirement;
  offeringCourse?: Course;
  period: PlanPeriod;
}

interface StudyPlanCourseDetailDialogProps {
  language: 'ar' | 'en';
  detail: StudyPlanCourseDetail;
  enrolledSections: EnrolledSection[];
  getSectionIssue: (section: CourseSection, course: Course) => string | null;
  onSelectSection: (section: CourseSection, course: Course) => void;
  onDropSection: (crn: string) => void;
  onClose: () => void;
}

export function StudyPlanCourseDetailDialog({
  language,
  detail,
  enrolledSections,
  getSectionIssue,
  onSelectSection,
  onDropSection,
  onClose,
}: StudyPlanCourseDetailDialogProps) {
  const ar = language === 'ar';
  const t = (arabic: string, english: string) => ar ? arabic : english;
  const { requirement, resolved, offeringCourse, period } = detail;

  const statusLabels: Record<CoursePlanStatus, string> = {
    completed: t('مكتمل', 'Completed'),
    enrolled: t('مسجل في الجدول', 'In your schedule'),
    available: t('متاح للتسجيل', 'Available'),
    'not-offered': t('غير مطروح هذا الفصل', 'Not offered this term'),
  };

  return (
    <div
      className="sp-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="sp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sp-dialog-title"
        dir={ar ? 'rtl' : 'ltr'}
      >
        <header className="sp-dialog-header">
          <span className="sp-dialog-icon"><BookOpen size={19} /></span>
          <div className="sp-dialog-heading">
            <div className="sp-dialog-title-line">
              <h2 id="sp-dialog-title">{requirement.code ?? requirement.title}</h2>
              <span className="sp-dialog-credit">{requirement.credits} {t('ساعة', 'credits')}</span>
            </div>
            <p>{requirement.title}</p>
          </div>
          <button type="button" className="sp-icon-button" onClick={onClose} aria-label={t('إغلاق', 'Close')}>
            <X size={18} />
          </button>
        </header>

        <div className="sp-dialog-body">
          <div className={`sp-detail-status sp-status-${resolved.status}`}>
            {resolved.status === 'completed' ? <CheckCircle2 size={18} /> :
              resolved.status === 'enrolled' ? <CalendarDays size={18} /> :
                resolved.status === 'available' ? <Plus size={18} /> : <AlertCircle size={18} />}
            <div>
              <strong>{statusLabels[resolved.status]}</strong>
              {resolved.status === 'completed' && resolved.completedDetails && (
                <p>
                  {t('أُنجز المقرر في', 'Completed in')} {resolved.completedDetails.term}
                  {' · '}{t('التقدير', 'Grade')} {resolved.completedDetails.grade}
                </p>
              )}
              {resolved.status === 'enrolled' && resolved.enrolledSection && (
                <p>
                  {t('الشعبة', 'Section')} {resolved.enrolledSection.section}
                  {' · CRN '}{resolved.enrolledSection.crn}
                </p>
              )}
              {resolved.status === 'not-offered' && (
                <p>{t('لا توجد شعب متاحة لهذا المقرر حالياً.', 'There are no active sections for this requirement right now.')}</p>
              )}
            </div>
          </div>

          {requirement.matchingNote && <p>{requirement.matchingNote}</p>}
          <div className="sp-detail-facts">
            <div><span>{t('المستوى والفصل', 'Level and term')}</span><strong>{period.level} · {period.label}</strong></div>
            <div><span>{t('الساعات المعتمدة', 'Credit hours')}</span><strong>{requirement.credits}</strong></div>
            <div><span>{t('المتطلبات السابقة', 'Prerequisites')}</span><strong>{requirement.prerequisites || t('لا يوجد', 'None')}</strong></div>
            <div><span>{t('المتطلبات المصاحبة', 'Corequisites')}</span><strong>{requirement.corequisites || t('لا يوجد', 'None')}</strong></div>
          </div>

          {offeringCourse && offeringCourse.sections.length > 0 && (
            <section className="sp-offerings">
              <div className="sp-offerings-heading">
                <h3>{t('الشعب المطروحة', 'Available sections')}</h3>
                <span>{offeringCourse.sections.length}</span>
              </div>
              <div className="sp-section-list">
                {offeringCourse.sections.map((section) => {
                  const isEnrolled = enrolledSections.some((item) => item.crn === section.crn);
                  const issue = isEnrolled ? null : getSectionIssue(section, offeringCourse);
                  const isClosed = section.status.toLowerCase() !== 'open';
                  const sectionStatus = section.status === 'closed' ? t('مغلقة', 'Closed')
                    : section.status === 'waitlist' ? t('قائمة الانتظار', 'Waitlist')
                    : isClosed ? t('غير متاحة', 'Unavailable') : t('متاحة', 'Open');
                  return (
                    <article className="sp-section-row" key={section.crn}>
                      <div className="sp-section-main">
                        <div className="sp-section-identity">
                          <strong>{t('شعبة', 'Section')} {section.section}</strong>
                          <span>CRN {section.crn}</span>
                          <span className={`sp-section-state ${isClosed ? 'is-closed' : ''}`}>
                            {sectionStatus}
                          </span>
                        </div>
                        <div className="sp-section-meta">
                          <span><Clock3 size={14} />{section.days?.length ? `${section.days.join(', ')} · ${section.startTime}–${section.endTime}` : t('الوقت غير محدد', 'Time TBA')}</span>
                          {section.instructor && section.instructor !== 'TBA' && <span><UserRound size={14} />{section.instructor}</span>}
                          {section.room && section.room !== 'TBA' && <span><MapPin size={14} />{section.room}</span>}
                        </div>
                      </div>
                      {isEnrolled ? (
                        <button type="button" className="sp-section-action is-remove" onClick={() => onDropSection(section.crn)}>
                          <Trash2 size={14} />{t('حذف من الجدول', 'Drop')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="sp-section-action"
                          disabled={Boolean(issue)}
                          title={issue ?? undefined}
                          onClick={() => onSelectSection(section, offeringCourse)}
                        >
                          <Plus size={14} />{issue ?? t('إضافة للجدول', 'Add to schedule')}
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <footer className="sp-dialog-footer">
          <span>{t('معرّف المتطلب', 'Requirement ID')} <code>{requirement.id}</code></span>
          <button type="button" className="sp-dialog-close" onClick={onClose}>{t('تم', 'Done')}</button>
        </footer>
      </section>
    </div>
  );
}
