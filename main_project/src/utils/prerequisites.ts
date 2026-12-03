import { studyPlans } from '../data/studyPlansData';
import { normalizeCourseCode } from './studyPlan';
import type { StudentTranscript } from '../types/transcript';
import { transcriptService } from '../services/transcriptService';
import { evaluatePrerequisiteGroups, formatPrerequisiteGroup, parsePrerequisiteGroups, prerequisiteCodes } from './prerequisiteExpression';

// Global cache of courseCode -> prerequisites string
const prereqCache = new Map<string, string>();

function ensurePrereqCache() {
  if (prereqCache.size > 0) return;
  for (const plan of studyPlans) {
    for (const period of plan.periods) {
      for (const req of period.requirements) {
        if (req.code && req.prerequisites) {
          const norm = normalizeCourseCode(req.code);
          if (!prereqCache.has(norm)) {
            prereqCache.set(norm, req.prerequisites.trim());
          }
        }
      }
    }
  }
}

/**
 * Checks whether a course code represents a preparatory course (e.g. MATH 001, ENGL 002, PCS 001)
 */
export function isPrepCourse(courseCode: string): boolean {
  const norm = normalizeCourseCode(courseCode);
  const match = norm.match(/\b([A-Z]{2,4})\s*(\d{3})\b/i);
  if (!match) return false;
  const num = match[2];
  return num.startsWith('00') || norm.startsWith('PCS') || norm.startsWith('PCOM');
}

/**
 * Returns the prerequisite description string for a given course code.
 */
export function getCoursePrerequisites(courseCode: string): string {
  ensurePrereqCache();
  return prereqCache.get(normalizeCourseCode(courseCode)) || '';
}

/**
 * Lists every course code named in a prerequisite string.
 * e.g. "AI 381, SE 262" -> ["AI 381", "SE 262"]
 * e.g. "ENGG 203 or CE 201" -> ["ENGG 203", "CE 201"] (either one is enough; see checkCoursePrerequisites)
 */
export function extractPrerequisiteCodes(prereqStr: string): string[] {
  return prerequisiteCodes(prereqStr).map(normalizeCourseCode);
}

export interface PrerequisiteCheckResult {
  isMet: boolean;
  /** One entry per unmet requirement; alternatives read "ENGG 203 or CE 201". */
  missingCodes: string[];
  prereqString: string;
}

/**
 * Checks whether a student has completed all prerequisites for a given course.
 */
export function checkCoursePrerequisites(
  courseCode: string,
  transcript: StudentTranscript | null
): PrerequisiteCheckResult {
  const prereqStr = getCoursePrerequisites(courseCode);
  if (!prereqStr) {
    return { isMet: true, missingCodes: [], prereqString: '' };
  }

  const groups = parsePrerequisiteGroups(prereqStr);
  if (groups.length === 0) {
    return { isMet: true, missingCodes: [], prereqString: prereqStr };
  }

  const completedMap = transcriptService.getCompletedCoursesMap(transcript);
  const isSatisfied = (code: string) => {
    const norm = normalizeCourseCode(code);
    if (completedMap.has(norm)) return true;
    // A preparatory prerequisite counts as met once the student has degree-level credits (>= 12 earned),
    // e.g. a student admitted directly without prep codes on the transcript.
    return isPrepCourse(norm) && !!transcript && transcript.totalCreditsEarned >= 12;
  };

  // Each group is required; within a group ("A or B") one passed course is enough.
  const { isMet, missingGroups } = evaluatePrerequisiteGroups(groups, isSatisfied);
  return {
    isMet,
    missingCodes: missingGroups.map(group => formatPrerequisiteGroup(group)),
    prereqString: prereqStr,
  };
}

/**
 * Checks if a course is already completed/passed in the student transcript.
 */
export function isCourseCompleted(courseCode: string, transcript: StudentTranscript | null): boolean {
  if (!transcript) return false;
  const completedMap = transcriptService.getCompletedCoursesMap(transcript);
  return completedMap.has(normalizeCourseCode(courseCode));
}
