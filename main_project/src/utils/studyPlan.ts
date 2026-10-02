import type { Course } from '../types/course';
import type { PlanRequirement, StudyPlan, PlanPeriod } from '../types/studyPlan';

export function normalizeCourseCode(value: string): string {
  return value.trim().toUpperCase().replace(/([A-Z]+)(\d)/g, '$1 $2').replace(/\s+/g, ' ');
}

/** Preserve separate elective slots. Co-op replaces requirements, never adds to them. */
export function getPlanPeriods(plan: StudyPlan, route: 'standard' | 'coop' = 'standard'): PlanPeriod[] {
  if (route !== 'coop' || !plan.coop) return plan.periods;
  const coop = plan.coop;
  return plan.periods.map(period => {
    const replacement = coop.replaces.find(item => item.periodId === period.id);
    if (!replacement) return period;
    const requirements = period.requirements.filter((_, i) => !replacement.indexes.includes(i));
    requirements.push({ id: `${plan.id}:coop`, code: coop.code, title: coop.title,
      credits: coop.credits, kind: 'course', prerequisites: '', corequisites: '' });
    return { ...period, requirements };
  });
}

export function getRequiredCredits(periods: PlanPeriod[]): number {
  return periods.flatMap(period => period.requirements)
    .filter(requirement => requirement.counted !== false)
    .reduce((total, requirement) => total + requirement.credits, 0);
}

/** No assumed equivalence between legacy department codes or disputed course identities. */
export function getRequirementCodes(requirement: PlanRequirement): string[] {
  if (requirement.kind === 'elective') return [];
  return (requirement.alternatives ?? (requirement.code ? [requirement.code] : []))
    .filter(code => !requirement.blockedCodes?.includes(code));
}

/** Extend the catalog without generating CRNs, instructors, times, or elective pseudo-courses. */
export function mergeStudyPlanCourses(offered: Course[], plans: StudyPlan[], preservePublishedCredits = false): Course[] {
  const map = new Map(offered.map(course => [normalizeCourseCode(course.courseCode), course]));
  const planCredits = new Map<string, Set<number>>();
  for (const plan of plans) {
    const requirements = plan.periods.flatMap(period => period.requirements);
    if (plan.coop) requirements.push({ id: `${plan.id}:coop`, code: plan.coop.code,
      title: plan.coop.title, credits: plan.coop.credits, kind: 'course', prerequisites: '', corequisites: '' });
    for (const requirement of requirements) {
      for (const code of getRequirementCodes(requirement)) {
        const key = normalizeCourseCode(code);
        const credits = planCredits.get(key) ?? new Set<number>();
        credits.add(requirement.credits);
        planCredits.set(key, credits);
        if (!map.has(key)) map.set(key, {
          department: key.split(' ')[0], courseCode: key, courseName: requirement.title,
          credits: requirement.credits, sections: [],
        });
      }
    }
  }
  // Use the supplied academic credits when all plans agree, including after schedule reload.
  // Preserve section records and avoid arbitrarily resolving conflicting plan credit values.
  for (const [key, credits] of planCredits) {
    if (credits.size === 1 && !(preservePublishedCredits && map.get(key)!.sections.length > 0)) map.set(key, { ...map.get(key)!, credits: [...credits][0] });
  }
  return [...map.values()];
}

/** Resolve old dataset identity warnings only when the actual offering title agrees exactly. */
export function resolveStudyPlanIdentities(plans: StudyPlan[], courses: Course[]): StudyPlan[] {
  const title = (text: string) => text.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
  return plans.map(plan => ({ ...plan, periods: plan.periods.map(period => ({ ...period, requirements: period.requirements.map(requirement => {
    if (!requirement.blockedCodes?.length) return requirement;
    const blockedCodes = requirement.blockedCodes.filter(code => {
      const offered = courses.find(course => course.courseCode === normalizeCourseCode(code) && course.sections.some(section => section.enrollmentRequirements !== undefined));
      return !offered || title(offered.courseName) !== title(requirement.title);
    });
    return { ...requirement, blockedCodes };
  }) })) }));
}
