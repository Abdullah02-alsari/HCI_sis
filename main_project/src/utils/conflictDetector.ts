import type { Course, CourseSection, EnrolledSection, ConflictResult } from '../types/course';

/**
 * Converts a time string formatted as "HH:MM" (or "H:MM") into minutes from midnight.
 * e.g., "08:00" -> 480, "09:25" -> 565, "14:35" -> 875.
 * Returns -1 if time string is invalid or 'TBA'.
 */
export function timeToMinutes(timeStr: string): number {
  if (!timeStr || timeStr.trim().toUpperCase() === 'TBA') {
    return -1;
  }
  const clean = timeStr.trim();
  if (!/^\d{1,2}:\d{2}$/.test(clean)) {
    return -1;
  }
  const [hours, minutes] = clean.split(':').map(Number);
  if (hours > 23 || minutes > 59) {
    return -1;
  }
  return hours * 60 + minutes;
}

/**
 * Formats minutes from midnight back into "HH:MM".
 */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Checks whether a candidate course section conflicts with any already registered sections.
 * 
 * Rules:
 * 1. Skip any section where time is "TBA" or days array is empty.
 * 2. For any two sections, check if they share at least one day:
 *    sharedDays = secA.days.filter(d => secB.days.includes(d))
 * 3. If days overlap, detect time collision using:
 *    hasOverlap = (startA < endB) && (endA > startB)
 * 4. Return { hasConflict, conflictingCourse, conflictingSection }
 */
export function checkSectionConflict(
  targetSection: CourseSection,
  registeredSections: EnrolledSection[]
): ConflictResult {
  // If target section is already in registered list, it's not a conflict with itself
  // but if we are checking duplicate CRN:
  const isAlreadyRegistered = registeredSections.some(sec => sec.crn === targetSection.crn);
  if (isAlreadyRegistered) {
    return {
      hasConflict: true,
      conflictingCourse: targetSection.section,
      conflictingSection: targetSection.section,
      conflictReason: 'Section is already added to schedule',
      conflictType: 'duplicate_section',
    };
  }

  // Skip any section where time is "TBA" or days array is empty
  if (
    !targetSection.days ||
    targetSection.days.length === 0 ||
    !targetSection.startTime ||
    targetSection.startTime === 'TBA' ||
    !targetSection.endTime ||
    targetSection.endTime === 'TBA'
  ) {
    return { hasConflict: false };
  }

  const startA = timeToMinutes(targetSection.startTime);
  const endA = timeToMinutes(targetSection.endTime);

  if (startA < 0 || endA < 0 || startA >= endA) {
    return { hasConflict: false };
  }

  for (const registered of registeredSections) {
    // Skip registered section if it has no days or is TBA
    if (
      !registered.days ||
      registered.days.length === 0 ||
      !registered.startTime ||
      registered.startTime === 'TBA' ||
      !registered.endTime ||
      registered.endTime === 'TBA'
    ) {
      continue;
    }

    // Check if sections share at least one day
    const sharedDays = targetSection.days.filter(day => registered.days.includes(day));
    if (sharedDays.length === 0) {
      continue;
    }

    const startB = timeToMinutes(registered.startTime);
    const endB = timeToMinutes(registered.endTime);

    if (startB < 0 || endB < 0 || startB >= endB) {
      continue;
    }

    // Temporal interval overlap condition: (startA < endB) && (endA > startB)
    const hasOverlap = startA < endB && endA > startB;

    if (hasOverlap) {
      return {
        hasConflict: true,
        conflictingCourse: registered.courseCode,
        conflictingSection: registered.section,
        conflictReason: `Conflicts with ${registered.courseCode} - ${registered.section} (${sharedDays.join(', ')} ${registered.startTime}-${registered.endTime})`,
        conflictType: 'time',
      };
    }
  }

  return { hasConflict: false };
}

/**
 * Calculates total academic credit hours enrolled.
 * Unique courses only count their credit once even if both lecture and lab are registered.
 */
export function calculateTotalCredits(registeredSections: EnrolledSection[]): number {
  const courseCredits = new Map<string, number>();
  for (const sec of registeredSections) {
    if (!courseCredits.has(sec.courseCode)) {
      courseCredits.set(sec.courseCode, sec.credits || 0);
    }
  }
  let total = 0;
  for (const cred of courseCredits.values()) {
    total += cred;
  }
  return total;
}

/** Section component used for coupling: a lecture plus its lab or tutorial. */
export type SectionComponent = 'lecture' | 'lab' | 'tutorial' | 'other';

export function sectionComponent(section: CourseSection): SectionComponent {
  const type = section.type.trim().toLowerCase();
  const label = section.section.trim().toUpperCase();
  if (type.startsWith('lec') || /-LEC$/.test(label)) return 'lecture';
  if (type.startsWith('tut') || /^T\d/.test(label)) return 'tutorial';
  if (type.startsWith('lab') || /^LB\d/.test(label)) return 'lab';
  return 'other';
}

function sectionNumber(section: CourseSection): string | undefined {
  return /^[A-Z]+(\d{2,3})/i.exec(section.section.trim())?.[1];
}

/** Lab/tutorial components a course needs besides its lecture (e.g. ['lab']). */
export function requiredCompanionComponents(course: Course): SectionComponent[] {
  const components = new Set(course.sections.map(sectionComponent));
  if (!components.has('lecture')) return [];
  return (['lab', 'tutorial'] as const).filter(component => components.has(component));
}

/**
 * Returns the section that must be taken together with `section`, for any department.
 *
 * A lecture and its lab/tutorial are coupled by number (L01 <-> T01, L02 <-> LB02) only when the
 * course numbers them one-to-one, i.e. every lecture has exactly one companion with the same number
 * and vice versa (MATH 102 L01/T01, AI 305 L01/LB01, ME 201 L01/T01).
 * When the numbering is not one-to-one (CS 112: 2 lectures, 4 labs) there is no automatic pair:
 * the student chooses the companion section, and getMissingCompanionComponents reports it until they do.
 */
export function getPairedSection(
  section: CourseSection,
  course: Course
): CourseSection | undefined {
  const component = sectionComponent(section);
  const number = sectionNumber(section);
  if (component === 'other' || !number) return undefined;

  const lectures = course.sections.filter(s => sectionComponent(s) === 'lecture');
  const companionTypes: SectionComponent[] = component === 'lecture' ? requiredCompanionComponents(course) : [component];
  if (companionTypes.length !== 1) return undefined;
  const companions = course.sections.filter(s => sectionComponent(s) === companionTypes[0]);

  const numbers = (list: CourseSection[]) => list.map(sectionNumber).sort().join(',');
  const oneToOne = lectures.length > 0 && lectures.length === companions.length &&
    new Set(lectures.map(sectionNumber)).size === lectures.length &&
    numbers(lectures) === numbers(companions);
  if (!oneToOne) return undefined;

  const counterparts = component === 'lecture' ? companions : lectures;
  return counterparts.find(s => s.crn !== section.crn && sectionNumber(s) === number);
}

/**
 * Lab/tutorial components still missing for a course the student has started registering.
 * Returns [] when nothing from the course is enrolled or every required component is present.
 */
export function getMissingCompanionComponents(course: Course, registeredSections: EnrolledSection[]): SectionComponent[] {
  const enrolled = registeredSections.filter(s => s.courseCode === course.courseCode);
  if (enrolled.length === 0) return [];
  const have = new Set(enrolled.map(sectionComponent));
  const needed: SectionComponent[] = requiredCompanionComponents(course).length ? ['lecture', ...requiredCompanionComponents(course)] : [];
  return needed.filter(component => !have.has(component));
}

/**
 * Checks conflict for a candidate section as well as its coupled co-requisite section (if applicable).
 * If the paired section conflicts with existing schedule items, prevents registration and returns:
 * "Cannot add L01: Paired tutorial T01 conflicts with [Course Code - Section]"
 */
export function checkCoupledSectionConflict(
  targetSection: CourseSection,
  course: Course,
  registeredSections: EnrolledSection[]
): ConflictResult & { pairedSection?: CourseSection } {
  // 1. Check primary section conflict
  const directConflict = checkSectionConflict(targetSection, registeredSections);
  const paired = getPairedSection(targetSection, course);

  const unavailable = [targetSection, paired].find(section => section && section.status.toLowerCase() !== 'open');
  if (unavailable) return {
    hasConflict: true, conflictType: 'unavailable_section', pairedSection: paired,
    conflictReason: `Cannot add ${targetSection.section}: ${unavailable.section} is ${unavailable.status}`,
  };

  const duplicateType = registeredSections.find(section =>
    section.courseCode === course.courseCode && [targetSection, paired].some(candidate =>
      candidate && section.crn !== candidate.crn && section.type.trim().toLowerCase() === candidate.type.trim().toLowerCase()));
  if (duplicateType) return {
    hasConflict: true, conflictType: 'duplicate_section', pairedSection: paired,
    conflictingCourse: course.courseCode, conflictingSection: duplicateType.section,
    conflictReason: `Cannot add ${targetSection.section}: ${course.courseCode} already has a ${duplicateType.type.toLowerCase()} section (${duplicateType.section})`,
  };

  if (directConflict.hasConflict) {
    return {
      ...directConflict,
      pairedSection: paired,
    };
  }

  // 2. Check paired section conflict if present
  if (paired) {
    const pairedConflict = checkSectionConflict(paired, registeredSections);
    if (pairedConflict.hasConflict) {
      const targetShort = targetSection.section.replace(/-(LEC|TUT|LAB)/i, '');
      const pairedShort = paired.section.replace(/-(LEC|TUT|LAB)/i, '');
      const pairedType = sectionComponent(paired) === 'other' ? paired.type.toLowerCase() : sectionComponent(paired);
      const confDesc = pairedConflict.conflictingCourse
        ? `${pairedConflict.conflictingCourse}${pairedConflict.conflictingSection ? ` - ${pairedConflict.conflictingSection}` : ''}`
        : 'existing schedule';

      return {
        hasConflict: true,
        conflictingCourse: pairedConflict.conflictingCourse,
        conflictingSection: pairedConflict.conflictingSection,
        conflictReason: `Cannot add ${targetShort}: Paired ${pairedType} ${pairedShort} conflicts with ${confDesc}`,
        conflictType: pairedConflict.conflictType,
        pairedSection: paired,
      };
    }

    // 3. Ensure target and paired sections don't conflict with each other
    const tempEnrolled: EnrolledSection = {
      ...targetSection,
      courseCode: course.courseCode,
      courseName: course.courseName,
      credits: course.credits,
      department: course.department,
    };
    const mutualConflict = checkSectionConflict(paired, [tempEnrolled]);
    if (mutualConflict.hasConflict) {
      return {
        hasConflict: true,
        conflictReason: `Schedule collision between ${targetSection.section} and paired ${paired.section}`,
        conflictType: 'time',
        pairedSection: paired,
      };
    }
  }

  return {
    hasConflict: false,
    pairedSection: paired,
  };
}

