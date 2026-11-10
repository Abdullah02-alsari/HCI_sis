import { studyPlans } from '../data/studyPlansData';
import { normalizeCourseCode } from './studyPlan';
import type { StudentTranscript } from '../types/transcript';
import { transcriptService } from '../services/transcriptService';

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
 * Parses prerequisite strings into individual course codes.
 * e.g. "MATH 102" -> ["MATH 102"]
 * e.g. "AI 381, SE 262" -> ["AI 381", "SE 262"]
 */
export function extractPrerequisiteCodes(prereqStr: string): string[] {
  if (!prereqStr) return [];
  const parts = prereqStr.split(/\s*(?:and|or|,|\/|&)\s*/i);
  const codes: string[] = [];
  for (const part of parts) {
    const match = part.trim().match(/\b([A-Z]{2,4})\s*(\d{3})\b/i);
    if (match) {
      codes.push(normalizeCourseCode(`${match[1]} ${match[2]}`));
    }
  }
  return codes;
}

export interface PrerequisiteCheckResult {
  isMet: boolean;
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

  const requiredCodes = extractPrerequisiteCodes(prereqStr);
  if (requiredCodes.length === 0) {
    return { isMet: true, missingCodes: [], prereqString: prereqStr };
  }

  const completedMap = transcriptService.getCompletedCoursesMap(transcript);
  const missingCodes: string[] = [];

  for (const reqCode of requiredCodes) {
    const norm = normalizeCourseCode(reqCode);
    // If student has passed this course, it is met
    if (completedMap.has(norm)) {
      continue;
    }

    // If it's a preparatory course and the student already has degree-level credits (>= 12 credits earned),
    // treat prep prereq as satisfied (e.g. matriculated directly without prep codes stored)
    if (isPrepCourse(norm) && transcript && transcript.totalCreditsEarned >= 12) {
      continue;
    }

    missingCodes.push(reqCode);
  }

  return {
    isMet: missingCodes.length === 0,
    missingCodes,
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
