import type { Course } from '../types/course';

export function validateOfferingCatalog(courses: Course[], subjects: { code: string; courses: number; sections: number }[], complete: boolean): string[] {
  const issues: string[] = [];
  if (!complete || !subjects.length) issues.push('Verified SIS snapshot is incomplete or unavailable.');
  if (new Set(subjects.map(item => item.code)).size !== subjects.length) issues.push('Duplicate subject manifest entries.');
  const codes = new Set<string>(); const crns = new Set<string>();
  for (const course of courses) {
    if (!/^[A-Z]{2,6} \d{3}[A-Z]?$/.test(course.courseCode) || codes.has(course.courseCode)) issues.push(`Invalid or duplicate course: ${course.courseCode}`);
    codes.add(course.courseCode);
    if (!course.courseName || !Number.isFinite(course.credits) || course.credits < 0) issues.push(`Invalid title or credits: ${course.courseCode}`);
    if (!subjects.some(item => item.code === course.department) || !course.courseCode.startsWith(`${course.department} `)) issues.push(`Course subject mismatch: ${course.courseCode}`);
    for (const section of course.sections) {
      if (!/^\d+$/.test(section.crn) || crns.has(section.crn)) issues.push(`Invalid or duplicate class: ${section.crn}`);
      crns.add(section.crn);
      if (!['open', 'closed', 'waitlist'].includes(section.status)) issues.push(`Unknown class status: ${section.crn}`);
    }
  }
  for (const subject of subjects) {
    const offered = courses.filter(course => course.department === subject.code);
    if (offered.length !== subject.courses || offered.reduce((sum, course) => sum + course.sections.length, 0) !== subject.sections) issues.push(`Snapshot count mismatch: ${subject.code}`);
  }
  return issues;
}
