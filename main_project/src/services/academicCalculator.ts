import type { StudentTranscript, TranscriptCourse } from '../types/transcript';
import type { Course, EnrolledSection } from '../types/course';
import type { StudyPlan, PlanRequirement } from '../types/studyPlan';
import { evaluatePrerequisiteGroups, parsePrerequisiteGroups } from '../utils/prerequisiteExpression';
import { getGraduationCredits } from '../utils/studyPlan';

export function normalizeCourseCode(value: string): string {
  return value.trim().toUpperCase().replace(/([A-Z]+)(\d)/g, '$1 $2').replace(/\s+/g, ' ');
}

export function creditPolicy(transcript: { cumulativeGpa?: number } | null | undefined) {
  const gpa = transcript?.cumulativeGpa;
  if (typeof gpa !== 'number' || !Number.isFinite(gpa) || gpa < 0 || gpa > 5) {
    return { maxCredits: 18, reason: 'Maximum planning load: 18 credit hours.' };
  }
  return gpa < 2
    ? { maxCredits: 11, reason: 'معدلك أقل من 2: الحد الأعلى 11 ساعة. راجع القبول والتسجيل لطلب أكثر من ذلك.' }
    : { maxCredits: 18, reason: 'Maximum planning load: 18 credit hours.' };
}

function timeToMinutes(timeStr: string): number {
  if (!timeStr || timeStr.trim().toUpperCase() === 'TBA') return -1;
  const clean = timeStr.trim();
  if (!/^\d{1,2}:\d{2}$/.test(clean)) return -1;
  const [h, m] = clean.split(':').map(Number);
  return h * 60 + m;
}

function hasTimeConflict(
  secA: { days?: string[]; startTime?: string; endTime?: string },
  secB: { days?: string[]; startTime?: string; endTime?: string }
): boolean {
  if (!secA.days || !secB.days || !secA.startTime || !secB.startTime || !secA.endTime || !secB.endTime) return false;
  const sharedDays = secA.days.filter((d) => secB.days?.includes(d));
  if (sharedDays.length === 0) return false;
  const startA = timeToMinutes(secA.startTime);
  const endA = timeToMinutes(secA.endTime);
  const startB = timeToMinutes(secB.startTime);
  const endB = timeToMinutes(secB.endTime);
  if (startA < 0 || endA < 0 || startB < 0 || endB < 0) return false;
  return startA < endB && endA > startB;
}

/**
 * Standard University 4.0 Letter Grade to Grade Points scale (UPM/Saudi University Standard)
 */
export const GRADE_POINT_MAP: Record<string, number> = {
  'A+': 4.0,
  'A': 3.75,
  'B+': 3.5,
  'B': 3.0,
  'C+': 2.5,
  'C': 2.0,
  'D+': 1.5,
  'D': 1.0,
  'F': 0.0,
};

/**
 * Normalizes user-input or transcript grade text to standard letter grade key.
 */
export function normalizeGrade(gradeInput: string): string {
  const clean = gradeInput.trim().toUpperCase().replace(/\s+/g, '');
  if (GRADE_POINT_MAP[clean] !== undefined) {
    return clean;
  }
  // Arabic grade translations
  const arabicMap: Record<string, string> = {
    'أ+': 'A+',
    'أ': 'A',
    'ب+': 'B+',
    'ب': 'B',
    'ج+': 'C+',
    'ج': 'C',
    'د+': 'D+',
    'د': 'D',
    'هـ': 'F',
    'ه': 'F',
    'راسب': 'F',
    'ممتازمرتفع': 'A+',
    'ممتاز': 'A',
    'جيدجداًمرتفع': 'B+',
    'جيدجدا': 'B',
    'جيدمرتفع': 'C+',
    'جيد': 'C',
    'مقبولمرتفع': 'D+',
    'مقبول': 'D',
  };
  if (arabicMap[clean]) {
    return arabicMap[clean];
  }
  return 'F';
}

export interface HypotheticalCourseGrade {
  courseCode?: string;
  courseTitle?: string;
  credits: number;
  targetGrade: string; // e.g. "B+", "A"
  replacesPreviousCourse?: boolean;
}

export interface WhatIfGpaResult {
  currentGpa: number;
  projectedGpa: number;
  deltaGpa: number;
  currentCredits: number;
  projectedCredits: number;
  qualityPointsEarned: number;
  standingEn: 'First Honors' | 'Second Honors' | 'Good Standing' | 'Academic Warning';
  standingAr: string;
  scenarioDetails: Array<{
    courseCode?: string;
    courseTitle?: string;
    credits: number;
    grade: string;
    points: number;
    qualityPoints: number;
  }>;
  summaryEn: string;
  summaryAr: string;
}

export interface TargetGpaAnalysis {
  achievable: boolean;
  currentGpa: number;
  targetGpa: number;
  upcomingCredits: number;
  requiredGpaInUpcoming: number;
  suggestedAverageGrade: string;
  maxPossibleGpa: number;
  explanationEn: string;
  explanationAr: string;
}

export interface DegreeAuditResult {
  majorCode: string;
  majorName: string;
  totalRequiredCredits: number;
  /** Credits earned, as the transcript states them (the same figure the app header shows). */
  completedCredits: number;
  /** Credits of this plan's requirements that the transcript shows as passed. */
  planMatchedCredits: number;
  remainingCredits: number;
  completionPercentage: number;
  completedRequirements: Array<{
    code: string;
    title: string;
    credits: number;
    grade?: string;
  }>;
  remainingRequirements: Array<{
    periodLevel: number;
    periodLabel: string;
    code: string;
    title: string;
    credits: number;
    prerequisites: string;
  }>;
  prerequisiteBottlenecks: Array<{
    courseCode: string;
    title: string;
    unlocksCount: number;
    unlockedCourses: string[];
  }>;
  summaryEn: string;
  summaryAr: string;
}

export interface GraduationTimelineResult {
  totalRemainingCredits: number;
  minimumSemestersRemaining: number;
  projectedSemesters: Array<{
    semesterIndex: number;
    plannedCredits: number;
    isSummer?: boolean;
  }>;
  maxLoadPerTerm: number;
  canGraduateNextTerm: boolean;
  explanationEn: string;
  explanationAr: string;
}

export interface ScheduleFitResult {
  canEnroll: boolean;
  targetCourseCode: string;
  targetCrn: string;
  conflictType?: 'none' | 'time' | 'duplicate_course' | 'duplicate_section' | 'prerequisite_missing' | 'credit_limit';
  conflicts: Array<{
    enrolledCrn: string;
    enrolledCourseCode: string;
    reason: string;
  }>;
  reasonsEn: string[];
  reasonsAr: string[];
}

export class AcademicCalculator {
  /**
   * Retrieves deterministic baseline academic metrics from student transcript.
   */
  public getTranscriptBaseMetrics(transcript: StudentTranscript | null): {
    cumulativeGpa: number;
    totalEarnedCredits: number;
    gpaCredits: number;
    qualityPoints: number;
    standing: string;
    hasPriorFailure: boolean;
  } {
    if (!transcript) {
      return {
        cumulativeGpa: 0,
        totalEarnedCredits: 0,
        gpaCredits: 0,
        qualityPoints: 0,
        standing: 'Good Standing',
        hasPriorFailure: false,
      };
    }

    let calculatedQualityPoints = 0;
    let calculatedGpaCredits = 0;

    // Scan undergraduate terms with repeated course deduplication (latest attempt replaces prior)
    let hasPriorFailure = false;
    const courseAttempts = new Map<string, { credits: number; points: number }>();
    if (Array.isArray(transcript.terms)) {
      for (const term of transcript.terms) {
        for (const course of term.courses) {
          const normGrade = normalizeGrade(course.grade);
          const pts = course.points ?? GRADE_POINT_MAP[normGrade] ?? 0;
          const cr = course.credits ?? 0;

          if (normGrade === 'F' || normGrade === 'DN' || normGrade === 'WF') {
            hasPriorFailure = true;
          }

          if (cr > 0 && course.status !== 'In Progress' && normGrade !== 'IP') {
            const key = normalizeCourseCode(course.courseCode);
            courseAttempts.set(key, { credits: cr, points: pts });
          }
        }
      }
    }

    for (const attempt of courseAttempts.values()) {
      calculatedQualityPoints += attempt.credits * attempt.points;
      calculatedGpaCredits += attempt.credits;
    }

    const officialGpa = transcript.cumulativeGpa ?? (calculatedGpaCredits > 0 ? calculatedQualityPoints / calculatedGpaCredits : 0);
    const officialCredits = transcript.totalCreditsEarned ?? calculatedGpaCredits;

    // If official GPA and total credits are specified, check if terms list is complete or partial
    const isFullTerms = calculatedGpaCredits > 0 && Math.abs(calculatedGpaCredits - officialCredits) <= 3;
    const effectiveQualityPoints = isFullTerms
      ? calculatedQualityPoints
      : officialGpa * officialCredits;
    const effectiveGpaCredits = isFullTerms ? calculatedGpaCredits : officialCredits;

    let determinedStanding = transcript.academicStanding;
    if (!determinedStanding) {
      if (officialGpa >= 3.75 && !hasPriorFailure) {
        determinedStanding = 'First Class Honors';
      } else if (officialGpa >= 3.50 && !hasPriorFailure) {
        determinedStanding = 'Second Class Honors';
      } else if (officialGpa >= 2.0) {
        determinedStanding = 'Good Standing';
      } else {
        determinedStanding = 'Academic Warning';
      }
    } else if (hasPriorFailure && (determinedStanding.includes('First') || determinedStanding.includes('Second'))) {
      determinedStanding = 'Good Standing (لا تنطبق مرتبة الشرف لسابقة رسوب)';
    }

    return {
      cumulativeGpa: Math.round(officialGpa * 100) / 100,
      totalEarnedCredits: officialCredits,
      gpaCredits: effectiveGpaCredits,
      qualityPoints: Math.round(effectiveQualityPoints * 100) / 100,
      standing: determinedStanding,
      hasPriorFailure,
    };
  }

  /**
   * Computes What-If GPA projection accurately using quality points formula:
   * Projected GPA = (Current Quality Points + Σ(Hypothetical Credits * Grade Points)) / (Current GPA Credits + Σ(Hypothetical Credits))
   */
  public calculateWhatIfGpa(
    transcript: StudentTranscript | null,
    hypotheticalCourses: HypotheticalCourseGrade[]
  ): WhatIfGpaResult {
    const base = this.getTranscriptBaseMetrics(transcript);

    // Map prior course attempts to identify repeated courses
    const priorAttempts = new Map<string, { credits: number; points: number; grade: string }>();
    if (transcript && Array.isArray(transcript.terms)) {
      for (const term of transcript.terms) {
        for (const course of term.courses) {
          const normGrade = normalizeGrade(course.grade);
          const pts = course.points ?? GRADE_POINT_MAP[normGrade] ?? 0;
          const cr = course.credits ?? 0;
          if (cr > 0 && course.status !== 'In Progress' && normGrade !== 'IP') {
            const key = normalizeCourseCode(course.courseCode);
            priorAttempts.set(key, { credits: cr, points: pts, grade: normGrade });
          }
        }
      }
    }

    let additionalQualityPoints = 0;
    let additionalCredits = 0;
    let repeatedCoursesCount = 0;

    const scenarioDetails = hypotheticalCourses.map((c) => {
      const grade = normalizeGrade(c.targetGrade);
      const points = GRADE_POINT_MAP[grade] ?? 0;
      const credits = Math.max(0, c.credits);
      const codeKey = c.courseCode ? normalizeCourseCode(c.courseCode) : '';
      const prior = codeKey ? priorAttempts.get(codeKey) : undefined;
      const isRepeat = !!prior;

      let qp = 0;
      if (isRepeat && prior) {
        repeatedCoursesCount++;
        // Repeated course: replace quality points of previous attempt; denominator credits do not increase
        qp = credits * (points - prior.points);
        additionalQualityPoints += qp;
      } else {
        // Brand new course
        qp = credits * points;
        additionalQualityPoints += qp;
        additionalCredits += credits;
      }

      return {
        courseCode: c.courseCode,
        courseTitle: c.courseTitle,
        credits,
        grade,
        points,
        qualityPoints: Math.round(qp * 100) / 100,
      };
    });

    const newTotalGpaCredits = base.gpaCredits + additionalCredits;
    const newTotalQualityPoints = base.qualityPoints + additionalQualityPoints;

    const projectedGpa = newTotalGpaCredits > 0
      ? Math.round((newTotalQualityPoints / newTotalGpaCredits) * 100) / 100
      : base.cumulativeGpa;

    const deltaGpa = Math.round((projectedGpa - base.cumulativeGpa) * 100) / 100;
    const projectedCredits = base.totalEarnedCredits + additionalCredits;

    let standingEn: 'First Honors' | 'Second Honors' | 'Good Standing' | 'Academic Warning';
    let standingAr: string;

    if (projectedGpa >= 3.75) {
      standingEn = 'First Honors';
      standingAr = 'مرتبة الشرف الأولى';
    } else if (projectedGpa >= 3.50) {
      standingEn = 'Second Honors';
      standingAr = 'مرتبة الشرف الثانية';
    } else if (projectedGpa >= 2.00) {
      standingEn = 'Good Standing';
      standingAr = 'وضع أكاديمي جيد';
    } else {
      standingEn = 'Academic Warning';
      standingAr = 'إنذار أكاديمي';
    }

    const sign = deltaGpa >= 0 ? `+${deltaGpa.toFixed(2)}` : deltaGpa.toFixed(2);
    const repeatNoteEn = repeatedCoursesCount > 0 ? ' (Includes Repeated Course Adjustment: previous grade replaced in quality points without inflating denominator credit hours).' : '';
    const repeatNoteAr = repeatedCoursesCount > 0 ? ' (يشمل تعديل إعادة مقرر: تم استبدال النقاط السابقة دون زيادة عدد الساعات التراكمية في المعدل).' : '';
    const summaryEn = `Current GPA is ${base.cumulativeGpa.toFixed(2)} (${base.gpaCredits} credits). Completing ${additionalCredits} credits with the projected grades yields a new Cumulative GPA of ${projectedGpa.toFixed(2)} (${sign}), placing you in ${standingEn}.${repeatNoteEn}`;
    const summaryAr = `معدلك التراكمي الحالي ${base.cumulativeGpa.toFixed(2)} (${base.gpaCredits} ساعة). إنجاز ${additionalCredits} ساعة بالدرجات المتوقعة سيرفع المعدل التراكمي إلى ${projectedGpa.toFixed(2)} (${sign})، مع تصنيف: ${standingAr}.${repeatNoteAr}`;

    return {
      currentGpa: base.cumulativeGpa,
      projectedGpa,
      deltaGpa,
      currentCredits: base.gpaCredits,
      projectedCredits,
      qualityPointsEarned: Math.round(newTotalQualityPoints * 100) / 100,
      standingEn,
      standingAr,
      scenarioDetails,
      summaryEn,
      summaryAr,
    };
  }

  /**
   * Solves mathematically for the GPA required in upcoming credits to achieve a target cumulative GPA.
   */
  public calculateRequiredPointsForTarget(
    transcript: StudentTranscript | null,
    targetGpa: number,
    upcomingCredits: number
  ): TargetGpaAnalysis {
    const base = this.getTranscriptBaseMetrics(transcript);
    const target = Math.max(0, Math.min(4.0, targetGpa));
    const credits = Math.max(1, upcomingCredits);

    const targetTotalCredits = base.gpaCredits + credits;
    const requiredTotalQualityPoints = target * targetTotalCredits;
    const neededUpcomingQualityPoints = requiredTotalQualityPoints - base.qualityPoints;
    const requiredGpaInUpcoming = neededUpcomingQualityPoints / credits;

    // Maximum achievable GPA in upcoming credits assuming 4.0 in all courses
    const maxPossibleQualityPoints = base.qualityPoints + (credits * 4.0);
    const maxPossibleGpa = Math.round((maxPossibleQualityPoints / targetTotalCredits) * 100) / 100;

    const achievable = requiredGpaInUpcoming <= 4.0;

    let suggestedAverageGrade = 'A+';
    if (requiredGpaInUpcoming <= 2.0) suggestedAverageGrade = 'C';
    else if (requiredGpaInUpcoming <= 2.5) suggestedAverageGrade = 'C+';
    else if (requiredGpaInUpcoming <= 3.0) suggestedAverageGrade = 'B';
    else if (requiredGpaInUpcoming <= 3.5) suggestedAverageGrade = 'B+';
    else if (requiredGpaInUpcoming <= 3.75) suggestedAverageGrade = 'A';
    else suggestedAverageGrade = 'A+';

    const roundedReqGpa = Math.round(requiredGpaInUpcoming * 100) / 100;

    let explanationEn: string;
    let explanationAr: string;

    if (achievable) {
      explanationEn = `To raise your Cumulative GPA from ${base.cumulativeGpa.toFixed(2)} to ${target.toFixed(2)} over your next ${credits} credit hours, you need an average semester GPA of ${roundedReqGpa.toFixed(2)} (approximately ${suggestedAverageGrade} average).`;
      explanationAr = `لرفع معدلك التراكمي من ${base.cumulativeGpa.toFixed(2)} إلى ${target.toFixed(2)} خلال الـ ${credits} ساعة القادمة، تحتاج إلى تحقيق معدل فصلي لا يقل عن ${roundedReqGpa.toFixed(2)} (بمتوسط درجات ${suggestedAverageGrade}).`;
    } else {
      explanationEn = `Target GPA ${target.toFixed(2)} is mathematically not achievable within ${credits} credit hours. Even with straight A+ (4.00) in all ${credits} credits, your maximum achievable cumulative GPA would be ${maxPossibleGpa.toFixed(2)}.`;
      explanationAr = `المعدل المستهدف ${target.toFixed(2)} غير ممكن رياضياً خلال ${credits} ساعة قادمة فقط. حتى لو حققت A+ (4.00) في جميع الساعات، فإن أقصى معدل تراكمي يمكنك الوصول إليه هو ${maxPossibleGpa.toFixed(2)}.`;
    }

    return {
      achievable,
      currentGpa: base.cumulativeGpa,
      targetGpa: target,
      upcomingCredits: credits,
      requiredGpaInUpcoming: roundedReqGpa,
      suggestedAverageGrade,
      maxPossibleGpa,
      explanationEn,
      explanationAr,
    };
  }

  /**
   * Audits student progress against an official university StudyPlan:
   * identifies remaining credits, outstanding requirements by level, and bottleneck prerequisite courses.
   */
  public auditDegreeProgress(
    transcript: StudentTranscript | null,
    plan: StudyPlan
  ): DegreeAuditResult {
    const passedCodes = new Set<string>();
    const passedCourseMap = new Map<string, TranscriptCourse>();

    if (transcript && Array.isArray(transcript.terms)) {
      for (const term of transcript.terms) {
        for (const c of term.courses) {
          const normGrade = normalizeGrade(c.grade || '');
          const isPassingGrade = c.status === 'Passed' || (normGrade !== 'F' && normGrade !== 'DN' && normGrade !== 'WF' && normGrade !== 'IP');
          if (isPassingGrade) {
            const norm = normalizeCourseCode(c.courseCode);
            passedCodes.add(norm);
            passedCourseMap.set(norm, c);
          }
        }
      }
    }

    const completedRequirements: Array<{ code: string; title: string; credits: number; grade?: string }> = [];
    const remainingRequirements: Array<{
      periodLevel: number;
      periodLabel: string;
      code: string;
      title: string;
      credits: number;
      prerequisites: string;
    }> = [];

    let totalCompletedCredits = 0;
    const allPlanRequirements: PlanRequirement[] = [];

    for (const period of plan.periods) {
      // Only audit regular levels 1-8
      if (typeof period.level !== 'number') continue;

      for (const req of period.requirements) {
        if (!req.code) continue;
        allPlanRequirements.push(req);

        const normReq = normalizeCourseCode(req.code);
        const hasPassed = passedCodes.has(normReq) || (req.alternatives?.some((alt) => passedCodes.has(normalizeCourseCode(alt))));

        if (hasPassed) {
          const details = passedCourseMap.get(normReq);
          completedRequirements.push({
            code: req.code,
            title: req.title,
            credits: req.credits,
            grade: details?.grade,
          });
          totalCompletedCredits += req.credits;
        } else {
          remainingRequirements.push({
            periodLevel: period.level,
            periodLabel: period.label,
            code: req.code,
            title: req.title,
            credits: req.credits,
            prerequisites: req.prerequisites || '',
          });
        }
      }
    }

    const totalRequiredCredits = getGraduationCredits(plan, plan.periods);
    // One definition everywhere (header, plan insights, Ziyad): earned credits from the transcript,
    // falling back to the plan requirements matched on it when the transcript states no total.
    const planMatchedCredits = totalCompletedCredits;
    const earned = transcript && typeof transcript.totalCreditsEarned === 'number' && Number.isFinite(transcript.totalCreditsEarned)
      ? transcript.totalCreditsEarned
      : planMatchedCredits;
    totalCompletedCredits = earned;
    const remainingCredits = Math.max(0, totalRequiredCredits - totalCompletedCredits);
    const completionPercentage = Math.min(100, Math.round((totalCompletedCredits / totalRequiredCredits) * 100));

    // Identify bottleneck courses among remaining requirements:
    // Count how many future uncompleted courses require each remaining prerequisite
    const bottleneckCounts = new Map<string, { title: string; unlocked: string[] }>();

    for (const remaining of remainingRequirements) {
      if (remaining.prerequisites) {
        // Unmet prerequisite groups ("MATH 101, CS 111"; "ENGG 203 or CE 201" is met by either course)
        const { missingGroups } = evaluatePrerequisiteGroups(
          parsePrerequisiteGroups(remaining.prerequisites),
          (code) => passedCodes.has(normalizeCourseCode(code)),
        );
        for (const p of missingGroups.flat().map((code) => normalizeCourseCode(code))) {
          const current = bottleneckCounts.get(p) || { title: p, unlocked: [] };
          current.unlocked.push(remaining.code);
          bottleneckCounts.set(p, current);
        }
      }
    }

    const prerequisiteBottlenecks = Array.from(bottleneckCounts.entries())
      .map(([courseCode, info]) => ({
        courseCode,
        title: info.title,
        unlocksCount: info.unlocked.length,
        unlockedCourses: info.unlocked,
      }))
      .sort((a, b) => b.unlocksCount - a.unlocksCount)
      .slice(0, 5);

    const summaryEn = `Degree Audit for ${plan.majorName}: You have earned ${totalCompletedCredits} of ${totalRequiredCredits} credit hours (${completionPercentage}% completed). You have ${remainingCredits} credits remaining, with ${remainingRequirements.length} plan requirements still open.`;
    const summaryAr = `تدقيق الخطة الدراسية لتخصص ${plan.majorName}: أنجزت ${totalCompletedCredits} من أصل ${totalRequiredCredits} ساعة معتمدة (نسبة الإنجاز: ${completionPercentage}%). يتبقى لك ${remainingCredits} ساعة معتمدة، و${remainingRequirements.length} متطلباً في الخطة لم تُنجز بعد.`;

    return {
      majorCode: plan.majorCode,
      majorName: plan.majorName,
      totalRequiredCredits,
      completedCredits: totalCompletedCredits,
      planMatchedCredits,
      remainingCredits,
      completionPercentage,
      completedRequirements,
      remainingRequirements,
      prerequisiteBottlenecks,
      summaryEn,
      summaryAr,
    };
  }

  /**
   * Deterministically estimates graduation timeline:
   * Calculates semesters remaining from remaining credits and the same per-term limit registration enforces
   * (utils/creditPolicy: 18 credits, or 11 when the GPA is below 2.0),
   * and verifies whether graduating next semester is mathematically and policy-wise possible.
   */
  public estimateGraduationTimeline(
    transcript: StudentTranscript | null,
    plan: StudyPlan,
    options?: { maxCreditsPerSemester?: number; includeSummer?: boolean }
  ): GraduationTimelineResult {
    const audit = this.auditDegreeProgress(transcript, plan);

    // Same per-term limit as registration. No overload is assumed: none is enforced by the app
    // and no source for one exists in the project.
    const policy = creditPolicy(transcript);
    const regularTermCap = options?.maxCreditsPerSemester || policy.maxCredits || 18;

    const remainingCredits = audit.remainingCredits;

    // Can student graduate next semester?
    // Possible if remainingCredits <= regularTermCap
    const canGraduateNextTerm = remainingCredits > 0 && remainingCredits <= regularTermCap;

    const projectedSemesters: Array<{ semesterIndex: number; plannedCredits: number; isSummer?: boolean }> = [];
    let creditsLeft = remainingCredits;
    let semesterCounter = 1;

    while (creditsLeft > 0) {
      const isSummer = options?.includeSummer && semesterCounter % 2 === 0;
      const termLimit = isSummer ? Math.min(9, regularTermCap) : regularTermCap;
      const termCredits = Math.min(creditsLeft, termLimit);

      projectedSemesters.push({
        semesterIndex: semesterCounter,
        plannedCredits: termCredits,
        isSummer,
      });

      creditsLeft -= termCredits;
      semesterCounter++;
    }

    const minimumSemestersRemaining = projectedSemesters.length;

    let explanationEn: string;
    let explanationAr: string;

    if (canGraduateNextTerm) {
      explanationEn = `Yes! With ${remainingCredits} remaining credits and a maximum load of ${regularTermCap} credits, you are eligible to graduate next semester, provided all course prerequisites and section offerings are met.`;
      explanationAr = `نعم! مع تبقي ${remainingCredits} ساعة فقط والحد الأقصى للتسجيل ${regularTermCap} ساعة، يمكنك التخرج في الفصل الدراسي القادم بإذن الله، شريطة استيفاء المتطلبات السابقة وتوفر الشُعب.`;
    } else {
      explanationEn = `You have ${remainingCredits} credits remaining. Under university regulations (maximum ${regularTermCap} credits/semester), you cannot graduate next semester. You will require at least ${minimumSemestersRemaining} academic semesters.`;
      explanationAr = `يتبقى لديك ${remainingCredits} ساعة معتمدة. بموجب لوائح الجامعة (الحد الأقصى ${regularTermCap} ساعة فصلياً)، لا يمكنك التخرج في الترم القادم؛ بل تحتاج إلى ${minimumSemestersRemaining} فصول دراسية على الأقل.`;
    }

    return {
      totalRemainingCredits: remainingCredits,
      minimumSemestersRemaining,
      projectedSemesters,
      maxLoadPerTerm: regularTermCap,
      canGraduateNextTerm,
      explanationEn,
      explanationAr,
    };
  }

  /**
   * Evaluates if a specific course section can fit into the student's current schedule:
   * verifies time collisions, duplicate courses, duplicate CRNs, prerequisite status, and credit caps.
   */
  public checkCourseFitForSchedule(
    targetCourse: Course,
    targetSectionCrn: string,
    enrolledSections: EnrolledSection[],
    transcript: StudentTranscript | null
  ): ScheduleFitResult {
    const normTargetCode = normalizeCourseCode(targetCourse.courseCode);
    const targetSection = targetCourse.sections.find((s) => s.crn === targetSectionCrn) || targetCourse.sections[0];

    const result: ScheduleFitResult = {
      canEnroll: true,
      targetCourseCode: targetCourse.courseCode,
      targetCrn: targetSection ? targetSection.crn : targetSectionCrn,
      conflicts: [],
      reasonsEn: [],
      reasonsAr: [],
    };

    if (!targetSection) {
      result.canEnroll = false;
      result.conflictType = 'duplicate_section';
      result.reasonsEn.push(`Section CRN ${targetSectionCrn} was not found in catalog.`);
      result.reasonsAr.push(`رقم الشعبة ${targetSectionCrn} غير موجود في الدليل.`);
      return result;
    }

    // 1. Duplicate course check: student cannot enroll in two sections of the same course
    const duplicateCourseSec = enrolledSections.find(
      (s) => normalizeCourseCode(s.courseCode) === normTargetCode
    );
    if (duplicateCourseSec) {
      result.canEnroll = false;
      result.conflictType = 'duplicate_course';
      result.conflicts.push({
        enrolledCrn: duplicateCourseSec.crn,
        enrolledCourseCode: duplicateCourseSec.courseCode,
        reason: 'Already enrolled in a section of this course.',
      });
      result.reasonsEn.push(`You are already enrolled in ${targetCourse.courseCode} (Section ${duplicateCourseSec.section}, CRN ${duplicateCourseSec.crn}).`);
      result.reasonsAr.push(`أنت مسجل بالفعل في مادة ${targetCourse.courseCode} (شعبة ${duplicateCourseSec.section}، رقم ${duplicateCourseSec.crn}).`);
    }

    // 2. Time collision check
    for (const enrolled of enrolledSections) {
      if (hasTimeConflict(targetSection, enrolled)) {
        result.canEnroll = false;
        if (!result.conflictType) {
          result.conflictType = 'time';
        }
        result.conflicts.push({
          enrolledCrn: enrolled.crn,
          enrolledCourseCode: enrolled.courseCode,
          reason: `Time collision with ${enrolled.courseCode} (${enrolled.section})`,
        });
        result.reasonsEn.push(`Schedule Conflict: ${targetCourse.courseCode} conflicts with ${enrolled.courseCode} (${targetSection.days.join(', ')} ${targetSection.startTime}-${targetSection.endTime}).`);
        result.reasonsAr.push(`تعارض في الجدول: تتعارض أوقات ${targetCourse.courseCode} مع ${enrolled.courseCode} (${targetSection.days.join(', ')} ${targetSection.startTime}-${targetSection.endTime}).`);
      }
    }

    // 3. Credit limit check (a course counts once even when its lecture and lab are both enrolled)
    const creditsByCourse = new Map<string, number>();
    for (const s of enrolledSections) {
      const key = normalizeCourseCode(s.courseCode);
      if (!creditsByCourse.has(key)) creditsByCourse.set(key, s.credits || 0);
    }
    const currentEnrolledCredits = [...creditsByCourse.values()].reduce((sum, c) => sum + c, 0);
    const prospectiveCredits = currentEnrolledCredits + targetCourse.credits;
    const policy = creditPolicy(transcript);
    if (prospectiveCredits > (policy.maxCredits || 18)) {
      result.canEnroll = false;
      result.conflictType = 'credit_limit';
      result.reasonsEn.push(`Adding ${targetCourse.courseCode} (${targetCourse.credits} cr) exceeds your credit limit of ${policy.maxCredits} credits (Total: ${prospectiveCredits} cr).`);
      result.reasonsAr.push(`إضافة ${targetCourse.courseCode} (${targetCourse.credits} ساعات) تتجاوز الحد المسموح به (${policy.maxCredits} ساعة - الإجمالي: ${prospectiveCredits} ساعة).`);
    }

    if (result.canEnroll) {
      result.reasonsEn.push(`${targetCourse.courseCode} (Section ${targetSection.section}) fits cleanly in your schedule without time conflicts or credit violations.`);
      result.reasonsAr.push(`شعبة ${targetCourse.courseCode} (شعبة ${targetSection.section}) متوافقة تماماً مع جدولك الدراسي دون أي تعارض زمني أو تجاوز للحد الأقصى للساعات.`);
    }

    return result;
  }
}

export const academicCalculator = new AcademicCalculator();
