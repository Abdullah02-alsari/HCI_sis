import type { Course, CourseSection, EnrolledSection } from '../types/course';
import type { PlanRequirement, StudyPlan } from '../types/studyPlan';
import type { Eligibility, Transcript } from '../types/transcript';
import { completedCredits, passedCourseCodes } from './transcript';
import { getPlanPeriods, getRequirementCodes, normalizeCourseCode } from './studyPlan';
import { timeToMinutes } from './conflictDetector';

// Explicit grammar only. Free-text approvals, unreadable rules and unrecognized syntax require review.
export function evaluateRule(rule: string, codes: Set<string>, credits = 0): Eligibility {
  const text = rule.trim();
  // SIS renders a required course as "CODE: Course title (catalog ID)".
  // Accept only a complete list of those records; preserve prose/grade conditions for review.
  const labeled = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line =>
    /^([A-Z]{2,6}\s*\d{3}[A-Z]?)\s*:\s*(.+?)\s*\(\d{4,8}\)$/.exec(line));
  if (labeled.length && labeled.every(match => match && !/(?:\b(?:grade|minimum|permission|approval|standing|concurrent|prerequisite|requisite|or)\b|[<>=]|[A-Z]{2,6}\s*\d{3})/i.test(match[2]))) {
    return evaluateRule(labeled.map(match => normalizeCourseCode(match![1])).join(' AND '), codes, credits);
  }
  if (!text || /^(none|n\/a|no prerequisite|-|nil)$/i.test(text)) return { state: 'eligible', reason: 'No prerequisite' };
  const threshold = /^(?:completed\s*)?(?:credits?|credit hours?)\s*(?:>=|≥|:)\s*(\d+)$/i.exec(text);
  if (threshold) return credits >= Number(threshold[1]) ? { state: 'eligible', reason: 'Credit requirement met' } : { state: 'blocked', reason: `Requires ${threshold[1]} completed credits (${credits} confirmed)` };
  const course = /^[A-Z]{2,6}\s*\d{3}[A-Z]?$/i.test(text);
  if (course) { const code = normalizeCourseCode(text); return codes.has(code) ? { state: 'eligible', reason: 'Prerequisite met' } : { state: 'blocked', reason: `Missing ${code}` }; }
  // Parentheses are evaluated recursively; OR has lower precedence than AND.
  let depth = 0;
  const split = (operators: RegExp) => {
    const parts: string[] = []; let start = 0; depth = 0;
    for (let index = 0; index < text.length; index++) {
      if (text[index] === '(') depth++;
      if (text[index] === ')') depth--;
      if (depth < 0) return [];
      const match = depth === 0 ? operators.exec(text.slice(index)) : null;
      if (match) { parts.push(text.slice(start, index)); index += match[0].length - 1; start = index + 1; }
    }
    if (depth !== 0) return [];
    if (parts.length) parts.push(text.slice(start));
    return parts;
  };
  const alternatives = split(/^(?:\s+OR\s+|\s*\/\s*)/i);
  if (alternatives.length) {
    if (alternatives.some(value => !value.trim())) return { state: 'review', reason: `Incomplete prerequisite rule: ${text}` };
    const results = alternatives.map(value => evaluateRule(value, codes, credits));
    if (results.some(value => value.state === 'eligible')) return { state: 'eligible', reason: 'Alternative prerequisite met' };
    return { state: results.some(value => value.state === 'review') ? 'review' : 'blocked', reason: `Requires one of: ${text}` };
  }
  const all = split(/^(?:\s+AND\s+|\s*[,;&]\s*)/i);
  if (all.length) {
    if (all.some(value => !value.trim())) return { state: 'review', reason: `Incomplete prerequisite rule: ${text}` };
    const results = all.map(value => evaluateRule(value, codes, credits)).filter(value => value.state !== 'eligible');
    return results.length ? { state: results.some(value => value.state === 'blocked') ? 'blocked' : 'review', reason: results.map(value => value.reason).join('; ') } : { state: 'eligible', reason: 'Prerequisites met' };
  }
  if (text.startsWith('(') && text.endsWith(')')) return evaluateRule(text.slice(1, -1), codes, credits);
  return { state: 'review', reason: `Academic confirmation needed: ${text}` };
}

export function getCourseEligibility(course: Course, transcript: Transcript | null, plan?: StudyPlan, route: 'standard' | 'coop' = 'standard', schedule: EnrolledSection[] = [], requirement?: PlanRequirement): Eligibility {
  if (!transcript?.confirmed) return { state: 'review', reason: 'Upload your transcript to check eligibility' };
  const passed = passedCourseCodes(transcript);
  const code = normalizeCourseCode(course.courseCode);
  const requirementMatches = requirement ? [requirement] : plan ? getPlanPeriods(plan, route).flatMap(period => period.requirements).filter(item => normalizeCourseCode(item.code ?? '') === code || item.alternatives?.some(value => normalizeCourseCode(value) === code)) : [];
  if (requirementMatches.some(item => item.blockedCodes?.some(value => normalizeCourseCode(value) === code))) return { state: 'review', reason: 'Course identity needs university confirmation' };
  if (passed.has(code)) return { state: 'completed', reason: 'Successfully completed and passed' };
  if (course.sections.length === 0) return { state: 'blocked', reason: 'Not offered in the loaded semester data' };
  const req = requirementMatches.find(item => getRequirementCodes(item).some(value => normalizeCourseCode(value) === code));
  const publishedRule = course.prerequisites ?? course.sections.find(section => section.type.toLowerCase() === 'lecture')?.prerequisites ?? course.sections[0]?.prerequisites;
  if (!req && publishedRule === undefined) return { state: 'review', reason: 'No verified prerequisite rule in the selected plan or SIS data' };
  const prereq = evaluateRule(publishedRule ?? req?.prerequisites ?? '', passed, completedCredits(transcript));
  if (prereq.state !== 'eligible') return prereq;
  if (req && publishedRule !== undefined) {
    const planRule = evaluateRule(req.prerequisites, passed, completedCredits(transcript));
    if (planRule.state !== 'eligible') return { ...planRule, reason: `Study plan: ${planRule.reason}` };
  }
  const concurrent = new Set([...passed, ...schedule.map(section => normalizeCourseCode(section.courseCode))]);
  const coreq = evaluateRule(course.corequisites ?? req?.corequisites ?? '', concurrent, completedCredits(transcript));
  if (coreq.state !== 'eligible') return { ...coreq, reason: `Co-requisite: ${coreq.reason}` };
  if (req && course.corequisites !== undefined) {
    const planCoreq = evaluateRule(req.corequisites, concurrent, completedCredits(transcript));
    if (planCoreq.state !== 'eligible') return { ...planCoreq, reason: `Study plan co-requisite: ${planCoreq.reason}` };
  }
  return { state: 'eligible', reason: 'Eligible to plan this course' };
}

export function sectionAvailability(section: CourseSection): Eligibility {
  if (section.status.toLowerCase() !== 'open') return { state: 'blocked', reason: `Class ${section.status || 'status unknown'}` };
  if (section.availableSeats != null && section.availableSeats <= 0) return { state: 'blocked', reason: 'Class is full' };
  if ((section.meetings?.length ? section.meetings : [section]).some(meeting => !meeting.days.length || timeToMinutes(meeting.startTime) < 0 || timeToMinutes(meeting.endTime) <= timeToMinutes(meeting.startTime))) return { state: 'review', reason: 'Meeting time not published or invalid; conflict safety cannot be checked' };
  return { state: 'eligible', reason: section.availableSeats == null ? 'Open; seat count not published' : `${section.availableSeats} seats available` };
}

export function missingComponents(schedule: EnrolledSection[]): string[] {
  const issues: string[] = [];
  for (const code of new Set(schedule.map(section => section.courseCode))) {
    const sections = schedule.filter(section => section.courseCode === code);
    const required = new Set(sections.flatMap(section => [...(section.classComponents ?? '').matchAll(/([A-Za-z ]+) Required/g)].map(match => match[1].trim().toLowerCase())));
    for (const component of required) if (!sections.some(section => section.type.trim().toLowerCase() === component)) issues.push(`${code}: add a required ${component} section`);
  }
  return issues;
}
