import { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import type { Course, EnrolledSection } from '../types/course';
import { studyPlans } from '../data/studyPlansData';
import { getPlanPeriods, getRequiredCredits, getRequirementCodes, normalizeCourseCode, resolveStudyPlanIdentities } from '../utils/studyPlan';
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
}

export function StudyPlanView({ planId, onSelectPlan, courses, enrolledSections, onBrowseCourse, route, onSelectRoute, transcript }: StudyPlanViewProps) {
  const [level, setLevel] = useState('all');
  const [query, setQuery] = useState('');
  const [readyOnly, setReadyOnly] = useState(false);
  const resolvedPlans = useMemo(() => resolveStudyPlanIdentities(studyPlans, courses), [courses]);
  const plan = resolvedPlans.find(item => item.id === planId) ?? resolvedPlans[0];
  const majorPlans = studyPlans.filter(item => item.majorCode === plan.majorCode);
  const majors = studyPlans.filter((item, index, all) => all.findIndex(p => p.majorCode === item.majorCode) === index);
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
    onSelectRoute('standard');
    setReadyOnly(false);
  };

  if (!planId) return <div className="p-4 space-y-3">
    <h2 className="font-bold text-base">Major study plans</h2>
    <label htmlFor="plan-major" className="block text-xs font-semibold">Select a major to see an uploaded study plan.</label>
    <select id="plan-major" value="" onChange={event => selectPlan(studyPlans.find(item => item.majorCode === event.target.value && item.id === 'ai-v2')?.id ?? studyPlans.find(item => item.majorCode === event.target.value)!.id)} className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs">
      <option value="" disabled>Select a major...</option>
      {majors.map(item => <option key={item.majorCode} value={item.majorCode}>{item.majorName}</option>)}
    </select>
  </div>;

  return <div className="flex flex-col min-h-0 flex-1">
    <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
      <h2 className="font-bold text-base flex items-center gap-2"><BookOpen className="w-5 h-5 text-emerald-700" />Major study plans</h2>
      <label className="block text-xs font-semibold" htmlFor="plan-major">Major</label>
      <select id="plan-major" value={plan.majorCode} onChange={event => selectPlan(studyPlans.find(item => item.majorCode === event.target.value && item.id === 'ai-v2')?.id ?? studyPlans.find(item => item.majorCode === event.target.value)!.id)} className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs">
        {majors.map(item => <option key={item.majorCode} value={item.majorCode}>{item.majorName}</option>)}
      </select>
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
      {shown.map(period => <section key={period.id} className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="px-3 py-2 bg-slate-100 flex justify-between items-center gap-2">
          <h3 className="font-semibold text-xs">{period.label}</h3>
          <span className="text-[11px] text-slate-600 shrink-0">{getRequiredCredits(periods.filter(item => item.id === period.id))} required Cr</span>
        </div>
        {period.requirements.map(requirement => {
          const codes = getRequirementCodes(requirement);
          const offered = codes.map(code => courseMap.get(normalizeCourseCode(code))).filter((course): course is Course => !!course && course.sections.length > 0);
          const registered = codes.some(code => enrolledCodes.has(normalizeCourseCode(code)));
          const choices = codes.map(code => courseMap.get(normalizeCourseCode(code))).filter((course): course is Course => !!course);
          const states = choices.map(course => getCourseEligibility(course, transcript, plan, route, enrolledSections, requirement));
          const status = states.find(item => item.state === 'completed') ?? states.find(item => item.state === 'eligible') ?? states[0];
          const allClosed = offered.length > 0 && offered.every(course => course.sections.every(section => sectionAvailability(section).state !== 'eligible'));
          const completed = status?.state === 'completed';
          const ready = status?.state === 'eligible' && !allClosed;
          if (readyOnly && !ready) return null;
          return <div key={requirement.id} data-course-state={completed ? 'completed' : ready ? 'eligible' : 'blocked'} className={`p-3 border-t border-slate-100 space-y-1.5 text-xs ${completed ? 'bg-emerald-50' : ready ? 'bg-white' : 'bg-red-50'}`}>
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="font-mono font-semibold text-slate-700">{requirement.alternatives?.join(' / ') ?? requirement.code ?? 'Elective slot'}</span>
              <span className="ml-auto text-slate-500">{requirement.credits} Cr</span>
            </div>
            <p className="font-semibold text-slate-800 leading-relaxed">{requirement.title}</p>
            <p className={`text-[11px] font-medium ${completed ? 'text-emerald-800' : ready ? 'text-slate-600' : 'text-red-700'}`}>{completed ? 'Passed · course completed' : allClosed ? 'No available timed sections' : status?.reason ?? (requirement.blockedCodes?.length ? 'Course identity requires confirmation' : 'Select an approved elective with your advisor')}</p>
            {requirement.kind === 'choice' && <p className="text-[11px] text-indigo-700">Choose one of the listed courses.</p>}
            {requirement.kind === 'elective' && <p className="text-[11px] text-indigo-700">Elective requirement; select an approved course.</p>}
            {requirement.kind === 'elective-option' && <p className="text-[11px] text-indigo-700">Elective option; excluded from required-credit total.</p>}
            {requirement.counted === false && requirement.kind !== 'elective-option' && <p className="text-[11px] text-slate-500">Outside the base required-credit total.</p>}
            {requirement.prerequisites && <p className="text-[11px] text-slate-600">Prerequisite: {requirement.prerequisites}</p>}
            {requirement.corequisites && <p className="text-[11px] text-slate-600">Co-requisite: {requirement.corequisites}</p>}
            {requirement.blockedCodes?.length ? <p className="text-[11px] text-amber-800">{requirement.matchingNote ?? `${requirement.blockedCodes.join(', ')} needs course-code confirmation; see plan notes.`}</p> : null}
            {registered && <p className="text-[11px] text-emerald-700 font-semibold">In current schedule</p>}
            {offered.length > 0 ? <div className="flex flex-wrap gap-2 pt-1">
              {offered.map(course => <button key={course.courseCode} type="button" onClick={() => onBrowseCourse(course.courseCode)} className="text-[11px] font-semibold text-emerald-800 border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded">View {course.courseCode} sections</button>)}
            </div> : codes.length > 0 ? <p className="text-[11px] text-slate-500">No sections in the current offering data.</p> : null}
          </div>;
        })}
      </section>)}
    </div>
  </div>;
}
