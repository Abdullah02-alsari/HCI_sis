import type { Course, EnrolledSection } from '../types/course';
import type { StudyPlan } from '../types/studyPlan';
import type { Transcript } from '../types/transcript';
import { calculateTotalCredits, checkCoupledSectionConflict, checkSectionConflict, getPairedSection } from '../utils/conflictDetector';
import { getCourseEligibility, missingComponents, sectionAvailability } from '../utils/eligibility';
import { creditLimitIssue, creditPolicy } from '../utils/creditPolicy';

export interface RegistrationContext { courses: Course[]; transcript: Transcript | null; plan?: StudyPlan; route: 'standard' | 'coop'; studentId?: string; majorCode?: string }

/** Resolve CRNs against the canonical catalog. UI/stored titles, credits and times are never trusted. */
export function validateSchedule(crns: string[], context: RegistrationContext, complete = true) {
  const issues: string[] = [];
  if (context.transcript?.studentIdConflict) issues.push('Transcript contains conflicting student IDs.');
  if (context.transcript?.majorConflict) issues.push('Transcript contains conflicting majors.');
  if (context.majorCode && context.transcript?.majorCode && context.majorCode !== context.transcript.majorCode) issues.push('The profile major does not match the transcript.');
  if (context.studentId && context.transcript?.studentId && context.studentId !== context.transcript.studentId) issues.push('The transcript belongs to a different student ID.');
  const sections: EnrolledSection[] = [];
  const index = new Map(context.courses.flatMap(course => course.sections.map(section => [section.crn, { course, section }] as const)));
  if (new Set(crns).size !== crns.length) issues.push('Duplicate class numbers in schedule.');
  for (const crn of new Set(crns)) {
    const item = index.get(crn);
    if (!item) { issues.push(`Class ${crn} does not exist in the verified semester catalog.`); continue; }
    sections.push({ ...item.section, courseCode: item.course.courseCode, courseName: item.course.courseName, department: item.course.department, credits: item.course.credits });
  }
  const credits = calculateTotalCredits(sections);
  const limitIssue = creditLimitIssue(credits, context.transcript);
  if (limitIssue) issues.push(limitIssue);
  for (const selected of sections) {
    const { course, section } = index.get(selected.crn)!;
    const eligibility = getCourseEligibility({ ...course, prerequisites: section.prerequisites ?? course.prerequisites, prerequisiteKind: section.prerequisiteKind ?? course.prerequisiteKind, enrollmentRequirements: section.enrollmentRequirements ?? course.enrollmentRequirements }, context.transcript, context.plan, context.route, sections, undefined, context.majorCode ?? context.plan?.majorCode);
    if (eligibility.state !== 'eligible') issues.push(`${course.courseCode}: ${eligibility.reason}`);
    const available = sectionAvailability(section);
    if (available.state !== 'eligible') issues.push(`${course.courseCode}: ${available.reason}`);
    const others = sections.filter(other => other.crn !== section.crn);
    const conflict = checkSectionConflict(section, others);
    if (conflict.hasConflict) issues.push(conflict.conflictReason ?? 'Time conflict.');
    if (others.some(other => other.courseCode === course.courseCode && other.type.toLowerCase() === section.type.toLowerCase())) issues.push(`${course.courseCode}: more than one ${section.type} section selected.`);
    const paired = getPairedSection(section, course);
    if (complete && paired && !sections.some(other => other.crn === paired.crn)) issues.push(`${course.courseCode}: required paired section ${paired.section} is missing.`);
  }
  if (complete) issues.push(...missingComponents(sections));
  return { sections, credits, issues: [...new Set(issues)], policy: creditPolicy(context.transcript) };
}

export function selectCanonicalSection(crns: string[], courseCode: string, crn: string, context: RegistrationContext) {
  const course = context.courses.find(item => item.courseCode === courseCode);
  const section = course?.sections.find(item => item.crn === crn);
  if (!course || !section) return { issues: ['This class is not in the verified semester catalog.'], sections: [] as EnrolledSection[] };
  const current = validateSchedule(crns, context, false).sections;
  if (crns.includes(crn)) return { issues: ['This section is already selected.'], sections: current };
  const conflict = checkCoupledSectionConflict(section, course, current);
  if (conflict.hasConflict) return { issues: [conflict.conflictReason ?? 'Section conflict.'], sections: current };
  const paired = getPairedSection(section, course);
  const added = [crn, ...(paired ? [paired.crn] : [])];
  return validateSchedule([...crns, ...added], context, false);
}
