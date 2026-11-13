import type { Course, CourseSection, DepartmentCode } from '../types/course';
import { validateOfferingCatalog } from '../utils/catalogIntegrity';
import { academicTermFromLabel } from '../utils/majorTerm';
import { studyPlans } from './studyPlansData';
import { mergeStudyPlanCourses, normalizeCourseCode } from '../utils/studyPlan';

interface RawSection {
  campus?: string;
  campusCode?: string;
  enrollmentRequirements?: string;
  prerequisites?: string;
  prerequisiteKind?: CourseSection['prerequisiteKind'];
  classComponents?: string;
  description?: string;
  dates?: string;
  crn: string | number;
  section: string;
  type: string;
  status: string;
  days?: string[];
  startTime?: string;
  endTime?: string;
  room?: string;
  instructor?: string;
  notes?: string;
  meetings?: CourseSection['meetings'];
  maxSeats?: number;
  availableSeats?: number;
}

interface RawCourse {
  department: string;
  courseCode: string;
  courseName: string;
  credits: number | string;
  sections: RawSection[];
  prerequisites?: string;
  corequisites?: string;
}

function normalizeSection(raw: RawSection): CourseSection {
  return {
    crn: String(raw.crn ?? ''),
    section: String(raw.section ?? '').trim(),
    type: String(raw.type ?? 'Lecture').trim(),
    status: (raw.status ? String(raw.status).toLowerCase().trim() : 'unknown'),
    days: Array.isArray(raw.days) ? raw.days.filter(Boolean) : [],
    startTime: raw.startTime && raw.startTime !== 'TBA' ? raw.startTime.trim() : 'TBA',
    endTime: raw.endTime && raw.endTime !== 'TBA' ? raw.endTime.trim() : 'TBA',
    room: raw.room ? String(raw.room).trim() : 'TBA',
    instructor: raw.instructor ? String(raw.instructor).trim() : 'TBA',
    notes: raw.notes ? String(raw.notes).trim() : undefined,
    maxSeats: raw.maxSeats ?? null,
    availableSeats: raw.availableSeats ?? null,
    meetings: raw.meetings,
    campus: raw.campus,
    campusCode: raw.campusCode,
    enrollmentRequirements: raw.enrollmentRequirements,
    prerequisites: raw.prerequisites,
    prerequisiteKind: raw.prerequisiteKind ?? (raw.enrollmentRequirements !== undefined ? 'unclassified-enrollment' : undefined),
    classComponents: raw.classComponents,
    description: raw.description,
    dates: raw.dates,
  };
}

function normalizeCourse(raw: RawCourse, fallbackDept: DepartmentCode): Course {
  return {
    department: (raw.department || fallbackDept) as DepartmentCode,
    courseCode: normalizeCourseCode(String(raw.courseCode ?? '')),
    courseName: String(raw.courseName ?? '').trim(),
    credits: typeof raw.credits === 'number' ? raw.credits : String(raw.credits ?? '').trim() ? Number(raw.credits) : NaN,
    sections: Array.isArray(raw.sections) ? raw.sections.map(normalizeSection) : [],
    prerequisites: raw.prerequisites,
    corequisites: raw.corequisites,
  };
}

// Only the count-verified snapshot can supply actual sections. Never silently fall back to legacy data.
const liveModules = import.meta.glob<RawCourse[]>('../../../data_Schedule/live/2621/*.json', { eager: true, import: 'default' });
const manifests = import.meta.glob<{ complete: boolean; termLabel: string; collectedAt: string; scope: string; subjects: {code: string; courses: number; sections: number}[] }>('../../../data_Schedule/live/2621/manifest.json', { eager: true, import: 'default' });
export const offeringSnapshot = Object.values(manifests)[0];
export const offeringTerm = academicTermFromLabel(offeringSnapshot?.termLabel ?? '');
const selectedModules = Object.fromEntries(Object.entries(liveModules).filter(([file]) => !file.endsWith('/manifest.json')));
const normalizedSnapshot = Object.entries(selectedModules).flatMap(([file, list]) => Array.isArray(list) ? list.map(raw => normalizeCourse(raw, file.split('/').pop()!.replace('.json', ''))) : []);
export const catalogIssues = validateOfferingCatalog(normalizedSnapshot, offeringSnapshot?.subjects ?? [], offeringSnapshot?.complete === true);

// Map of unique courses keyed by upper-cased courseCode
const courseMap = new Map<string, Course>();

// Prioritize uppercase canonical files (e.g. AI.json over ai_courses.json)
const moduleEntries = Object.entries(selectedModules).sort(([pathA], [pathB]) => {
  const isUpperA = !pathA.includes('_courses');
  const isUpperB = !pathB.includes('_courses');
  if (isUpperA && !isUpperB) return -1;
  if (!isUpperA && isUpperB) return 1;
  return pathA.localeCompare(pathB);
});

for (const [path, rawData] of moduleEntries) {
  const fileName = path.split('/').pop()?.replace('.json', '') || '';
  const fallbackDept = fileName.replace(/_courses$/i, '').toUpperCase() as DepartmentCode;

  const rawList: RawCourse[] = Array.isArray(rawData)
    ? rawData
    : (rawData && typeof rawData === 'object' && 'courses' in rawData && Array.isArray((rawData as { courses?: RawCourse[] }).courses))
    ? (rawData as { courses: RawCourse[] }).courses
    : [];

  for (const raw of catalogIssues.length ? [] : rawList) {
    const course = normalizeCourse(raw, fallbackDept);
    if (!course.courseCode || course.department === 'IS') continue;

    const key = course.courseCode.toUpperCase();
    if (!courseMap.has(key)) {
      courseMap.set(key, course);
    } else {
      // Merge unique sections into existing course
      const existing = courseMap.get(key)!;
      for (const sec of course.sections) {
        if (!existing.sections.some(s => s.crn === sec.crn)) {
          existing.sections.push(sec);
        }
      }
    }
  }
}

const allCourses: Course[] = mergeStudyPlanCourses(Array.from(courseMap.values()), studyPlans, offeringSnapshot?.complete === true)
  .map(course => ({ ...course, academicTerm: offeringTerm }));

/**
 * Returns all normalized courses from all departments.
 */
export function getAllCourses(): Course[] {
  return allCourses;
}

/**
 * Returns courses filtered by subject code (e.g. 'MATH', 'AI', 'SE', 'FC', 'CS', 'EE', 'ME')
 * or all courses if dept is 'All' (case-insensitive).
 */
export function getCoursesByDept(dept: string): Course[] {
  if (!dept || dept.toUpperCase() === 'ALL') {
    return allCourses;
  }
  return allCourses.filter(
    c => String(c.department).toUpperCase() === dept.toUpperCase()
  );
}

/**
 * Find a specific course by its courseCode (e.g. 'AI 305').
 */
export function getCourseByCode(courseCode: string): Course | undefined {
  const clean = normalizeCourseCode(courseCode);
  return allCourses.find(c => c.courseCode.toUpperCase() === clean);
}

/**
 * Get distinct list of department codes dynamically loaded from dataset.
 */
export function getAllDepartments(): string[] {
  const preferredOrder = ['MATH', 'AI', 'CS', 'SE', 'FC', 'EE', 'ME'];
  const deptsInCourses = new Set<string>();

  allCourses.forEach(c => {
    if (c.department) {
      deptsInCourses.add(String(c.department).toUpperCase());
    }
  });

  const ordered = preferredOrder.filter(d => deptsInCourses.has(d));
  const remaining = Array.from(deptsInCourses).filter(d => !preferredOrder.includes(d)).sort();

  return ['All', ...ordered, ...remaining];
}
