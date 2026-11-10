import { useMemo, useState } from 'react';
import { usePreferences } from '../preferences/usePreferences';
import { AlertCircle, BookOpen, CheckCircle2, ExternalLink, Search } from 'lucide-react';
import type { Course, EnrolledSection } from '../types/course';
import type { StudentTranscript } from '../types/transcript';
import { studyPlans } from '../data/studyPlansData';
import { getPlanPeriods, getRequiredCredits, getRequirementCodes, normalizeCourseCode } from '../utils/studyPlan';
import { transcriptService } from '../services/transcriptService';

interface StudyPlanViewProps {
  planId: string;
  onSelectPlan: (id: string) => void;
  courses: Course[];
  enrolledSections: EnrolledSection[];
  onBrowseCourse: (code: string) => void;
  route: 'standard' | 'coop';
  onSelectRoute: (route: 'standard' | 'coop') => void;
  transcript?: StudentTranscript | null;
  onOpenFullPlan?: () => void;
}

export function StudyPlanView({
  planId,
  onSelectPlan,
  courses,
  enrolledSections,
  onBrowseCourse,
  route,
  onSelectRoute,
  transcript = null,
  onOpenFullPlan,
}: StudyPlanViewProps) {
  const [level, setLevel] = useState('all');
  const { t } = usePreferences();
  const [query, setQuery] = useState('');
  const plan = studyPlans.find((item) => item.id === planId) ?? studyPlans[0];
  const majorPlans = studyPlans.filter((item) => item.majorCode === plan.majorCode);
  const majors = studyPlans.filter(
    (item, index, all) => all.findIndex((p) => p.majorCode === item.majorCode) === index
  );
  const periods = getPlanPeriods(plan, route);
  const listedCredits = getRequiredCredits(periods);
  const courseMap = useMemo(
    () => new Map(courses.map((course) => [normalizeCourseCode(course.courseCode), course])),
    [courses]
  );

  const shown = periods
    .filter((period) => level === 'all' || String(period.level) === level)
    .map((period) => ({
      ...period,
      requirements: period.requirements.filter((requirement) =>
        [requirement.title, t(requirement.title), requirement.code ?? '', ...(requirement.alternatives ?? [])]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      ),
    }))
    .filter((period) => period.requirements.length > 0);

  const selectPlan = (id: string) => {
    onSelectPlan(id);
    setLevel('all');
    setQuery('');
    onSelectRoute('standard');
  };

  if (!planId) {
    return (
      <div className="p-4 space-y-3">
        <h2 className="font-bold text-base">Major study plans</h2>
        <label htmlFor="plan-major" className="block text-xs font-semibold">
          Select a major to see an uploaded study plan.
        </label>
        <select
          id="plan-major"
          value=""
          onChange={(event) =>
            selectPlan(
              studyPlans.find((item) => item.majorCode === event.target.value && item.id === 'ai-v2')?.id ??
                studyPlans.find((item) => item.majorCode === event.target.value)!.id
            )
          }
          className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs"
        >
          <option value="" disabled>
            Select a major...
          </option>
          {majors.map((item) => (
            <option key={item.majorCode} value={item.majorCode}>
              {item.majorName}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-0 flex-1">
      {/* Top Header Controls */}
      <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700" />
            Major study plans
          </h2>
          {onOpenFullPlan && (
            <button
              type="button"
              onClick={onOpenFullPlan}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100/70 hover:bg-emerald-200/80 px-2 py-1 rounded-md transition-colors shadow-2xs"
            >
              <span>Full Screen Plan</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Legend strip */}
        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
            Green: Completed
          </span>
          <span className="px-1.5 py-0.5 rounded bg-white text-slate-800 border border-slate-300">
            White: Available
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-300">
            Red: Not Offered
          </span>
          <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-300">
            Blue: Enrolled
          </span>
        </div>

        <label className="block text-xs font-semibold" htmlFor="plan-major">
          Major
        </label>
        <select
          id="plan-major"
          value={plan.majorCode}
          onChange={(event) =>
            selectPlan(
              studyPlans.find((item) => item.majorCode === event.target.value && item.id === 'ai-v2')?.id ??
                studyPlans.find((item) => item.majorCode === event.target.value)!.id
            )
          }
          className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs"
        >
          {majors.map((item) => (
            <option key={item.majorCode} value={item.majorCode}>
              {item.majorName}
            </option>
          ))}
        </select>

        {majorPlans.length > 1 ? (
          <div>
            <label htmlFor="plan-version" className="block text-xs font-semibold mb-1">
              Plan version
            </label>
            <select
              id="plan-version"
              value={plan.id}
              onChange={(event) => selectPlan(event.target.value)}
              className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs"
            >
              {majorPlans.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.version}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            {plan.college} · {plan.version}
          </p>
        )}

        {plan.coop && (
          <div>
            <label htmlFor="plan-route" className="block text-xs font-semibold mb-1">
              Study route
            </label>
            <select
              id="plan-route"
              value={route}
              onChange={(event) => onSelectRoute(event.target.value as 'standard' | 'coop')}
              className="w-full border border-slate-300 rounded-md bg-white px-2 py-2 text-xs"
            >
              <option value="standard">Standard electives</option>
              <option value="coop">Co-op replaces three electives</option>
            </select>
          </div>
        )}

        <div className="text-xs flex flex-wrap gap-x-3 gap-y-1 text-emerald-900">
          <span className="font-semibold">Listed required credits: {listedCredits}</span>
          <span>
            {plan.statedCredits === null
              ? 'Program total not stated in source'
              : `Source program total: ${plan.statedCredits}`}
          </span>
        </div>

        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-2 top-2.5 w-3.5 h-3.5 text-slate-400" />
            <input
              aria-label="Search study plan"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Course code or title"
              className="w-full border border-slate-300 rounded-md pl-7 pr-2 py-2 text-xs bg-white"
            />
          </div>
          <select
            aria-label="Filter study plan by level"
            value={level}
            onChange={(event) => setLevel(event.target.value)}
            className="border border-slate-300 rounded-md px-2 text-xs bg-white"
          >
            <option value="all">All levels</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((value) => (
              <option key={value} value={value}>
                Level {value}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Requirements List with Color-Coding */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 bg-slate-50/50">
        <details className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-slate-700">Source and plan notes</summary>
          <p className="mt-2 text-slate-600 break-words">
            {plan.source}
            {plan.sourceLocation ? ` · Sheet: ${plan.sourceLocation}` : ''}
          </p>
          {plan.notes.length > 0 && (
            <ul className="list-disc pl-4 mt-2 space-y-2 text-slate-600">
              {plan.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </details>

        {shown.length === 0 && (
          <p className="text-sm text-slate-500 p-4 text-center">No study-plan requirements match this search.</p>
        )}

        {shown.map((period) => (
          <section key={period.id} className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="px-3 py-2 bg-slate-100 flex justify-between items-center gap-2 border-b border-slate-200">
              <h3 className="font-semibold text-xs text-slate-800">{period.label}</h3>
              <span className="text-[11px] text-slate-600 shrink-0">
                {getRequiredCredits(periods.filter((item) => item.id === period.id))} required Cr
              </span>
            </div>

            {period.requirements.map((requirement) => {
              const codes = getRequirementCodes(requirement);
              const resolved = transcriptService.getRequirementStatus(
                codes,
                transcript,
                courseMap,
                enrolledSections
              );

              const offered = codes
                .map((code) => courseMap.get(normalizeCourseCode(code)))
                .filter((course): course is Course => !!course && course.sections.length > 0);

              // 4-Color Card Scheme
              let statusBorder = 'border-slate-100 bg-white';
              if (resolved.status === 'completed') {
                statusBorder = 'border-emerald-300 bg-emerald-50/70';
              } else if (resolved.status === 'enrolled') {
                statusBorder = 'border-sky-300 bg-sky-50/80';
              } else if (resolved.status === 'not-offered') {
                statusBorder = 'border-rose-200 bg-rose-50/50';
              }

              return (
                <div
                  key={requirement.id}
                  className={`p-3 border-t space-y-1.5 text-xs transition-colors ${statusBorder}`}
                >
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <span className="font-mono font-semibold text-slate-700">
                      {requirement.alternatives?.join(' / ') ?? requirement.code ?? 'Elective slot'}
                    </span>

                    {/* Status Pill */}
                    {resolved.status === 'completed' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-200 text-emerald-900">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        <span>Completed ({resolved.completedDetails?.grade})</span>
                      </span>
                    )}
                    {resolved.status === 'enrolled' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-200 text-sky-900">
                        <span>In Schedule</span>
                      </span>
                    )}
                    {resolved.status === 'not-offered' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                        <AlertCircle className="w-2.5 h-2.5" />
                        <span>Not Offered</span>
                      </span>
                    )}
                    {resolved.status === 'available' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-emerald-800 border border-emerald-300">
                        <span>Available</span>
                      </span>
                    )}

                    <span className="ml-auto text-slate-500 font-mono font-semibold">
                      {requirement.credits} Cr
                    </span>
                  </div>

                  <p className="font-semibold text-slate-800 leading-relaxed">{requirement.title}</p>
                  {requirement.prerequisites && (
                    <p className="text-[11px] text-slate-600">Prerequisite: {requirement.prerequisites}</p>
                  )}
                  {requirement.corequisites && (
                    <p className="text-[11px] text-slate-600">Co-requisite: {requirement.corequisites}</p>
                  )}

                  {offered.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {offered.map((course) => (
                        <button
                          key={course.courseCode}
                          type="button"
                          onClick={() => onBrowseCourse(course.courseCode)}
                          className="text-[11px] font-semibold text-emerald-800 border border-emerald-200 bg-white hover:bg-emerald-50 px-2 py-1 rounded shadow-2xs"
                        >
                          View {course.courseCode} sections
                        </button>
                      ))}
                    </div>
                  ) : codes.length > 0 && resolved.status !== 'completed' ? (
                    <p className="text-[11px] text-rose-700 font-medium">
                      No sections offered in the current semester catalog.
                    </p>
                  ) : null}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
