import type { StudyPlan } from '../types/studyPlan';

const modules = import.meta.glob<StudyPlan>('./studyPlans/*.json', { eager: true, import: 'default' });
export const studyPlans = Object.values(modules).sort((a, b) =>
  a.majorName.localeCompare(b.majorName) || a.version.localeCompare(b.version));

export function getDefaultPlanId(department: string): string {
  // V2 is explicitly identified; the earlier Normal sheet stays available.
  return studyPlans.find(plan => plan.majorCode === department && plan.id === 'ai-v2')?.id
    ?? studyPlans.find(plan => plan.majorCode === department)?.id ?? (['CS', 'ACCT', 'MGT'].includes(department) ? `pending:${department}` : '');
}
