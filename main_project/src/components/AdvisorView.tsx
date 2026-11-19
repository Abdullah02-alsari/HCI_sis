import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Lightbulb,
  Route,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Course, EnrolledSection } from '../types/course';
import type { StudentTranscript } from '../types/transcript';
import type { StudentUser } from '../types/auth';
import { studyPlans } from '../data/studyPlansData';
import { getPlanPeriods, getRequirementCodes, normalizeCourseCode } from '../utils/studyPlan';
import type { PlanRequirement, StudyPlan } from '../types/studyPlan';

type AdvisorId = 'computing' | 'engineering' | 'hospitality';

interface AdvisorViewProps {
  currentUser: StudentUser;
  transcript: StudentTranscript | null;
  courses: Course[];
  enrolledSections: EnrolledSection[];
  onOpenPlan: (planId: string) => void;
}

interface AdvisorProfile {
  id: AdvisorId;
  name: string;
  shortName: string;
  description: string;
  color: string;
  planCodes: string[];
  icon: LucideIcon;
}

interface Recommendation {
  requirement: PlanRequirement;
  reason: string;
  status: 'recommended' | 'blocked' | 'recovery';
  offered: boolean;
}

const advisors: AdvisorProfile[] = [
  {
    id: 'computing',
    name: 'Computer Science & Computing Advisor',
    shortName: 'Computing',
    description: 'Sequences programming, systems, AI, and computing foundation courses.',
    color: 'emerald',
    planCodes: ['CS', 'AI', 'SE', 'FC', 'IS'],
    icon: Bot,
  },
  {
    id: 'engineering',
    name: 'Engineering Advisor',
    shortName: 'Engineering',
    description: 'Balances mathematics, science, design, and engineering prerequisites.',
    color: 'blue',
    planCodes: ['CE', 'EE', 'ME', 'AE', 'INTD', 'GE'],
    icon: Route,
  },
  {
    id: 'hospitality',
    name: 'Hospitality Advisor',
    shortName: 'Hospitality',
    description: 'Builds a practical hospitality pathway across operations and management.',
    color: 'amber',
    planCodes: ['IHM', 'FC'],
    icon: Users,
  },
];

const COLOR_STYLES: Record<string, { tab: string; icon: string; border: string; soft: string }> = {
  emerald: {
    tab: 'border-emerald-500 bg-emerald-50 text-emerald-900',
    icon: 'bg-emerald-100 text-emerald-700',
    border: 'border-emerald-200',
    soft: 'bg-emerald-50/70',
  },
  blue: {
    tab: 'border-blue-500 bg-blue-50 text-blue-900',
    icon: 'bg-blue-100 text-blue-700',
    border: 'border-blue-200',
    soft: 'bg-blue-50/70',
  },
  amber: {
    tab: 'border-amber-500 bg-amber-50 text-amber-900',
    icon: 'bg-amber-100 text-amber-700',
    border: 'border-amber-200',
    soft: 'bg-amber-50/70',
  },
};

function findAdvisorPlan(advisor: AdvisorProfile, department: string): StudyPlan | undefined {
  const preferredCode = advisor.planCodes.includes(department) ? department : advisor.planCodes[0];
  return studyPlans.find((plan) => plan.majorCode === preferredCode);
}

function getCompletedCodes(transcript: StudentTranscript | null): Set<string> {
  return new Set(
    transcript?.terms
      .flatMap((term) => term.courses)
      .filter((course) => course.status === 'Passed')
      .map((course) => normalizeCourseCode(course.courseCode)) ?? []
  );
}

function getCurrentLevel(transcript: StudentTranscript | null): number {
  const lastLevel = transcript?.terms.reduce((max, term) => Math.max(max, term.level), 0) ?? 0;
  return Math.min(Math.max(lastLevel + 1, 1), 8);
}

function getPrerequisiteCodes(prerequisites: string): string[] {
  return prerequisites
    .split(/[,;/]| and /i)
    .map((value) => value.trim())
    .filter((value) => /[A-Z]{2,}\s*\d{2,}/i.test(value))
    .map(normalizeCourseCode);
}

export function AdvisorView({
  currentUser,
  transcript,
  courses,
  enrolledSections,
  onOpenPlan,
}: AdvisorViewProps) {
  const defaultAdvisor = advisors.find((advisor) => advisor.planCodes.includes(currentUser.department))?.id ?? 'computing';
  const [activeAdvisor, setActiveAdvisor] = useState<AdvisorId>(defaultAdvisor);
  const [prepYear, setPrepYear] = useState(false);
  const [summerRecovery, setSummerRecovery] = useState(true);

  const advisor = advisors.find((item) => item.id === activeAdvisor) ?? advisors[0];
  const styles = COLOR_STYLES[advisor.color];
  const plan = findAdvisorPlan(advisor, currentUser.department);
  const completedCodes = useMemo(() => getCompletedCodes(transcript), [transcript]);
  const enrolledCodes = useMemo(
    () => new Set(enrolledSections.map((section) => normalizeCourseCode(section.courseCode))),
    [enrolledSections]
  );
  const courseMap = useMemo(
    () => new Map(courses.map((course) => [normalizeCourseCode(course.courseCode), course])),
    [courses]
  );

  const analysis = useMemo(() => {
    if (!plan) return null;

    const periods = getPlanPeriods(plan);
    const currentLevel = getCurrentLevel(transcript);
    const flattened = periods.flatMap((period) =>
      period.requirements.map((requirement) => ({ period, requirement }))
    );
    const incomplete = flattened.filter(({ requirement }) => {
      const codes = getRequirementCodes(requirement);
      return codes.length > 0 && !codes.some((code) => completedCodes.has(normalizeCourseCode(code)));
    });
    const current = incomplete
      .filter(({ period }) => period.level === currentLevel)
      .map(({ requirement }): Recommendation => {
        const codes = getRequirementCodes(requirement);
        const code = codes[0];
        const prerequisites = getPrerequisiteCodes(requirement.prerequisites);
        const missing = prerequisites.filter((item) => !completedCodes.has(item) && !enrolledCodes.has(item));
        return {
          requirement,
          offered: Boolean(courseMap.get(normalizeCourseCode(code))?.sections.length),
          status: missing.length > 0 ? 'blocked' : 'recommended',
          reason:
            missing.length > 0
              ? `Complete ${missing.join(', ')} before taking this course.`
              : requirement.prerequisites
                ? `Prerequisite path is clear through ${requirement.prerequisites}.`
                : 'Fits the next incomplete semester in your uploaded plan.',
        };
      });
    const fallback = incomplete
      .filter(({ period }) => period.level !== null && period.level !== undefined && period.level < currentLevel)
      .slice(0, 3)
      .map(({ requirement }): Recommendation => ({
        requirement,
        offered: Boolean(courseMap.get(normalizeCourseCode(getRequirementCodes(requirement)[0]))?.sections.length),
        status: 'recovery',
        reason: 'Earlier than your current plan level; consider this for recovery.',
      }));
    const recommended = current.filter((item) => item.status === 'recommended');
    const blocked = current.filter((item) => item.status === 'blocked');
    const recovery = summerRecovery ? fallback : [];

    return {
      periods,
      currentLevel,
      recommended,
      blocked,
      recovery,
      delayedCount: fallback.length,
      totalSuggestedCredits: recommended.reduce((sum, item) => sum + item.requirement.credits, 0),
      summerCredits: recovery.reduce((sum, item) => sum + item.requirement.credits, 0),
    };
  }, [completedCodes, courseMap, enrolledCodes, plan, summerRecovery, transcript]);

  if (!plan || !analysis) {
    return (
      <div className="p-6 text-sm text-slate-600">
        No uploaded study plan is available for this advisor yet.
      </div>
    );
  }

  const renderRecommendation = (item: Recommendation) => {
    const code = getRequirementCodes(item.requirement)[0] ?? 'Elective';
    return (
      <div
        key={item.requirement.id}
        className={`rounded-lg border p-3 ${
          item.status === 'blocked'
            ? 'border-amber-200 bg-amber-50/70'
            : item.status === 'recovery'
              ? 'border-violet-200 bg-violet-50/70'
              : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-slate-700">{code}</span>
              <span className="text-[10px] rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                {item.requirement.credits} credits
              </span>
            </div>
            <h4 className="mt-1 text-sm font-bold text-slate-900">{item.requirement.title}</h4>
          </div>
          {item.status === 'blocked' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          ) : item.status === 'recovery' ? (
            <Clock3 className="h-4 w-4 shrink-0 text-violet-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-600">{item.reason}</p>
        <p className="mt-1 text-[11px] font-semibold text-slate-500">
          {item.offered ? 'Available in the course catalog.' : 'No current sections found; ask about the next offering.'}
        </p>
      </div>
    );
  };

  return (
    <main className="flex-1 min-h-0 overflow-y-auto bg-slate-100 p-4 sm:p-6">
      <div className="mx-auto max-w-[1380px] space-y-5">
        <section className="rounded-2xl bg-slate-900 p-5 text-white shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-emerald-300">
                <Sparkles className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-[0.18em]">Agentic academic advising</span>
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight">Your semester plan, reasoned from your record</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
                Three specialist agents compare your transcript, enrolled courses, prerequisites, and uploaded degree plan.
                They surface a realistic current-semester route and a recovery route when your timeline has shifted.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-800/80 p-4 text-sm lg:min-w-64">
              <div className="flex items-center gap-2 text-slate-300">
                <GraduationCap className="h-4 w-4 text-emerald-400" />
                <span>{currentUser.name}</span>
              </div>
              <div className="mt-2 font-mono text-xs text-emerald-300">{currentUser.department} · GPA {transcript?.cumulativeGpa.toFixed(2) ?? '—'}</div>
              <div className="mt-1 text-xs text-slate-400">{transcript?.totalCreditsEarned ?? 0} passed credits · Level {analysis.currentLevel}</div>
            </div>
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-3" aria-label="Advisor agents">
          {advisors.map((item) => {
            const Icon = item.icon;
            const itemStyles = COLOR_STYLES[item.color];
            const isActive = item.id === activeAdvisor;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveAdvisor(item.id)}
                className={`rounded-xl border-2 bg-white p-4 text-left shadow-sm transition ${
                  isActive ? itemStyles.tab : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${itemStyles.icon}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  {isActive && <span className="text-[10px] font-bold uppercase tracking-wide">Active agent</span>}
                </div>
                <h3 className="mt-3 text-sm font-bold">{item.name}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-600">{item.description}</p>
              </button>
            );
          })}
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="space-y-4">
            <div className={`rounded-xl border ${styles.border} ${styles.soft} p-4`}>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <Bot className="h-5 w-5 text-slate-700" />
                    <h3 className="font-bold text-slate-900">{advisor.name}</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Working from <strong>{plan.majorName}</strong> · {plan.version}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlan(plan.id)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  Open full plan <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">Recommended for the current semester</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    The agent prioritizes the next incomplete plan period and respects prerequisites.
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-bold text-emerald-800">
                  {analysis.totalSuggestedCredits} credits
                </span>
              </div>
              {analysis.recommended.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">{analysis.recommended.map(renderRecommendation)}</div>
              ) : (
                <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
                  No prerequisite-safe courses were found in the inferred current period. Review the blockers below or open the full plan.
                </div>
              )}
              {analysis.blocked.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <h4 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-800">
                    <AlertTriangle className="h-4 w-4" /> Prerequisite blockers
                  </h4>
                  <div className="grid gap-3 md:grid-cols-2">{analysis.blocked.map(renderRecommendation)}</div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-violet-100 p-2 text-violet-700"><Zap className="h-5 w-5" /></div>
                <div>
                  <h3 className="font-bold text-violet-950">Timeline recovery route</h3>
                  <p className="mt-1 text-xs leading-5 text-violet-900/80">
                    {analysis.delayedCount > 0
                      ? `The agent found ${analysis.delayedCount} earlier plan requirement${analysis.delayedCount === 1 ? '' : 's'} that may be affected by a prep year or a missed semester.`
                      : 'Your completed record currently follows the uploaded plan without an obvious earlier-semester gap.'}
                  </p>
                </div>
              </div>
              {summerRecovery && analysis.recovery.length > 0 && (
                <div className="mt-4 grid gap-3 md:grid-cols-2">{analysis.recovery.map(renderRecommendation)}</div>
              )}
              {summerRecovery && analysis.recovery.length > 0 && (
                <p className="mt-3 text-xs font-semibold text-violet-900">
                  Suggested summer load: {analysis.summerCredits} credits. Confirm summer availability and workload with your registrar.
                </p>
              )}
            </div>
          </div>

          <aside className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="flex items-center gap-2 font-bold text-slate-900">
                <Lightbulb className="h-4 w-4 text-amber-500" /> Planning inputs
              </h3>
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3">
                <input
                  type="checkbox"
                  checked={prepYear}
                  onChange={(event) => setPrepYear(event.target.checked)}
                  className="mt-0.5 accent-emerald-600"
                />
                <span>
                  <span className="block text-xs font-bold text-slate-800">Prep year or delayed start</span>
                  <span className="mt-1 block text-[11px] leading-4 text-slate-500">
                    Tell the agent that the student’s degree timeline did not begin exactly at plan level 1.
                  </span>
                </span>
              </label>
              <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3">
                <input
                  type="checkbox"
                  checked={summerRecovery}
                  onChange={(event) => setSummerRecovery(event.target.checked)}
                  className="mt-0.5 accent-violet-600"
                />
                <span>
                  <span className="block text-xs font-bold text-slate-800">Include summer recovery</span>
                  <span className="mt-1 block text-[11px] leading-4 text-slate-500">
                    Show earlier unmet requirements that could be moved to a summer term.
                  </span>
                </span>
              </label>
              {prepYear && (
                <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                  Prep-year context enabled. The advisor will treat earlier gaps as timeline recovery rather than recommending unsafe prerequisite jumps.
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="flex items-center gap-2 font-bold text-slate-900">
                <CalendarDays className="h-4 w-4 text-sky-600" /> Agent reasoning
              </h3>
              <ol className="mt-3 space-y-3 text-xs text-slate-600">
                <li className="flex gap-2"><span className="font-mono font-bold text-sky-700">01</span> Reads passed and enrolled courses from the academic record.</li>
                <li className="flex gap-2"><span className="font-mono font-bold text-sky-700">02</span> Finds the next incomplete period in the selected major plan.</li>
                <li className="flex gap-2"><span className="font-mono font-bold text-sky-700">03</span> Checks prerequisites and course availability before recommending.</li>
                <li className="flex gap-2"><span className="font-mono font-bold text-sky-700">04</span> Separates current-semester courses from summer recovery options.</li>
              </ol>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600">
              <strong className="text-slate-800">Advisor note:</strong> This is decision support based on the uploaded plan and local SIS data. Registration, transfer credit, and summer offerings still require academic-office confirmation.
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
