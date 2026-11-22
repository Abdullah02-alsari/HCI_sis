import { getAllCourses } from '../data/coursesData';
import { studyPlans } from '../data/studyPlansData';
import {
  UPM_PROCEDURE_GUIDES,
  UPM_CAMPUS_LOCATIONS,
  UPM_ALL_INSTRUCTORS,
  isDepartmentChairInquiry,
  searchDepartmentChair,
  type DepartmentChairResult,
} from '../data/upmOfficialData';
import type { Course, CourseSection } from '../types/course';
import type { StudyPlan, PlanRequirement } from '../types/studyPlan';
import type { StudentTranscript } from '../types/transcript';
import type { UpmProcedureGuide, UpmFacultyMember, UpmCampusLocation } from '../types/universityServices';

export interface KnowledgeCourseResult {
  courseCode: string;
  courseName: string;
  courseNameAr?: string;
  department: string;
  credits: number;
  prerequisites: string[];
  corequisites: string[];
  descriptionEn?: string;
  descriptionAr?: string;
  sections: CourseSection[];
  instructors: string[];
  levelsInPlans: { majorCode: string; level: number }[];
}

export interface RecommendationResult {
  recommendedCourses: {
    courseCode: string;
    title: string;
    credits: number;
    reasonEn: string;
    reasonAr: string;
    priority: 'high' | 'medium';
    sectionsAvailable: boolean;
  }[];
  analysisEn: string;
  analysisAr: string;
  currentLevelEstimated: number;
  totalPassedCredits: number;
}

export type { DepartmentChairResult };

export class AcademicRagKnowledge {
  private courseCatalog: Course[] = [];
  private plans: StudyPlan[] = [];
  private initialized = false;

  constructor() {
    this.ensureInitialized();
  }

  private ensureInitialized() {
    if (this.initialized) return;
    try {
      this.courseCatalog = getAllCourses();
      this.plans = studyPlans;
      this.initialized = true;
    } catch {
      // Lazy retry on first query
    }
  }

  /**
   * Search courses across all catalog entries, plans, and materials
   */
  public searchCourses(query: string, maxResults = 8): KnowledgeCourseResult[] {
    this.ensureInitialized();
    const cleanQ = query.trim().toLowerCase();
    if (!cleanQ) return [];

    // Extract potential course code e.g. "AI 418", "MATH 101"
    const codeMatch = cleanQ.match(/([a-zA-Z]{2,4})[- ]?([0-9]{3})/i);
    const targetCode = codeMatch ? `${codeMatch[1].toUpperCase()} ${codeMatch[2]}` : null;

    const results: KnowledgeCourseResult[] = [];
    const seenCodes = new Set<string>();

    // 1. Direct course code match
    if (targetCode) {
      const course = this.getCourseByCode(targetCode);
      if (course) {
        results.push(course);
        seenCodes.add(course.courseCode.toUpperCase());
      }
    }

    // 2. Search catalog by title, department, or keyword
    for (const c of this.courseCatalog) {
      if (seenCodes.has(c.courseCode.toUpperCase())) continue;

      const codeNormalized = c.courseCode.toLowerCase();
      const nameNormalized = c.courseName.toLowerCase();
      const deptNormalized = c.department.toLowerCase();

      // Department matching strictly requires explicit department boundary or keyword
      const isExplicitDeptQuery =
        deptNormalized === cleanQ ||
        new RegExp(`\\b(dept|department|قسم)\\s*${deptNormalized}\\b`, 'i').test(cleanQ);

      const isTitleMatch = cleanQ.length >= 3 && nameNormalized.includes(cleanQ);

      const isCodeMatch =
        codeNormalized === cleanQ ||
        (cleanQ.length >= 4 && codeNormalized.includes(cleanQ));

      if (
        isCodeMatch ||
        isTitleMatch ||
        isExplicitDeptQuery ||
        this.matchArabicCourseTitle(c.courseCode, cleanQ)
      ) {
        results.push(this.enrichCourse(c));
        seenCodes.add(c.courseCode.toUpperCase());
        if (results.length >= maxResults) break;
      }
    }

    // 3. Search study plans for requirements that might not have active sections this semester
    if (results.length < maxResults) {
      for (const plan of this.plans) {
        for (const period of plan.periods) {
          for (const req of period.requirements) {
            if (!req.code || seenCodes.has(req.code.toUpperCase())) continue;
            const reqCode = req.code.toLowerCase();
            const reqTitle = req.title.toLowerCase();

            const isPlanCodeMatch = reqCode === cleanQ || (cleanQ.length >= 4 && reqCode.includes(cleanQ));
            const isPlanTitleMatch = cleanQ.length >= 3 && reqTitle.includes(cleanQ);

            if (
              isPlanCodeMatch ||
              isPlanTitleMatch ||
              this.matchArabicCourseTitle(req.code, cleanQ)
            ) {
              const full = this.getCourseByCode(req.code);
              if (full) {
                results.push(full);
                seenCodes.add(full.courseCode.toUpperCase());
                if (results.length >= maxResults) break;
              }
            }
          }
          if (results.length >= maxResults) break;
        }
        if (results.length >= maxResults) break;
      }
    }

    return results;
  }

  /**
   * Get complete details for a single course code
   */
  public getCourseByCode(courseCode: string): KnowledgeCourseResult | null {
    this.ensureInitialized();
    const cleanCode = courseCode.trim().toUpperCase().replace(/[-_]/g, ' ');

    // Normalize spacing e.g. "AI418" -> "AI 418"
    const m = cleanCode.match(/^([A-Z]{2,4})\s*([0-9]{3})$/);
    const normalized = m ? `${m[1]} ${m[2]}` : cleanCode;

    // Check catalog
    const catalogMatch = this.courseCatalog.find(
      (c) => c.courseCode.toUpperCase() === normalized
    );

    if (catalogMatch) {
      return this.enrichCourse(catalogMatch);
    }

    // Check study plans
    for (const plan of this.plans) {
      for (const period of plan.periods) {
        for (const req of period.requirements) {
          if (req.code && req.code.toUpperCase() === normalized) {
            return this.buildCourseFromPlan(req, plan, period.level);
          }
        }
      }
    }

    return null;
  }

  /**
   * Helper that extracts raw prerequisites and corequisites directly from study plans without recursion
   */
  public getPlanPrerequisitesRaw(
    targetCode: string,
    majorCode?: string
  ): { prereqs: string[]; coreqs: string[] } {
    this.ensureInitialized();
    const clean = targetCode.trim().toUpperCase().replace(/[-_]/g, ' ');
    const m = clean.match(/^([A-Z]{2,4})\s*([0-9]{3})$/);
    const normalized = m ? `${m[1]} ${m[2]}` : clean;

    const prereqsSet = new Set<string>();
    const coreqsSet = new Set<string>();

    const candidatePlans = majorCode
      ? this.plans.filter((p) => p.majorCode.toUpperCase() === majorCode.toUpperCase())
      : this.plans;

    const plansToScan = candidatePlans.length > 0 ? candidatePlans : this.plans;

    for (const plan of plansToScan) {
      for (const period of plan.periods) {
        for (const req of period.requirements) {
          if (req.code && req.code.toUpperCase() === normalized) {
            if (req.prerequisites) {
              req.prerequisites
                .split(/[,&/]/)
                .map((p) => p.trim())
                .filter(Boolean)
                .forEach((p) => prereqsSet.add(p.toUpperCase()));
            }
            if (req.corequisites) {
              req.corequisites
                .split(/[,&/]/)
                .map((p) => p.trim())
                .filter(Boolean)
                .forEach((p) => coreqsSet.add(p.toUpperCase()));
            }
          }
        }
      }
    }

    return {
      prereqs: Array.from(prereqsSet),
      coreqs: Array.from(coreqsSet),
    };
  }

  /**
   * Returns official university StudyPlan for a specific major code (e.g. AI, SE, EE, CS)
   */
  public getStudyPlanByMajor(majorCode: string): StudyPlan | null {
    this.ensureInitialized();
    const clean = majorCode.trim().toUpperCase();
    return (
      this.plans.find((p) => p.majorCode.toUpperCase() === clean && p.id === 'ai-v2') ||
      this.plans.find((p) => p.majorCode.toUpperCase() === clean) ||
      this.plans[0] ||
      null
    );
  }

  /**
   * Returns all available degree study plans
   */
  public getAllStudyPlans(): StudyPlan[] {
    this.ensureInitialized();
    return this.plans;
  }

  /**
   * Find prerequisites and corequisites for a course, along with backward prerequisite chain
   */
  public getPrerequisites(
    courseCode: string,
    majorCode?: string
  ): {
    courseCode: string;
    courseTitle: string;
    courseTitleAr: string;
    prerequisites: string[];
    corequisites: string[];
    backwardChain: { code: string; title: string; prereqs: string[] }[];
    explanationEn: string;
    explanationAr: string;
  } {
    this.ensureInitialized();
    const cleanCode = courseCode.trim().toUpperCase().replace(/[-_]/g, ' ');
    const m = cleanCode.match(/^([A-Z]{2,4})\s*([0-9]{3})$/);
    const targetCode = m ? `${m[1]} ${m[2]}` : cleanCode;

    // Look up course title directly from catalog or plans without circular calls
    const catalogMatch = this.courseCatalog.find(
      (c) => c.courseCode.toUpperCase() === targetCode
    );
    const titleEn = catalogMatch ? catalogMatch.courseName : targetCode;
    const titleAr = this.getArabicCourseTitle(targetCode, titleEn);

    const { prereqs: prereqList, coreqs: coreqList } = this.getPlanPrerequisitesRaw(targetCode, majorCode);

    // Build backward prerequisite chain directly without circular recursion
    const backwardChain: { code: string; title: string; prereqs: string[] }[] = [];
    for (const p of prereqList) {
      const match = this.courseCatalog.find((c) => c.courseCode.toUpperCase() === p);
      const subPrereqs = this.getPlanPrerequisitesRaw(p, majorCode);
      backwardChain.push({
        code: p,
        title: match ? match.courseName : p,
        prereqs: subPrereqs.prereqs,
      });
    }

    // Explanations
    let explanationEn = '';
    let explanationAr = '';

    if (prereqList.length === 0) {
      explanationEn = `${targetCode} (${titleEn}) has no formal prerequisites listed in the study plan. It is open to all students whose level permits.`;
      explanationAr = `لا توجد متطلبات سابقة مسجلة لمقرر ${targetCode} (${titleAr}) في الخطة الدراسية، ويمكن تسجيله مباشرة للطلبة المؤهلين لمستواه.`;
    } else {
      const prereqsStringEn = prereqList.join(', ');
      explanationEn = `To register for ${targetCode} (${titleEn}), you must successfully complete: ${prereqsStringEn}.`;
      explanationAr = `لتسجيل مقرر ${targetCode} (${titleAr})، يشترط أن تكون قد اجتزت بنجاح المقررات التالية: ${prereqsStringEn}.`;

      if (coreqList.length > 0) {
        explanationEn += ` Additionally, it has a concurrent corequisite: ${coreqList.join(', ')}.`;
        explanationAr += ` كما يتطلب تسجيلاً متزامناً مع المقرر المقترن: ${coreqList.join(', ')}.`;
      }
    }

    return {
      courseCode: targetCode,
      courseTitle: titleEn,
      courseTitleAr: titleAr,
      prerequisites: prereqList,
      corequisites: coreqList,
      backwardChain,
      explanationEn,
      explanationAr,
    };
  }

  /**
   * Recommend courses proactively based on the student's actual transcript and study plan
   */
  public recommendCoursesForStudent(
    transcript: StudentTranscript | null,
    majorCode = 'AI',
    userInquiry?: string
  ): RecommendationResult {
    this.ensureInitialized();
    const passedCourses = new Set<string>();
    let totalEarned = 0;

    if (transcript) {
      totalEarned = transcript.totalCreditsEarned;
      if (transcript.terms) {
        for (const term of transcript.terms) {
          for (const c of term.courses) {
            if (c.status === 'Passed' || (c.grade && !['F', 'DN', 'W', 'WF'].includes(c.grade.toUpperCase()))) {
              passedCourses.add(c.courseCode.toUpperCase());
            }
          }
        }
      }
    }

    // Default estimate if transcript is empty
    if (passedCourses.size === 0) {
      // Default freshman completed foundation
      ['MATH 101', 'GIAS 101', 'CS 111', 'ENGL 101', 'PHYS 111'].forEach((c) => passedCourses.add(c));
      totalEarned = 17;
    }

    // Find major study plan
    const majorPlan =
      this.plans.find((p) => p.majorCode.toUpperCase() === majorCode.toUpperCase() && p.id.includes('normal')) ||
      this.plans.find((p) => p.majorCode.toUpperCase() === majorCode.toUpperCase()) ||
      this.plans[0];

    // Estimate current academic level based on passed credits
    const estimatedLevel = Math.min(8, Math.max(1, Math.floor(totalEarned / 16.5) + 1));

    const recommendations: RecommendationResult['recommendedCourses'] = [];
    const lowerInquiry = (userInquiry || '').toLowerCase();
    const wantsAiSpecific = /ai|artificial intelligence|ذكاء|آلة|تعلم|vision|رؤية/i.test(lowerInquiry);
    const wantsSoftware = /software|برمجيات|swe|se|web|تطوير/i.test(lowerInquiry);
    const wantsMath = /math|رياضيات|إحصاء|stat/i.test(lowerInquiry);

    // Inspect study plan periods around current level (estimatedLevel to estimatedLevel + 1)
    if (majorPlan) {
      for (const period of majorPlan.periods) {
        const periodLevel = period.level || 1;

        for (const req of period.requirements) {
          if (!req.code) continue;
          const codeUpper = req.code.toUpperCase();

          // Skip if already passed
          if (passedCourses.has(codeUpper)) continue;

          // Check if prerequisites are satisfied
          const prereqCheck = this.getPrerequisites(codeUpper, majorCode);
          const allPrereqsMet = prereqCheck.prerequisites.every((p) => passedCourses.has(p));

          if (allPrereqsMet) {
            const courseDetails = this.getCourseByCode(codeUpper);
            const hasOpenSection = courseDetails ? courseDetails.sections.some((s) => s.status === 'open') : true;

            // Prioritize level-appropriate and inquiry-matching courses
            let priority: 'high' | 'medium' = periodLevel <= estimatedLevel + 1 ? 'high' : 'medium';

            if (wantsAiSpecific && codeUpper.startsWith('AI')) priority = 'high';
            if (wantsSoftware && (codeUpper.startsWith('SE') || codeUpper.startsWith('CS'))) priority = 'high';
            if (wantsMath && codeUpper.startsWith('MATH')) priority = 'high';

            const reasonEn = this.buildRecommendationReasonEn(
              codeUpper,
              req.title,
              periodLevel,
              prereqCheck.prerequisites,
              estimatedLevel
            );

            const reasonAr = this.buildRecommendationReasonAr(
              codeUpper,
              courseDetails?.courseNameAr || req.title,
              periodLevel,
              prereqCheck.prerequisites,
              estimatedLevel
            );

            recommendations.push({
              courseCode: codeUpper,
              title: req.title,
              credits: req.credits,
              reasonEn,
              reasonAr,
              priority,
              sectionsAvailable: hasOpenSection,
            });
          }
        }
      }
    }

    // Sort: high priority first, then by level order
    recommendations.sort((a, _b) => (a.priority === 'high' ? -1 : 1));

    const analysisEn = `Based on your academic record (${totalEarned} passed credits, estimated Level ${estimatedLevel} in ${majorPlan?.majorName || majorCode}), you have satisfied the prerequisites for ${recommendations.length} upcoming degree courses.`;
    const analysisAr = `بناءً على سجلك الأكاديمي (${totalEarned} ساعة منجزة، المستوى الدراسي التقديري ${estimatedLevel} في ${majorPlan?.majorName || majorCode})، لقد استوفيت متطلبات ${recommendations.length} مقررات دراسية مؤهلة للتسجيل في خطتك.`;

    return {
      recommendedCourses: recommendations.slice(0, 5),
      analysisEn,
      analysisAr,
      currentLevelEstimated: estimatedLevel,
      totalPassedCredits: totalEarned,
    };
  }

  /**
   * Retrieve official university procedures matching an inquiry
   */
  public searchProcedures(query: string): UpmProcedureGuide[] {
    const q = query.toLowerCase();
    return UPM_PROCEDURE_GUIDES.filter((guide) => {
      return (
        guide.titleEn.toLowerCase().includes(q) ||
        guide.titleAr.includes(q) ||
        guide.descriptionEn.toLowerCase().includes(q) ||
        guide.descriptionAr.includes(q) ||
        guide.category.toLowerCase().includes(q) ||
        guide.stepsEn.some((s) => s.toLowerCase().includes(q)) ||
        guide.stepsAr.some((s) => s.includes(q))
      );
    });
  }

  /**
   * Check if query is asking for a department chair, department head, or academic lead
   */
  public isDepartmentChairInquiry(text: string): boolean {
    return isDepartmentChairInquiry(text);
  }

  /**
   * Search for official department chair grounded strictly in Prince Mugrin University sources of truth
   */
  public searchDepartmentChair(query: string, studentMajor?: string): DepartmentChairResult {
    return searchDepartmentChair(query, studentMajor);
  }

  /**
   * Search university faculty directory with high accuracy:
   * 1. Specific name matches (English, Arabic, surname, title) take absolute precedence over course codes.
   * 2. If no name is in the query, matches by course taught or department chair.
   * 3. Prioritizes verified faculty with confirmed office locations.
   * 4. Returns empty array if no match is found (NEVER invents or defaults to another professor).
   */
  public searchFaculty(query: string, courseCode?: string): UpmFacultyMember[] {
    const rawQ = query.trim();
    if (!rawQ && !courseCode) return [];

    // Normalize query: strip common question phrasing while retaining name tokens
    const cleanQ = rawQ
      .toLowerCase()
      .replace(/\b(where is|who is|who teaches|office of|dr|doctor|prof|professor|eng|mr|ms|office|room|building|location)\b/gi, ' ')
      .replace(/(أين|اين|مكتب|مقر|الدكتور|دكتور|الأستاذ|الاستاذ|المهندس|مهندس|أستاذة|استاذة|وين|مكان|مين|من|يدرس|ماسك)\s+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Check Department Chair or Dean inquiries (only returns explicitly documented leaders)
    if (this.isDepartmentChairInquiry(rawQ)) {
      if (/ai|artificial intelligence|ذكاء/i.test(rawQ)) {
        return UPM_ALL_INSTRUCTORS.filter((f) => f.id === 'fac-soufan');
      }
      if (/software|se|برمجيات/i.test(rawQ)) {
        return UPM_ALL_INSTRUCTORS.filter((f) => f.id === 'fac-barsim');
      }
      // For any other department, no chair is verified in repository data:
      // return empty array so that no false professor is hallucinated or inferred.
      return [];
    }

    const matchedByName: { faculty: UpmFacultyMember; score: number }[] = [];

    if (cleanQ.length >= 3) {
      for (const f of UPM_ALL_INSTRUCTORS) {
        let score = 0;
        const nameEn = f.nameEn.toLowerCase();
        const nameAr = f.nameAr.toLowerCase();

        // Exact full name match
        if (cleanQ === nameEn || cleanQ === nameAr) {
          score += 100;
        } else if (nameEn.includes(cleanQ) || cleanQ.includes(nameEn)) {
          score += 80;
        } else if (nameAr.includes(cleanQ) || cleanQ.includes(nameAr)) {
          score += 80;
        } else {
          // Token-by-token surname / family name matching
          const enTokens = nameEn.replace(/^(dr|eng|mr|ms|prof)\.?\s+/i, '').split(/\s+/).filter(t => t.length >= 3);
          for (const token of enTokens) {
            const re = new RegExp(`\\b${token}\\b`, 'i');
            if (re.test(cleanQ) || cleanQ.includes(token)) {
              score += token.length >= 5 ? 60 : 40;
            }
          }

          const arTokens = nameAr.replace(/^(د|م|أ|أستاذ|دكتور)\.?\s+/i, '').split(/\s+/).filter(t => t.length >= 3);
          for (const token of arTokens) {
            if (cleanQ.includes(token)) {
              score += token.length >= 4 ? 60 : 40;
            }
          }
        }

        if (score > 0) {
          if (f.isOfficeVerified) score += 10;
          matchedByName.push({ faculty: f, score });
        }
      }
    }

    if (matchedByName.length > 0) {
      matchedByName.sort((a, b) => b.score - a.score);
      return matchedByName.map((m) => m.faculty);
    }

    // 2. If NO person name was mentioned in query, match by course code
    const targetCode = courseCode ? courseCode.toUpperCase().replace(/\s+/g, ' ') : this.extractCourseCode(rawQ);
    if (targetCode) {
      const byCourse = UPM_ALL_INSTRUCTORS.filter((f) =>
        f.coursesTaught.some((c) => c.toUpperCase() === targetCode)
      );
      if (byCourse.length > 0) {
        // Return verified faculty first, then catalog instructors
        return byCourse.sort((a, b) => (b.isOfficeVerified ? 1 : 0) - (a.isOfficeVerified ? 1 : 0));
      }
    }

    return [];
  }

  /**
   * Search official UPM campus building facilities, deanships, and rooms
   */
  public searchCampusLocation(query: string): UpmCampusLocation | undefined {
    const q = query.toLowerCase().trim();
    if (!q) return undefined;

    // Registrar & Admissions
    if (/registrar|admissions?|تسجيل|قبول|مكتب التسجيل|عمادة القبول/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-admissions-registrar');
    }

    // Student Affairs & Absence Excuses
    if (/student affairs|absence|medical excuse|excuse|شؤون الطلاب|شؤون طلاب|عذر طبي|أعذار/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-student-affairs');
    }

    // College of Engineering & Computing Deanship
    if (/engineering dean|college of engineering|dean office|عمادة الهندسة|عميد الكلية|عميد الهندسة/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-engineering-computing-deanship');
    }

    // AI Department
    if (/ai department|قسم الذكاء|قسم ذكاء|رئيس الذكاء/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-ai-dept');
    }

    // SE Department
    if (/software engineering department|قسم البرمجيات|قسم هندسة البرمجيات/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-se-dept');
    }

    // CS Department
    if (/computer science department|قسم علوم الحاسب|قسم الحاسب/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-cs-dept');
    }

    // Female Campus
    if (/female campus|women|شطر الطالبات|مبنى الطالبات/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-female-campus');
    }

    // Library
    if (/library|commons|مكتبة|المكتبة المركزية/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-library');
    }

    // Medical Clinic
    if (/clinic|health center|hospital|medical|عيادة|العيادة|المركز الصحي|طبيب/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-medical-clinic');
    }

    // Computing & AI Labs
    if (/computing lab|ai lab|معامل الحاسب|معمل الذكاء|مختبر/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-computing-labs');
    }

    // Building B
    if (/building b|مبنى b|مبنى ب/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-engineering-computing-deanship');
    }

    // Building A
    if (/building a|مبنى a|مبنى أ|مبنى ا/i.test(q)) {
      return UPM_CAMPUS_LOCATIONS.find((l) => l.id === 'loc-admissions-registrar');
    }

    return undefined;
  }

  /**
   * Constructs comprehensive RAG context text for any student query
   */
  public buildRagContext(
    query: string,
    transcript: StudentTranscript | null,
    majorCode = 'AI',
    activeCourseCode?: string
  ): string {
    const lines: string[] = [];
    lines.push(`=== PRINCE MUGRIN UNIVERSITY (UPM) ACADEMIC KNOWLEDGE BASE ===`);
    lines.push(`Major Track: ${majorCode}`);

    // 1. Identified or Mentioned Course
    const targetCode = activeCourseCode || this.extractCourseCode(query);
    if (targetCode) {
      const course = this.getCourseByCode(targetCode);
      if (course) {
        lines.push(`\n[COURSE RECORD: ${course.courseCode}]`);
        lines.push(`Title: ${course.courseName} (${course.courseNameAr || 'UPM Accredited Course'})`);
        lines.push(`Credits: ${course.credits} credit hours | Department: ${course.department}`);
        lines.push(`Prerequisites: ${course.prerequisites.length > 0 ? course.prerequisites.join(', ') : 'None'}`);
        lines.push(`Corequisites: ${course.corequisites.length > 0 ? course.corequisites.join(', ') : 'None'}`);

        if (course.sections.length > 0) {
          lines.push(`Active Sections (${course.sections.length}):`);
          for (const s of course.sections.slice(0, 4)) {
            lines.push(
              `- CRN ${s.crn} | Sec ${s.section} (${s.type}): ${s.days.join('')} ${s.startTime}-${s.endTime} | Room: ${s.room} | Instructor: ${s.instructor} | Status: ${s.status}`
            );
          }
        }
      }
    }

    // 2. Matching Procedures (Overrides, Registration, GPA, Appeals)
    const procMatches = this.searchProcedures(query);
    if (procMatches.length > 0) {
      const topProc = procMatches[0];
      lines.push(`\n[OFFICIAL UNIVERSITY BYLAW & PROCEDURE: ${topProc.titleEn}]`);
      lines.push(`Policy En: ${topProc.officialPolicyEn}`);
      lines.push(`Policy Ar: ${topProc.officialPolicyAr}`);
      lines.push(`Next Recommended Steps: 1. ${topProc.stepsEn[0]} 2. ${topProc.stepsEn[1]}`);
      lines.push(`Deadline: ${topProc.deadlineNoteEn}`);
    }

    // 3. Matching Faculty
    const facultyMatches = this.searchFaculty(query);
    if (facultyMatches.length > 0) {
      const f = facultyMatches[0];
      lines.push(`\n[FACULTY DIRECTORY RECORD]`);
      lines.push(`Name: ${f.nameEn} (${f.nameAr}) - ${f.titleEn}`);
      lines.push(`Department: ${f.department} | Office: ${f.isOfficeVerified ? f.officeLocation : 'Unverified Office Location'}`);
      lines.push(`Office Hours: ${f.officeHoursEn} | Email: ${f.email}`);
      lines.push(`Courses: ${f.coursesTaught.join(', ')}`);
    }

    // 4. Matching Campus Location (Admissions, Deanships, Library, Labs)
    const locMatch = this.searchCampusLocation(query);
    if (locMatch) {
      lines.push(`\n[OFFICIAL CAMPUS LOCATION RECORD]`);
      lines.push(`Facility: ${locMatch.nameEn} (${locMatch.nameAr})`);
      lines.push(`Location: ${locMatch.building}, ${locMatch.floor}${locMatch.roomNumber ? ` (${locMatch.roomNumber})` : ''}`);
      lines.push(`Description: ${locMatch.descriptionEn}`);
    }

    // 5. Student Academic Standing
    if (transcript) {
      lines.push(`\n[STUDENT ACTIVE CONTEXT]`);
      lines.push(`Name: ${transcript.studentName} (ID: ${transcript.studentId})`);
      lines.push(`Major: ${transcript.major} (${transcript.department})`);
      lines.push(`Standing: ${transcript.academicStanding} | Cumulative GPA: ${transcript.cumulativeGpa.toFixed(2)} / 4.00`);
      lines.push(`Total Passed Credits: ${transcript.totalCreditsEarned} credits`);
    }

    return lines.join('\n');
  }

  // --- Internal Helpers ---

  private extractCourseCode(text: string): string | null {
    const m = text.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    return m ? `${m[1].toUpperCase()} ${m[2]}` : null;
  }

  private enrichCourse(c: Course): KnowledgeCourseResult {
    const rawReqs = this.getPlanPrerequisitesRaw(c.courseCode, c.department);
    const titleAr = this.getArabicCourseTitle(c.courseCode, c.courseName);
    const instructors = Array.from(
      new Set(c.sections.map((s) => s.instructor).filter((i) => i && i !== 'TBA'))
    );

    return {
      courseCode: c.courseCode,
      courseName: c.courseName,
      courseNameAr: titleAr,
      department: c.department,
      credits: c.credits,
      prerequisites: rawReqs.prereqs,
      corequisites: rawReqs.coreqs,
      sections: c.sections,
      instructors,
      levelsInPlans: this.findLevelsForCourse(c.courseCode),
    };
  }

  private buildCourseFromPlan(
    req: PlanRequirement,
    plan: StudyPlan,
    level: number | null
  ): KnowledgeCourseResult {
    const code = req.code || 'UNKNOWN';
    const prereqs = req.prerequisites
      ? req.prerequisites.split(/[,&/]/).map((p) => p.trim().toUpperCase()).filter(Boolean)
      : [];
    const coreqs = req.corequisites
      ? req.corequisites.split(/[,&/]/).map((p) => p.trim().toUpperCase()).filter(Boolean)
      : [];

    return {
      courseCode: code,
      courseName: req.title,
      courseNameAr: this.getArabicCourseTitle(code, req.title),
      department: plan.majorCode,
      credits: req.credits,
      prerequisites: prereqs,
      corequisites: coreqs,
      sections: [],
      instructors: [],
      levelsInPlans: [{ majorCode: plan.majorCode, level: level || 1 }],
    };
  }

  private findLevelsForCourse(courseCode: string): { majorCode: string; level: number }[] {
    const list: { majorCode: string; level: number }[] = [];
    const norm = courseCode.toUpperCase();
    for (const plan of this.plans) {
      for (const p of plan.periods) {
        for (const req of p.requirements) {
          if (req.code && req.code.toUpperCase() === norm) {
            list.push({ majorCode: plan.majorCode, level: p.level || 1 });
          }
        }
      }
    }
    return list;
  }

  private getArabicCourseTitle(code: string, defaultName: string): string {
    const map: Record<string, string> = {
      'AI 101': 'مقدمة في الذكاء الاصطناعي',
      'AI 201': 'تمثيل المعرفة والتفكير المنطقي',
      'AI 202': 'طرق البحث والاستمثال في الذكاء الاصطناعي',
      'AI 305': 'تعلم الآلة والتحليل التنبؤي',
      'AI 361': 'معالجة الصور ورؤية الحاسب',
      'AI 418': 'تفاعل الإنسان مع الحاسب',
      'AI 411': 'معالجة اللغات الطبيعية',
      'SE 100': 'مبادئ هندسة البرمجيات',
      'SE 262': 'أساسيات هندسة البرمجيات',
      'SE 311': 'هندسة متطلبات البرمجيات',
      'SE 322': 'تصميم وبنيان البرمجيات',
      'CS 111': 'مقدمة في الحوسبة والبرمجة',
      'CS 112': 'البرمجة كائنية التوجه (OOP)',
      'CS 214': 'تراكيب البيانات والخوارزميات',
      'CS 221': 'نظم التشغيل',
      'CS 351': 'نظم إدارة قواعد البيانات',
      'FC 101': 'أساسيات الأمن السيبراني والأدلة الجنائية',
      'FC 301': 'التحقيق الجنائي الرقمي',
      'FC 401': 'أمن الشبكات والدفاع السيبراني',
      'MATH 101': 'حساب التفاضل والتكامل 1',
      'MATH 102': 'حساب التفاضل والتكامل 2',
      'MATH 201': 'المعادلات التفاضلية',
      'MATH 303': 'الطرق العددية وتحليل المصفوفات',
      'STAT 201': 'الاحتمالات والإحصاء الهندسي',
      'PHYS 101': 'الفيزياء العامة 1',
      'PHYS 111': 'مقدمة في الفيزياء',
      'ENGL 101': 'مهارات الكتابة الجامعية الأولى',
      'ENGL 102': 'إعداد التقارير الفنية والأكاديمية',
      'GIAS 101': 'الثقافة الإسلامية',
      'GIAS 102': 'مهارات اللغة العربية',
    };
    return map[code.toUpperCase()] || defaultName;
  }

  private matchArabicCourseTitle(code: string, arabicQuery: string): boolean {
    const arTitle = this.getArabicCourseTitle(code, '');
    if (!arTitle) return false;
    const cleanAr = arTitle.toLowerCase();
    const cleanQ = arabicQuery.toLowerCase().trim();
    if (cleanQ.length < 3) return false;
    // Disregard generic short Arabic stop words
    if (/^(في|من|عن|على|إلى|الى|هل|ما|ماذا|هو|هي|كيف|متى|أين|اين|ايش|وش|له|لها|معه|عنده|فيه|فيها)$/.test(cleanQ)) {
      return false;
    }
    return cleanAr.includes(cleanQ) || (cleanQ.length >= 6 && cleanQ.includes(cleanAr));
  }

  private buildRecommendationReasonEn(
    _code: string,
    title: string,
    periodLevel: number,
    prereqs: string[],
    studentLevel: number
  ): string {
    if (periodLevel === studentLevel) {
      return `Core Level ${periodLevel} requirement: "${title}" is scheduled for your current degree semester. You have fulfilled all prerequisites (${prereqs.join(', ') || 'Direct Entry'}).`;
    }
    if (periodLevel < studentLevel) {
      return `Catch-up Priority: "${title}" from Level ${periodLevel} is an important prerequisite for future senior coursework.`;
    }
    return `Advance Elective: You have satisfied the prerequisites early and can take "${title}" to accelerate your graduation.`;
  }

  private buildRecommendationReasonAr(
    _code: string,
    titleAr: string,
    periodLevel: number,
    prereqs: string[],
    studentLevel: number
  ): string {
    if (periodLevel === studentLevel) {
      return `مقرر إجباري للمستوى ${periodLevel}: مقرر "${titleAr}" مخصص لفصلك الدراسي الحالي، وقد استوفيت جميع متطلباته السابقة (${prereqs.join('، ') || 'تسجيل مباشر'}).`;
    }
    if (periodLevel < studentLevel) {
      return `أولوية استدراك: مقرر "${titleAr}" من المستوى ${periodLevel} يعد متطلباً تأسيسياً لمقررات التخرج القادمة.`;
    }
    return `تسريع تخرج: لقد استوفيت متطلبات مقرر "${titleAr}" مبكراً، ويمكنك تسجيله للتقدم في خطتك الدراسية.`;
  }
}

export const academicRagKnowledge = new AcademicRagKnowledge();
