import { useMemo, useState } from 'react';
import {
  BookOpen, Check, ChevronDown, CircleHelp, GraduationCap, Search, X,
} from 'lucide-react';
import type { Course, CourseSection, EnrolledSection } from '../../../types/course';
import type { PlanPeriod, PlanRequirement } from '../../../types/studyPlan';
import { getAllCourses } from '../../../data/coursesData';
import { studyPlans } from '../../../data/studyPlansData';
import { DEMO_TRANSCRIPTS } from '../../../services/transcriptService';
import { transcriptService } from '../../../services/transcriptService';
import { getPlanPeriods, getRequiredCredits, getRequirementCodes, normalizeCourseCode } from '../../../utils/studyPlan';
import './redesign.css';

type Status = 'all' | 'completed' | 'available' | 'not-offered' | 'enrolled';
type ActiveRequirement = { requirement: PlanRequirement; period: PlanPeriod };

const courses = getAllCourses();
const initialTranscript = DEMO_TRANSCRIPTS['441019283'];

export function Redesign() {
  const [planId, setPlanId] = useState('ai-v2');
  const [route, setRoute] = useState<'standard' | 'coop'>('standard');
  const [selectedLevel, setSelectedLevel] = useState('all');
  const [statusFilter, setStatusFilter] = useState<Status>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [active, setActive] = useState<ActiveRequirement | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [openPeriods, setOpenPeriods] = useState<Record<string, boolean>>({ 'level-1': true });
  const [enrolledSections, setEnrolledSections] = useState<EnrolledSection[]>([]);

  const plan = studyPlans.find((item) => item.id === planId) ?? studyPlans[0];
  const majorPlans = studyPlans.filter((item) => item.majorCode === plan.majorCode);
  const majors = studyPlans.filter((item, index, all) => all.findIndex((p) => p.majorCode === item.majorCode) === index);
  const periods = useMemo(() => getPlanPeriods(plan, route), [plan, route]);
  const totalCredits = useMemo(() => getRequiredCredits(periods), [periods]);
  const courseMap = useMemo(
    () => new Map(courses.map((course) => [normalizeCourseCode(course.courseCode), course])),
    [],
  );
  const resolve = (req: PlanRequirement) =>
    transcriptService.getRequirementStatus(getRequirementCodes(req), initialTranscript, courseMap, enrolledSections);
  const stats = useMemo(() => {
    let completedCredits = 0;
    let enrolledCredits = 0;
    let availableCount = 0;
    let notOfferedCount = 0;
    for (const period of periods) for (const req of period.requirements) {
      const result = transcriptService.getRequirementStatus(getRequirementCodes(req), initialTranscript, courseMap, enrolledSections);
      if (result.status === 'completed') completedCredits += req.credits;
      else if (result.status === 'enrolled') enrolledCredits += req.credits;
      else if (result.status === 'available') availableCount += 1;
      else notOfferedCount += 1;
    }
    return {
      completedCredits, enrolledCredits, availableCount, notOfferedCount,
      percent: totalCredits ? Math.min(100, Math.round(completedCredits / totalCredits * 100)) : 0,
    };
  }, [periods, totalCredits, courseMap, enrolledSections]);
  const filteredPeriods = useMemo(() => periods
    .filter((period) => selectedLevel === 'all' || String(period.level) === selectedLevel)
    .map((period) => ({
      ...period,
      requirements: period.requirements.filter((req) => {
        const status = transcriptService.getRequirementStatus(getRequirementCodes(req), initialTranscript, courseMap, enrolledSections).status;
        if (statusFilter !== 'all' && status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const searchable = [req.title, req.code ?? '', ...(req.alternatives ?? []), req.prerequisites ?? ''].join(' ').toLowerCase();
          if (!searchable.includes(searchQuery.trim().toLowerCase())) return false;
        }
        return true;
      }),
    }))
    .filter((period) => period.requirements.length), [periods, selectedLevel, statusFilter, searchQuery, courseMap, enrolledSections]);

  const activeResolved = active ? resolve(active.requirement) : null;
  const activeOffering: Course | undefined = active
    ? getRequirementCodes(active.requirement).map((code) => courseMap.get(normalizeCourseCode(code))).find((course) => course?.sections.length)
    : undefined;
  const clearFilters = () => { setSearchQuery(''); setSelectedLevel('all'); setStatusFilter('all'); };

  function addSection(section: CourseSection, course: Course) {
    setEnrolledSections((current) => current.some((item) => item.crn === section.crn) ? current : [
      ...current,
      { ...section, courseCode: course.courseCode, courseName: course.courseName, credits: course.credits, department: String(course.department) },
    ]);
  }
  function dropSection(crn: string) {
    setEnrolledSections((current) => current.filter((section) => section.crn !== crn));
  }

  const statusLabel: Record<string, string> = {
    completed: 'Completed', available: 'Open for registration', 'not-offered': 'Not offered this term', enrolled: 'In your schedule',
  };

  return (
    <main className="study-refresh">
      <header className="sr-head">
        <div className="sr-head-inner">
          <div className="sr-brandline">
            <div className="sr-brand">
              <div className="sr-mark"><BookOpen aria-hidden="true" /></div>
              <div>
                <p className="sr-overline">UPM · Student portal</p>
                <h1 className="sr-title">{plan.majorName} study plan</h1>
                <p className="sr-subtitle">{plan.college} <span aria-hidden="true">·</span> {plan.version} <span aria-hidden="true">·</span> {plan.statedCredits ?? totalCredits} degree credits</p>
              </div>
            </div>
            <div className="sr-controls">
              <label>
                <span className="sr-sr-only">Major</span>
                <select className="sr-select" aria-label="Select major" value={plan.majorCode} onChange={(event) => {
                  const target = event.target.value;
                  const next = studyPlans.find((item) => item.majorCode === target && item.id === 'ai-v2')
                    ?? studyPlans.find((item) => item.majorCode === target);
                  if (next) setPlanId(next.id);
                  setRoute('standard');
                }}>
                  {majors.map((item) => <option key={item.majorCode} value={item.majorCode}>{item.majorName} · {item.majorCode}</option>)}
                </select>
              </label>
              {majorPlans.length > 1 && <select className="sr-select" aria-label="Study plan version" value={plan.id} onChange={(event) => setPlanId(event.target.value)}>
                {majorPlans.map((item) => <option key={item.id} value={item.id}>{item.version}</option>)}
              </select>}
              {plan.coop && <select className="sr-select" aria-label="Study route" value={route} onChange={(event) => setRoute(event.target.value as 'standard' | 'coop')}>
                <option value="standard">Standard route</option><option value="coop">Co-op route · 9 Cr</option>
              </select>}
              <button className="sr-transcript" type="button" onClick={() => setTranscriptOpen(true)}>
                <GraduationCap size={16} aria-hidden="true" /> Transcript <strong>GPA {initialTranscript.cumulativeGpa.toFixed(2)}</strong>
              </button>
            </div>
          </div>

          <div className="sr-progressrow">
            <div className="sr-progress">
              <div className="sr-progress-top"><span>Degree progress</span><strong>{stats.percent}%</strong></div>
              <div className="sr-meter"><span style={{ width: `${stats.percent}%` }} /></div>
              <small>{stats.completedCredits} of {totalCredits} credits completed</small>
            </div>
          </div>

          <div className="sr-tools">
            <div><div className="sr-tools-title">Your semesters</div><div className="sr-tools-caption">Select a requirement for prerequisites and available sections.</div></div>
            <div className="sr-filters">
              <label className="sr-search"><Search aria-hidden="true" /><input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search code or course name" aria-label="Search study plan courses" /></label>
              <select className="sr-select level-filter" value={selectedLevel} onChange={(event) => setSelectedLevel(event.target.value)} aria-label="Filter by academic level">
                <option value="all">All levels</option>{[1, 2, 3, 4, 5, 6, 7, 8].map((level) => <option value={level} key={level}>Level {level}</option>)}
              </select>
              <select className="sr-select status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as Status)} aria-label="Filter by course status">
                <option value="all">All statuses</option><option value="completed">Completed</option><option value="available">Open this term</option><option value="not-offered">Not offered</option><option value="enrolled">In schedule</option>
              </select>
              {(statusFilter !== 'all' || selectedLevel !== 'all' || searchQuery) && <button type="button" className="sr-clear" onClick={clearFilters}>Clear filters</button>}
            </div>
          </div>
        </div>
      </header>

      <div className="sr-content">
        <div className="sr-resultline"><span>{filteredPeriods.reduce((count, period) => count + period.requirements.length, 0)} requirements shown</span><span>Academic plan · {plan.majorCode}</span></div>
        <div className="sr-periods">
          {filteredPeriods.length === 0 ? <div className="sr-empty"><CircleHelp size={28} color="#71908e" aria-hidden="true" /><h3>No requirements match</h3><p>Try another course name, academic level, or completion status.</p><button type="button" onClick={clearFilters}>Reset filters</button></div> :
            filteredPeriods.map((period) => {
              const expanded = openPeriods[period.id] ?? false;
              const periodCredits = getRequiredCredits([period]);
              const completed = period.requirements.reduce((sum, req) => sum + (resolve(req).status === 'completed' ? req.credits : 0), 0);
              const completion = periodCredits ? Math.min(100, completed / periodCredits * 100) : 0;
              return <section className={`sr-period ${expanded ? 'open' : ''}`} key={period.id}>
                <button type="button" className="sr-period-head" aria-expanded={expanded} onClick={() => setOpenPeriods((current) => ({ ...current, [period.id]: !expanded }))}>
                  <span className="sr-period-number">L{period.level}</span>
                  <span className="sr-period-heading"><h2>{period.label}</h2><p>{period.requirements.length} requirements · {periodCredits} credits</p></span>
                  <span className="sr-period-meta"><strong>{completed} / {periodCredits} Cr</strong><span className="sr-mini-meter"><span style={{ width: `${completion}%` }} /></span></span>
                  <ChevronDown className="sr-chevron" aria-hidden="true" />
                </button>
                {expanded && <div className="sr-course-list">
                  {period.requirements.map((req) => {
                    const result = resolve(req);
                    const code = req.alternatives?.join(' / ') ?? req.code ?? 'Elective slot';
                    return <div key={req.id} className="sr-course" role="button" tabIndex={0} onClick={() => setActive({ requirement: req, period })} onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setActive({ requirement: req, period }); }
                    }} aria-label={`Details for ${req.title}`}>
                      <div className="sr-course-main"><div className="sr-course-line"><span className="sr-code">{code}</span><span className="sr-course-title">{req.title}</span></div>
                        <div className="sr-course-sub">{req.prerequisites ? `Prerequisite: ${req.prerequisites}` : 'No prerequisite listed'}</div></div>
                      <div className="sr-course-side"><span className="sr-credit">{req.credits} Cr</span><span className={`sr-status ${result.status}`}>{result.status === 'completed' ? `Passed · ${result.completedDetails?.grade ?? 'Complete'}` : statusLabel[result.status]}</span></div>
                    </div>;
                  })}
                </div>}
              </section>;
            })}
        </div>
      </div>

      {active && activeResolved && <div className="sr-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActive(null); }}>
        <section className="sr-dialog" role="dialog" aria-modal="true" aria-labelledby="sr-dialog-title">
          <header className="sr-dialog-head"><div><h2 id="sr-dialog-title">{active.requirement.code ?? active.requirement.title} <span style={{ fontSize: 12, color: '#c7dce1' }}>· {active.requirement.credits} credits</span></h2><p>{active.requirement.title}</p></div><button type="button" className="sr-close" onClick={() => setActive(null)} aria-label="Close details"><X size={18} /></button></header>
          <div className="sr-dialog-body">
            <span className={`sr-detail-badge ${activeResolved.status}`}>{statusLabel[activeResolved.status]}{activeResolved.completedDetails ? ` · Grade ${activeResolved.completedDetails.grade}` : ''}</span>
            <div className="sr-detail-grid">
              <div className="sr-detail-field"><label>Academic period</label><p>Level {active.period.level} · {active.period.label}</p></div>
              <div className="sr-detail-field"><label>Credit value</label><p>{active.requirement.credits} academic credit hours</p></div>
              <div className="sr-detail-field"><label>Prerequisites</label><p>{active.requirement.prerequisites || 'None listed'}</p></div>
              <div className="sr-detail-field"><label>Co-requisites</label><p>{active.requirement.corequisites || 'None listed'}</p></div>
            </div>
            {activeResolved.status === 'completed' && activeResolved.completedDetails && <div className="sr-sections"><h3>Transcript record</h3><p className="sr-tools-caption">{activeResolved.completedDetails.term} · Grade {activeResolved.completedDetails.grade} · {activeResolved.completedDetails.points.toFixed(2)} points</p></div>}
            {activeResolved.status === 'enrolled' && activeResolved.enrolledSection && <div className="sr-sections"><h3>Currently scheduled</h3><div className="sr-section"><div className="sr-section-info"><strong>CRN {activeResolved.enrolledSection.crn} · Section {activeResolved.enrolledSection.section}</strong><p>{activeResolved.enrolledSection.days.join(', ') || 'Schedule TBA'} · {activeResolved.enrolledSection.startTime}</p></div><button className="sr-action drop" type="button" onClick={() => dropSection(activeResolved.enrolledSection!.crn)}>Drop section</button></div></div>}
            {activeResolved.status === 'not-offered' && <div className="sr-sections"><p className="sr-tools-caption">This degree requirement is not in the current term’s course offerings. It remains part of your approved study plan.</p></div>}
            {activeOffering && activeOffering.sections.length > 0 && <div className="sr-sections"><h3>Sections available this term</h3>
              {activeOffering.sections.map((section) => {
                const enrolled = enrolledSections.some((item) => item.crn === section.crn);
                const closed = section.status.toLowerCase() === 'closed';
                return <div className="sr-section" key={section.crn}><div className="sr-section-info"><strong>CRN {section.crn} · {section.section} {section.type}</strong><p>{section.days.length ? `${section.days.join(', ')} · ${section.startTime}–${section.endTime}` : 'Schedule TBA'}{section.room !== 'TBA' ? ` · ${section.room}` : ''}</p></div>
                  {enrolled ? <button type="button" className="sr-action drop" onClick={() => dropSection(section.crn)}>Drop</button> : <button type="button" className="sr-action" disabled={closed} onClick={() => addSection(section, activeOffering)}>{closed ? 'Closed' : '+ Add to schedule'}</button>}
                </div>;
              })}
            </div>}
            {activeResolved.status === 'available' && !activeOffering?.sections.length && <div className="sr-sections"><h3>Registration</h3><p className="sr-tools-caption">This course is available in the catalog. Section details are not currently attached to this requirement.</p></div>}
          </div>
          <footer className="sr-dialog-foot"><button type="button" onClick={() => setActive(null)}>Done</button></footer>
        </section>
      </div>}
      {transcriptOpen && <div className="sr-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setTranscriptOpen(false); }}>
        <section className="sr-dialog" role="dialog" aria-modal="true" aria-labelledby="sr-transcript-title">
          <header className="sr-dialog-head"><div><h2 id="sr-transcript-title">Academic transcript</h2><p>{initialTranscript.studentName} · {initialTranscript.major}</p></div><button type="button" className="sr-close" onClick={() => setTranscriptOpen(false)} aria-label="Close transcript"><X size={18} /></button></header>
          <div className="sr-dialog-body"><div className="sr-detail-grid"><div className="sr-detail-field"><label>Cumulative GPA</label><p>{initialTranscript.cumulativeGpa.toFixed(2)}</p></div><div className="sr-detail-field"><label>Credits earned</label><p>{initialTranscript.totalCreditsEarned}</p></div><div className="sr-detail-field"><label>Standing</label><p>{initialTranscript.academicStanding}</p></div><div className="sr-detail-field"><label>Admit term</label><p>{initialTranscript.admitTerm}</p></div></div><div className="sr-sections"><h3>Recent academic terms</h3>{initialTranscript.terms.slice(-3).reverse().map((term) => <div className="sr-section" key={term.termId}><div className="sr-section-info"><strong>{term.termName}</strong><p>{term.termCreditsEarned} credits earned · Term GPA {term.termGpa.toFixed(2)}</p></div><Check size={17} color="#148574" aria-label="Recorded" /></div>)}</div></div>
          <footer className="sr-dialog-foot"><button type="button" onClick={() => setTranscriptOpen(false)}>Close transcript</button></footer>
        </section>
      </div>}
    </main>
  );
}
