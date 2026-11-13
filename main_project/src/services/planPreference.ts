import type { StudentUser } from '../types/auth';
import type { StudyPlan } from '../types/studyPlan';

export interface PlanSelection { id: string; route: 'standard' | 'coop' }
const key = (user: StudentUser) => `upm_plan_${user.profileMode === 'demo' ? 'demo_' : ''}${user.id}_${user.department}`;

export function loadPlanSelection(user: StudentUser | null, plans: StudyPlan[], defaultId: string): PlanSelection {
  const fallback: PlanSelection = { id: defaultId, route: 'standard' };
  if (!user) return fallback;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(user)) ?? 'null');
    if (!value || typeof value !== 'object' || !('id' in value) || !('route' in value)) return fallback;
    const plan = plans.find(item => item.id === value.id && item.majorCode === user.department);
    if (!plan || !['standard', 'coop'].includes(String(value.route))) return fallback;
    return { id: plan.id, route: value.route === 'coop' && plan.coop ? 'coop' : 'standard' };
  } catch { return fallback; }
}

export function savePlanSelection(user: StudentUser, selection: PlanSelection): boolean {
  try { localStorage.setItem(key(user), JSON.stringify(selection)); return true; }
  catch { return false; }
}
