import { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import type { Course, EnrolledSection } from '../types/course';
import { studyPlans } from '../data/studyPlansData';
import { majorPrograms } from '../data/majorPrograms';
import { getPlanPeriods, getRequiredCredits, getRequirementCodes, normalizeCourseCode, resolveStudyPlanIdentities } from '../utils/studyPlan';
import type { StudyPlan } from '../types/studyPlan';
import type { Transcript } from '../types/transcript';
import { getCourseEligibility, sectionAvailability } from '../utils/eligibility';

interface StudyPlanViewProps {
  planId: string;
  onSelectPlan: (id: string) => void;
  courses: Course[];
  enrolledSections: EnrolledSection[];
  onBrowseCourse: (code: string) => void;
  route: 'standard' | 'coop';
  onSelectRoute: (route: 'standard' | 'coop') => void;
  transcript: Transcript | null;
  academicPlan?: StudyPlan;
  academicRoute?: 'standard' | 'coop';
  studentMajorCode?: string;
}

export function StudyPlanView({ planId, onSelectPlan, courses, enrolledSections, onBrowseCourse, route, onSelectRoute, transcript, academicPlan, academicRoute, studentMajorCode }: StudyPlanViewProps) {
  const [level, setLevel] = useState('all');
  const [query, setQuery] = useState('');
  const [readyOnly, setReadyOnly] = useState(false);
  const resolvedPlans = useMemo(() => resolveStudyPlanIdentities(studyPlans, courses), [courses]);
  const plan = resolvedPlans.find(item => item.id === planId) ?? resolvedPlans[0];
  const majorPlans = studyPlans.filter(item => item.majorCode === plan.majorCode);
  const majors = majorPrograms;
  const periods = getPlanPeriods(plan, route);
  const listedCredits = getRequiredCredits(periods);
  const courseMap = useMemo(() => new Map(courses.map(course => [normalizeCourseCode(course.courseCode), course])), [courses]);
  const enrolledCodes = new Set(enrolledSections.map(section => normalizeCourseCode(section.courseCode)));
  const shown = periods.filter(period => level === 'all' || String(period.level) === level)
    .map(period => ({ ...period, requirements: period.requirements.filter(requirement =>
      [requirement.title, requirement.code ?? '', ...(requirement.alternatives ?? [])].join(' ').toLowerCase().includes(query.trim().toLowerCase())) }))
    .filter(period => period.requirements.length > 0);

  const selectPlan = (id: string) => {
    onSelectPlan(id);
    setLevel('all');
    setQuery('');
    setReadyOnly(false);
  };

  if (planId.startsWith('pending:')) {
    const program = majors.find(item => item.code === planId.slice(8));
    return <div className="p-4 space-y-4"><h2 className="font-bold text-base">Major study plans</h2><label htmlFor="plan-major" className="text-xs font-semibold">Major</label><select id="plan-major" value={program?.code ?? ''} onChange={event => selectPlan(studyPlans.find(item => item.majorCode === event.target.value)?.id ?? `pending:${event.target.value}`)} className="w-full border rounded-lg p-2 text-sm">{majors.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select><p className="text-sm">{program?.name} official study plan is awaiting import.</p><p className="text-xs text-slate-600">Semester courses are available in the course catalog. Supply the approved plan with semester placement, credits, prerequisites, and co-requisites to show its curriculum here.</p></div>;
  }

  if (!planId || !resolvedPlans.some(item => item.id === planId)) return <div className="p-4 space-y-3">
    <h2 className="font-bold text-base">Major study plans</h2>
    <label htmlFor="plan-major" className="block text-xs font-semibold">Select a major to see an uploaded study plan.</label>
    <select id="plan-major" value="" onChange={event => selectPlan(studyPlans.find(item => item.majorCode === event.target.value && item.id === 'ai-v2')?.id ?? (studyPlans.find(item => item.majorCode === event.target.value)?.id ?? `pending:${event.target.value}`))} className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs">
      <option value="" disabled>Select a major...</option>
      {majors.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
    </select>
  </div>;

  return <div className="flex flex-col min-h-0 flex-1">
    <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
      <h2 className="font-bold text-base flex items-center gap-2"><BookOpen className="w-5 h-5 text-emerald-700" />Major study plans</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
      <div className="col-span-2 sm:col-span-1"><label className="block text-xs font-semibold mb-1" htmlFor="plan-major">Major</label>
      <select id="plan-major" value={plan.majorCode} onChange={event => selectPlan(studyPlans.find(item => item.majorCode === event.target.value && item.id === 'ai-v2')?.id ?? (studyPlans.find(item => item.majorCode === event.target.value)?.id ?? `pending:${event.target.value}`))} className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs">
        {majors.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select></div>
      {majorPlans.length > 1 ? <div>
        <label htmlFor="plan-version" className="block text-xs font-semibold mb-1">Plan version</label>
        <select id="plan-version" value={plan.id} onChange={event => selectPlan(event.target.value)} className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs">
          {majorPlans.map(item => <option key={item.id} value={item.id}>{item.version}</option>)}
        </select>
      </div> : <p className="text-xs text-slate-500">{plan.college} · {plan.version}</p>}
      {plan.coop && <div>
        <label htmlFor="plan-route" className="block text-xs font-semibold mb-1">Study route</label>
        <select id="plan-route" value={route} onChange={event => onSelectRoute(event.target.value as 'standard' | 'coop')} className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs">
          <option value="standard">Standard electives</option><option value="coop">Co-op replaces three electives</option>
        </select>
      </div>}
      </div>
      <div className="text-xs flex flex-wrap gap-x-3 gap-y-1 text-emerald-900">
        <span className="font-semibold">Listed required credits: {listedCredits}</span>
        <span>{plan.statedCredits === null ? 'Program total not stated in source' : `Source program total: ${plan.statedCredits}`}</span>
      </div>
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Search className="absolute left-2 top-2.5 w-3.5 h-3.5 text-slate-400" />
          <input aria-label="Search study plan" value={query} onChange={event => setQuery(event.target.value)} placeholder="Course code or title" className="w-full border border-slate-300 rounded-md pl-7 pr-2 py-2 text-xs bg-white" />
        </div>
        <select aria-label="Filter study plan by level" value={level} onChange={event => setLevel(event.target.value)} className="border border-slate-300 rounded-md px-2 text-xs bg-white">
          <option value="all">All levels</option>
          {[1,2,3,4,5,6,7,8].map(value => <option key={value} value={value}>Level {value}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={readyOnly} onChange={event => setReadyOnly(event.target.checked)} />Show courses I can take now</label>
    </div>
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 bg-slate-50/50">
      <details className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
        <summary className="cursor-pointer font-semibold text-slate-700">Source and plan notes</summary>
        <p className="mt-2 text-slate-600 break-words">{plan.source}{plan.sourceLocation ? ` · Sheet: ${plan.sourceLocation}` : ''}</p>
        {plan.notes.length > 0 && <ul className="list-disc pl-4 mt-2 space-y-2 text-slate-600">{plan.notes.map(note => <li key={note}>{note}</li>)}</ul>}
        {plan.milestones && <ul className="list-disc pl-4 mt-2 space-y-2">{plan.milestones.map(item => <li key={item}>{item}</li>)}</ul>}
      </details>
      {shown.length === 0 && <p className="text-sm text-slate-500 p-4 text-center">No study-plan requirements match this search and level.</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start" aria-label="Advisor semester layout">
      {shown.map(period => <section key={period.id} className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="px-3 py-2 bg-slate-100 flex justify-between items-center gap-2">
          <h3 className="font-semibold text-xs">{period.label}</h3>
          <span className="text-[11px] text-slate-600 shrink-0">{getRequiredCredits(periods.filter(item => item.id === period.id))} required Cr</span>
        </div>
        <div aria-hidden="true" className="grid grid-cols-[54px_minmax(0,1fr)_30px_65px_65px] gap-1 px-2 py-2 bg-slate-50 border-t border-slate-200 text-[10px] font-semibold"><span>Code</span><span>Course title</span><span>Cr</span><span>Pre-req</span><span>Co-req</span></div>
        {period.requirements.map(requirement => {
          const codes = getRequirementCodes(requirement);
          const offered = codes.map(code => courseMap.get(normalizeCourseCode(code))).filter((course): course is Course => !!course && course.sections.length > 0);
          const registered = codes.some(code => enrolledCodes.has(normalizeCourseCode(code)));
          const choices = codes.map(code => courseMap.get(normalizeCourseCode(code))).filter((course): course is Course => !!course);
          const states = choices.map(course => getCourseEligibility(course, transcript, academicPlan ?? plan, academicRoute ?? route, enrolledSections, !academicPlan || academicPlan.id === plan.id ? requirement : undefined, studentMajorCode ?? plan.majorCode));
          const status = states.find(item => item.state === 'completed') ?? states.find(item => item.state === 'eligible') ?? states[0];
          const allClosed = offered.length > 0 && offered.every(course => course.sections.every(section => sectionAvailability(section).state !== 'eligible'));
          const completed = status?.state === 'completed';
          const ready = status?.state === 'eligible' && !allClosed;
          if (readyOnly && !ready) return null;
          return <div key={requirement.id} data-course-state={completed ? 'completed' : ready ? 'eligible' : 'blocked'} className={`p-3 border-t border-slate-100 text-xs ${completed ? 'bg-emerald-100' : ready ? 'bg-white' : 'bg-red-100'}`}>
            <div className="grid grid-cols-[54px_minmax(0,1fr)_30px_65px_65px] gap-1 items-start">
              <span className="font-mono font-semibold break-words">{requirement.alternatives?.join(' / ') ?? requirement.code ?? 'Elective'}</span>
              <div className="space-y-1"><p className="font-semibold leading-relaxed">{requirement.title}</p><p className={`text-[10px] ${completed ? 'text-emerald-900' : ready ? 'text-slate-600' : 'text-red-800'}`}>{completed ? 'Passed · course completed' : status && status.state !== 'eligible' ? status.reason : allClosed ? 'No available timed sections' : status?.reason ?? 'Advisor approval needed'}</p>
                {registered && <p className="font-semibold text-[10px]">In current schedule</p>}
                {offered.map(course => <button key={course.courseCode} type="button" onClick={() => onBrowseCourse(course.courseCode)} className="block text-left underline font-semibold text-[10px] py-1">View {course.courseCode} sections</button>)}
                {!offered.length && codes.length > 0 && <p className="text-[10px] text-slate-600">No sections in the current offering data.</p>}
                {requirement.kind === 'choice' && <p className="text-[10px]">Choose one.</p>}
                {requirement.kind === 'elective' && <p className="text-[10px]">Approved elective required.</p>}
                {requirement.counted === false && <p className="text-[10px]">Excluded from base required credits.</p>}
                {requirement.blockedCodes?.length ? <p className="text-[10px] text-amber-900">{requirement.matchingNote ?? 'Course identity requires confirmation.'}</p> : null}
              </div>
              <span>{requirement.credits}</span>
              <span className="break-words text-[10px]" aria-label={`Pre-req for ${requirement.code ?? requirement.id}`}>{requirement.prerequisites || 'None'}</span>
              <span className="break-words text-[10px]" aria-label={`Co-req for ${requirement.code ?? requirement.id}`}>{requirement.corequisites || 'None'}</span>
            </div>
          </div>;
        })}
        <div className="border-t border-slate-300 px-3 py-2 flex justify-between font-semibold text-xs"><span>Semester total</span><span>{getRequiredCredits(periods.filter(item => item.id === period.id))} Cr</span></div>
      </section>)}
      </div>
    </div>
  </div>;
}
