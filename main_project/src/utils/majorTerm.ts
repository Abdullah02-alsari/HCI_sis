import type { AcademicTerm } from '../types/academicTerm';
import type { StudyPlan, PlanPeriod } from '../types/studyPlan';
import type { Eligibility } from '../types/transcript';
import { getPlanPeriods, normalizeCourseCode } from './studyPlan';

export const TERM_LABELS: Record<AcademicTerm, string> = { fall: 'الفصل الأول (الخريف)', spring: 'الفصل الثاني (الربيع)', summer: 'الفصل الصيفي' };
const majorPrefixes: Record<string, string[]> = { IHM: ['HOSP', 'HMGT'] };

export function academicTermFromLabel(label: string): AcademicTerm | null {
  const matches: AcademicTerm[] = [];
  if (/\b(?:fall|autumn)\b|الفصل\s*(?:الدراسي\s*)?الأول/i.test(label)) matches.push('fall');
  if (/\bspring\b|الفصل\s*(?:الدراسي\s*)?الثاني/i.test(label)) matches.push('spring');
  if (/\bsummer\b|الصيفي/i.test(label)) matches.push('summer');
  return matches.length === 1 ? matches[0] : null;
}

export function periodAcademicTerm(period: PlanPeriod): AcademicTerm | null {
  if (/summer|صيف/i.test(period.id + ' ' + period.label)) return 'summer';
  const semester = /semester\s*([12])\b/i.exec(period.label);
  const level = period.level;
  const regular = /^level-[1-8]$/.test(period.id) || /^level\s+[1-8]$/i.test(period.label) || semester !== null;
  if (!regular || !Number.isInteger(level) || level === null || level < 1 || level > 8) return null;
  const term = level % 2 === 1 ? 'fall' : 'spring';
  if (semester && (semester[1] === '1' ? 'fall' : 'spring') !== term) return null;
  return term;
}

/** Only this student's own major-prefix courses are seasonal; other prefixes are shared. */
export function majorTermEligibility(code: string, plan: StudyPlan | undefined, route: 'standard' | 'coop', term: AcademicTerm | null, studentMajor?: string): Eligibility {
  const normalized = normalizeCourseCode(code);
  const major = (studentMajor ?? plan?.majorCode)?.trim().toUpperCase();
  const prefix = normalized.split(' ')[0];
  if (!major || !(majorPrefixes[major] ?? [major]).includes(prefix)) return { state: 'eligible', reason: 'مادة مشتركة؛ لا يطبق عليها قيد فصل التخصص' };
  if (!plan || plan.majorCode.toUpperCase() !== major) return { state: 'review', reason: 'يلزم توفر خطة تخصصك الرسمية لتحديد الفصل الذي تطرح فيه هذه المادة' };
  if (!term) return { state: 'review', reason: 'الفصل الحالي غير معروف في مصدر الشعب؛ لا يمكن تأكيد إتاحة مادة التخصص' };
  const placements = getPlanPeriods(plan, route).filter(period => period.requirements.some(requirement =>
    requirement.kind !== 'elective' && (normalizeCourseCode(requirement.code ?? '') === normalized
      || requirement.alternatives?.some(value => normalizeCourseCode(value) === normalized))));
  if (!placements.length) return { state: 'review', reason: 'لم تحدد الخطة فصلًا لهذه المادة بعينها؛ يلزم اعتماد فصلها قبل إضافتها' };
  const terms = placements.map(periodAcademicTerm);
  if (terms.some(value => value === null)) return { state: 'review', reason: 'موضع المادة في الخطة غير مؤكد؛ لا يمكن افتراض فصل طرحها' };
  const allowed = [...new Set(terms as AcademicTerm[])];
  return allowed.includes(term) ? { state: 'eligible', reason: `متاحة حسب الخطة في ${TERM_LABELS[term]}` }
    : { state: 'blocked', reason: `مادة تخصص تُطرح حسب الخطة في ${allowed.map(value => TERM_LABELS[value]).join(' أو ')} فقط؛ الفصل الحالي ${TERM_LABELS[term]}` };
}
