import type { StudyPlan } from '../types/studyPlan';
import { normalizeCourseCode } from './studyPlan';
import { evaluatePrerequisiteGroups, parsePrerequisiteGroups, prerequisiteCodes } from './prerequisiteExpression';

export type OfferingFrequency = 'BOTH_TERMS' | 'FALL_ONLY' | 'SPRING_ONLY';

export interface CriticalCourseInfo {
  code: string;
  title: string;
  credits: number;
  level: number;
  frequency: OfferingFrequency;
  frequencyLabelAr: string;
  frequencyLabelEn: string;
  unlocksCount: number;
  unlocksCourses: string[];
  isMustTake: boolean;
  criticalityScore: number;
  mustTakeReasonsAr: string[];
  mustTakeReasonsEn: string[];
}

export interface CurriculumAnalysisResult {
  criticalMustTakeCourses: CriticalCourseInfo[];
  singleTermCourses: CriticalCourseInfo[];
  bothTermsCourses: CriticalCourseInfo[];
  totalStatedCredits: number;
  completedCredits: number;
  estimatedCurrentLevel: number;
}

const GENERAL_ED_PREFIXES = new Set([
  'ISLM', 'GIAS', 'ARAB', 'ENGL', 'PCOM', 'SOC', 'GED', 'HAL', 'GE'
]);

// Real UPM foundational courses offered every semester (خريف وربيع)
const BOTH_TERMS_SPECIFIC_CODES = new Set([
  // Mathematics & Sciences
  'MATH 101', 'MATH 102', 'MATH 201', 'MATH 204', 'MATH 303',
  'STAT 232', 'PHYS 111', 'PHYS 112', 'CHEM 101',
  // Common Core Computing & Programming
  'CS 111', 'CS 112', 'CS 201', 'CS 211', 'CS 221', 'CS 232', 'CS 351',
  'SE 262', 'AI 381', 'AI 305', 'AI 372',
  // General English & Languages
  'ENGL 101', 'ENGL 102', 'ENGL 201', 'GIAS 101', 'GIAS 102'
]);

/**
 * Determines whether a course is offered in both semesters or in a single semester (annual offering).
 */
export function determineOfferingFrequency(courseCode: string, level?: number | null): OfferingFrequency {
  const norm = normalizeCourseCode(courseCode);
  const prefix = norm.split(' ')[0] || '';

  if (GENERAL_ED_PREFIXES.has(prefix) || BOTH_TERMS_SPECIFIC_CODES.has(norm)) {
    return 'BOTH_TERMS';
  }

  // Prep year courses (Levels 1 & 2) are generally offered every term for repeats
  if (level === 1 || level === 2) {
    return 'BOTH_TERMS';
  }

  // Odd levels (3, 5, 7) are primarily Fall semester courses
  if (level === 3 || level === 5 || level === 7) {
    return 'FALL_ONLY';
  }

  // Even levels (4, 6, 8) are primarily Spring semester courses
  if (level === 4 || level === 6 || level === 8) {
    return 'SPRING_ONLY';
  }

  return 'BOTH_TERMS';
}

/**
 * Parses prerequisite strings (e.g. "MATH 101 and CS 101" or "AI 301") into normalized course codes.
 */
function parsePrerequisites(prereqStr: string): string[] {
  // Dependency graph: every named course (including "or" alternatives) unlocks the dependent course.
  return prerequisiteCodes(prereqStr).map(normalizeCourseCode);
}

/**
 * Analyzes the curriculum for course offering frequency (single term vs both terms)
 * and identifies critical bottleneck courses that a student MUST register for right now.
 */
export function analyzeCurriculumOfferingAndBottlenecks(
  plan: StudyPlan,
  completedCodes: Set<string>,
  currentSemester: 'Fall' | 'Spring' = 'Fall'
): CurriculumAnalysisResult {
  // 1. Build course dictionary & direct dependency graph
  const courseMap = new Map<string, { code: string; title: string; credits: number; level: number; prereqs: string[]; prereqText: string }>();
  const directDependents = new Map<string, Set<string>>();

  for (const period of plan.periods) {
    const lvl = period.level ?? 1;
    for (const req of period.requirements) {
      if (req.code && req.kind === 'course') {
        const normCode = normalizeCourseCode(req.code);
        const prereqList = parsePrerequisites(req.prerequisites || '');
        courseMap.set(normCode, {
          code: req.code,
          title: req.title,
          credits: req.credits,
          level: lvl,
          prereqs: prereqList,
          prereqText: req.prerequisites || '',
        });

        for (const p of prereqList) {
          if (!directDependents.has(p)) {
            directDependents.set(p, new Set());
          }
          directDependents.get(p)!.add(normCode);
        }
      }
    }
  }

  // 2. Compute transitive closure: all downstream courses unlocked by each course
  const downstreamMap = new Map<string, Set<string>>();
  for (const code of courseMap.keys()) {
    const visited = new Set<string>();
    const queue = Array.from(directDependents.get(code) || []);
    for (const q of queue) visited.add(q);

    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      const nextSteps = directDependents.get(curr);
      if (nextSteps) {
        for (const nxt of nextSteps) {
          if (!visited.has(nxt)) {
            visited.add(nxt);
            queue.push(nxt);
          }
        }
      }
    }
    downstreamMap.set(code, visited);
  }

  // 3. Compute student progress & estimated current level
  let completedCredits = 0;
  for (const [code, info] of courseMap.entries()) {
    if (completedCodes.has(code)) {
      completedCredits += info.credits;
    }
  }
  const estimatedCurrentLevel = Math.min(8, Math.max(1, Math.floor(completedCredits / 16.5) + 1));

  // 4. Evaluate each course in the study plan
  const allAnalyzed: CriticalCourseInfo[] = [];

  for (const [normCode, info] of courseMap.entries()) {
    const freq = determineOfferingFrequency(normCode, info.level);
    const downstream = downstreamMap.get(normCode) || new Set();
    const unlocksCourses = Array.from(downstream);
    const unlocksCount = unlocksCourses.length;

    const freqLabelAr =
      freq === 'BOTH_TERMS'
        ? 'ترمين (خريف وربيع)'
        : freq === 'FALL_ONLY'
        ? 'ترم واحد فقط (الخريف)'
        : 'ترم واحد فقط (الربيع)';

    const freqLabelEn =
      freq === 'BOTH_TERMS'
        ? 'Both Semesters (Fall & Spring)'
        : freq === 'FALL_ONLY'
        ? 'Single Term (Fall Only)'
        : 'Single Term (Spring Only)';

    // Prerequisite eligibility check
    // Each prerequisite group is required; "A or B" is met by either course.
    const prereqsMet = evaluatePrerequisiteGroups(parsePrerequisiteGroups(info.prereqText), (p) => completedCodes.has(normalizeCourseCode(p))).isMet;
    const isCompleted = completedCodes.has(normCode);
    const isEligibleNow = !isCompleted && prereqsMet;

    const reasonsAr: string[] = [];
    const reasonsEn: string[] = [];
    let score = 0;

    if (isEligibleNow) {
      // Reason A: Prerequisite chain bottleneck
      if (unlocksCount >= 2) {
        reasonsAr.push(`حجر زاوية يفتح مسار (${unlocksCount}) مقررات قادمة في الخطة الدراسية`);
        reasonsEn.push(`Key bottleneck unlocking ${unlocksCount} future courses`);
        score += unlocksCount * 4;
      } else if (unlocksCount === 1) {
        reasonsAr.push(`متطلب إجباري لمقرر لاحق (${unlocksCourses[0]})`);
        reasonsEn.push(`Prerequisite for upcoming course (${unlocksCourses[0]})`);
        score += 3;
      }

      // Reason B: Single-term offering hazard
      if (freq === 'FALL_ONLY' && currentSemester === 'Fall') {
        reasonsAr.push('تقدّر الخطة طرح المقرر في الخريف فقط؛ تحقق من جدول الشعب قبل تأجيله');
        reasonsEn.push('Estimated Fall-only offering. Check the term catalog before postponing.');
        score += 8;
      } else if (freq === 'SPRING_ONLY' && currentSemester === 'Spring') {
        reasonsAr.push('تقدّر الخطة طرح المقرر في الربيع فقط؛ تحقق من جدول الشعب قبل تأجيله');
        reasonsEn.push('Estimated Spring-only offering. Check the term catalog before postponing.');
        score += 8;
      }

      // Reason C: Course belongs to an earlier level
      if (info.level < estimatedCurrentLevel) {
        reasonsAr.push(`مقرر متأخر من المستوى (${info.level}) يجب استدراكه فوراً لتفادي التعثر`);
        reasonsEn.push(`Delayed course from Level ${info.level} requiring immediate recovery`);
        score += 6;
      }

      // Reason D: Senior Project or Capstone chain
      if (info.title.toLowerCase().includes('senior project') || info.title.toLowerCase().includes('capstone') || normCode.includes('491')) {
        reasonsAr.push('مشروع تخرج / متطلب تخرج نهائي ذو أولوية عليا');
        reasonsEn.push('Senior Capstone project with highest registration priority');
        score += 10;
      }
    }

    const isMustTake = isEligibleNow && reasonsAr.length > 0;

    allAnalyzed.push({
      code: info.code,
      title: info.title,
      credits: info.credits,
      level: info.level,
      frequency: freq,
      frequencyLabelAr: `تقديري · ${freqLabelAr}`,
      frequencyLabelEn: `Estimated · ${freqLabelEn}`,
      unlocksCount,
      unlocksCourses,
      isMustTake,
      criticalityScore: score,
      mustTakeReasonsAr: reasonsAr,
      mustTakeReasonsEn: reasonsEn,
    });
  }

  // 5. Partition into Categories
  const criticalMustTakeCourses = allAnalyzed
    .filter((c) => c.isMustTake)
    .sort((a, b) => b.criticalityScore - a.criticalityScore);

  const singleTermCourses = allAnalyzed
    .filter((c) => c.frequency === 'FALL_ONLY' || c.frequency === 'SPRING_ONLY')
    .sort((a, b) => a.level - b.level);

  const bothTermsCourses = allAnalyzed
    .filter((c) => c.frequency === 'BOTH_TERMS')
    .sort((a, b) => a.level - b.level);

  return {
    criticalMustTakeCourses,
    singleTermCourses,
    bothTermsCourses,
    totalStatedCredits: plan.statedCredits || 132,
    completedCredits,
    estimatedCurrentLevel,
  };
}
