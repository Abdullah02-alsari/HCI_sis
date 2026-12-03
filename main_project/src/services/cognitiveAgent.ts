import { academicRagKnowledge } from './academicRagKnowledge';
import { universityAssistanceService } from './universityAssistanceService';
import { academicMaterialsService } from './academicMaterialsService';
import { agentToolManager } from './agentToolManager';
import type {
  LlmGatewayResponse,
  LlmGatewayToolCall,
  LlmGatewayRequest,
  LlmConversationMessage,
} from './agentLlmGateway';
import { getAllCourses } from '../data/coursesData';
import { normalizeCourseCode } from '../utils/studyPlan';
import { transcriptService } from './transcriptService';
import { classifyAcademicQuestion, extractCourseCodes, type AcademicQuestion } from './assistantIntent';
import {
  checkCoupledSectionConflict,
  checkSectionConflict,
  getPairedSection,
  requiredCompanionComponents,
  sectionComponent,
} from '../utils/conflictDetector';
import { checkCoursePrerequisites, isCourseCompleted } from '../utils/prerequisites';
import { creditLimitIssue, creditPolicy } from '../utils/creditPolicy';
import { prerequisiteCodes } from '../utils/prerequisiteExpression';
import { analyzeCurriculumOfferingAndBottlenecks, determineOfferingFrequency, type OfferingFrequency } from '../utils/courseOffering';
import type { CourseSection } from '../types/course';
import type { StudyPlan } from '../types/studyPlan';
import {
  academicCalculator,
  type WhatIfGpaResult,
  type DegreeAuditResult,
  type HypotheticalCourseGrade,
} from './academicCalculator';
import { UPM_ALL_INSTRUCTORS } from '../data/upmOfficialData';
import type { VoiceActionResult } from '../types/voiceAgent';
import type { VoiceAgentAppContext } from './voiceAgentEngine';
import type { UpmFacultyMember, UpmCampusLocation } from '../types/universityServices';

export function normalizeArabicDigits(str: string): string {
  const easternDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return str.replace(/[٠-٩]/g, (w) => `${easternDigits.indexOf(w)}`);
}

export interface ConversationTurn {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: number;
  intent?: string;
  activeCourseCode?: string;
  activeProfessorName?: string;
}

export interface ConversationMemoryState {
  activeCourseCode?: string;
  activeCourseTitle?: string;
  activeCourseTitleAr?: string;
  activeProfessorName?: string;
  activeProfessorNameAr?: string;
  activeProfessorEmail?: string;
  activeProfessorOffice?: string;
  activeProfessorHoursEn?: string;
  activeProfessorHoursAr?: string;
  activeProfessorIsVerified?: boolean;
  activeMajor?: string;
  activeTopic?: 'course' | 'professor' | 'location' | 'override' | 'prerequisites' | 'recommendation' | 'sections' | 'plan' | 'download' | 'gpa' | 'graduation' | 'schedule_fit' | 'general';
  activeWhatIfScenario?: HypotheticalCourseGrade[];
  lastGpaCalculation?: WhatIfGpaResult;
  lastAuditResult?: DegreeAuditResult;
  unresolvedQuestion?: string;
  lastIntent?: string;
  lastActionExecuted?: string;
  turns: ConversationTurn[];
}

export class CognitiveAgent {
  private memory: ConversationMemoryState = {
    turns: [],
    activeMajor: 'AI',
    activeTopic: 'general',
  };

  /**
   * Reset conversation memory or update active major
   */
  public resetMemory(major = 'AI') {
    this.memory = {
      turns: [],
      activeMajor: major,
      activeTopic: 'general',
    };
  }

  /**
   * Returns current active memory state snapshot
   */
  public getMemoryState(): Readonly<ConversationMemoryState> {
    return this.memory;
  }

  /**
   * Main entry point: Comprehends any student inquiry using RAG knowledge,
   * multi-turn context memory, and academic reasoning in Arabic or English.
   */
  public async processInquiry(
    userInput: string,
    context: VoiceAgentAppContext
  ): Promise<VoiceActionResult> {
    const raw = userInput.trim();
    if (!raw) {
      return {
        success: false,
        intent: 'unknown',
        messageEn: 'I am listening. Feel free to ask about any course, study plan, prerequisite, or university procedure.',
        messageAr: 'أنا مستعد لمساعدتك. تفضل بسؤالي عن أي مقرر، خطة دراسية، متطلبات سابقة، أو إجراء جامعي.',
      };
    }

    // Record user turn in conversation memory
    this.memory.turns.push({
      id: `turn-${Date.now()}-u`,
      sender: 'user',
      text: raw,
      timestamp: Date.now(),
      activeCourseCode: this.memory.activeCourseCode,
      activeProfessorName: this.memory.activeProfessorName,
    });

    const studentMajor = context.currentUser?.department || this.memory.activeMajor || 'AI';
    const isArabic = /[\u0600-\u06FF]/.test(raw) || (context.language === 'ar' && !this.isPureEnglish(raw));

    // -------------------------------------------------------------
    // CONTEXT & ANAPHORA RESOLUTION
    // -------------------------------------------------------------
    const explicitCourse = this.detectExplicitCourseCode(raw);
    const hasCourseReferent = this.isCourseReferent(raw);
    const isFollowUp = this.isFollowUpInquiry(raw);

    let effectiveCourseCode: string | undefined = undefined;

    if (explicitCourse) {
      // User explicitly mentioned a new course
      effectiveCourseCode = explicitCourse;
      this.setActiveCourse(explicitCourse);
    } else if (hasCourseReferent || (isFollowUp && this.memory.activeCourseCode)) {
      // User is continuing previous course context through pronouns or follow-up question
      effectiveCourseCode = this.memory.activeCourseCode;
    } else if (this.isCourseInfoInquiry(raw)) {
      // Dynamic catalog lookup for unlisted course
      const dynamicCode = this.resolveUnlistedCourse(raw);
      if (dynamicCode) {
        effectiveCourseCode = dynamicCode;
        this.setActiveCourse(dynamicCode);
      }
    }

    // Resolve Faculty member
    const resolvedProfessor = this.resolveProfessor(raw, effectiveCourseCode);
    if (resolvedProfessor) {
      this.setActiveProfessor(resolvedProfessor);
    }

    // -------------------------------------------------------------
    // INTENT DISPATCH PIPELINE
    // -------------------------------------------------------------

    // 0. Out of Scope Check: Decline non-academic requests (parking, cafeteria, dining, personal errands)
    const academicQuestion = classifyAcademicQuestion(raw);
    const outOfScopeResult = academicQuestion?.intent === 'out_of_scope' ? this.handleOutOfScopeQuestion(isArabic) : null;
    if (outOfScopeResult) {
      this.recordAgentResponse(isArabic ? outOfScopeResult.messageAr : outOfScopeResult.messageEn, outOfScopeResult.intent);
      return outOfScopeResult;
    }

    // 0b. Clarification for Incomplete Academic Prompts (e.g. "احسبلي لو سمحت", "سجل لي مادة")
    const clarificationResult = this.handleClarificationRequest(raw, isArabic);
    if (clarificationResult) {
      this.recordAgentResponse(isArabic ? clarificationResult.messageAr : clarificationResult.messageEn, clarificationResult.intent);
      return clarificationResult;
    }

    // 0c. Course Comparison Without Action (e.g. "محتار بين AI 305 و SE 311 وش تنصحني؟")
    const comparisonResult = this.handleCourseComparison(raw, context, studentMajor, isArabic);
    if (comparisonResult) {
      this.recordAgentResponse(isArabic ? comparisonResult.messageAr : comparisonResult.messageEn, comparisonResult.intent);
      return comparisonResult;
    }

    // 0d. Sequential Multi-Tool Chaining (e.g. "افحص تعارض مادة AI 418 مع جدولي ولو مناسبة احجزها")
    const sequentialResult = this.handleSequentialToolChain(raw, effectiveCourseCode, context, isArabic);
    if (sequentialResult) {
      this.recordAgentResponse(isArabic ? sequentialResult.messageAr : sequentialResult.messageEn, sequentialResult.intent);
      return sequentialResult;
    }

    // 1. Social Engagements (Greetings, Identity, Gratitude, Farewell)
    // A greeting in front of a question ("hi, how many credits do I have left?") is answered as the question.
    const socialResult = academicQuestion ? null : this.handleSocialIntent(raw, context, isArabic);
    if (socialResult) {
      this.recordAgentResponse(isArabic ? socialResult.messageAr : socialResult.messageEn, socialResult.intent);
      return socialResult;
    }

    // 1.5. Adaptive LLM Gateway (Gemini / Groq server-side if active)
    const llmResult = await this.queryLlmGateway(raw, context, isArabic);
    if (llmResult) {
      this.recordAgentResponse(isArabic ? llmResult.messageAr : llmResult.messageEn, llmResult.intent);
      return llmResult;
    }

    // 1a. Academic questions recognized from the whole sentence (degree progress, credit limit,
    // schedule fit, term offerings, priority courses, failed courses).
    if (academicQuestion) {
      const academicResult = this.handleAcademicQuestion(academicQuestion, raw, effectiveCourseCode, context, studentMajor, isArabic);
      this.recordAgentResponse(isArabic ? academicResult.messageAr : academicResult.messageEn, academicResult.intent);
      return academicResult;
    }

    // 1b. Deterministic Academic Calculations: GPA & What-If Scenarios
    if (this.isGpaOrWhatIfInquiry(raw)) {
      this.memory.activeTopic = 'gpa';
      const gpaResult = this.handleGpaOrWhatIf(raw, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? gpaResult.messageAr : gpaResult.messageEn, gpaResult.intent);
      return gpaResult;
    }

    // 1c. Deterministic Degree Progress, Graduation Timeline & Bottlenecks
    if (this.isGraduationOrProgressInquiry(raw)) {
      this.memory.activeTopic = 'graduation';
      const gradResult = this.handleGraduationOrProgress(raw, context, studentMajor, isArabic);
      this.recordAgentResponse(isArabic ? gradResult.messageAr : gradResult.messageEn, gradResult.intent);
      return gradResult;
    }

    // 1d. Timetable Schedule Fit & Conflict Detection
    if (this.isScheduleFitInquiry(raw)) {
      this.memory.activeTopic = 'schedule_fit';
      const fitResult = this.handleScheduleFit(raw, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? fitResult.messageAr : fitResult.messageEn, fitResult.intent);
      return fitResult;
    }

    // 2. Scenario A: Course Recommendations & Academic Advice
    if (this.isRecommendationInquiry(raw)) {
      this.memory.activeTopic = 'recommendation';
      const recResult = this.handleRecommendation(raw, context, studentMajor, isArabic);
      this.recordAgentResponse(isArabic ? recResult.messageAr : recResult.messageEn, recResult.intent);
      return recResult;
    }

    // 3. Scenario C: Prerequisites & Prerequisite Pathway
    if (this.isPrerequisiteInquiry(raw)) {
      this.memory.activeTopic = 'prerequisites';
      const prereqResult = this.handlePrerequisites(raw, effectiveCourseCode, studentMajor, isArabic);
      this.recordAgentResponse(isArabic ? prereqResult.messageAr : prereqResult.messageEn, prereqResult.intent);
      return prereqResult;
    }

    // 4. Scenario E: University Bylaws, Overrides & Closed Sections (override petitions)
    if (this.isOverrideOrPolicyInquiry(raw)) {
      this.memory.activeTopic = 'override';
      const policyResult = this.handlePolicyOrOverride(raw, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? policyResult.messageAr : policyResult.messageEn, policyResult.intent);
      return policyResult;
    }

    // 5. Section Availability & Schedule Times
    if (this.isSectionInquiry(raw)) {
      this.memory.activeTopic = 'sections';
      const sectionResult = this.handleSectionInquiry(raw, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? sectionResult.messageAr : sectionResult.messageEn, sectionResult.intent);
      return sectionResult;
    }

    // 5b. Campus Facilities & Deanship Locations (Registrar, Student Affairs, Library, Clinic, etc.)
    const campusLoc = academicRagKnowledge.searchCampusLocation(raw);
    if (campusLoc && !resolvedProfessor && this.isCampusLocationInquiry(raw)) {
      this.memory.activeTopic = 'location';
      const locResult = this.handleCampusLocation(campusLoc, isArabic);
      this.recordAgentResponse(isArabic ? locResult.messageAr : locResult.messageEn, locResult.intent);
      return locResult;
    }

    // 6. Scenario D: Professor & Faculty Information / Email Drafting
    if (this.isFacultyInquiry(raw) || resolvedProfessor) {
      this.memory.activeTopic = 'professor';
      const facultyResult = this.handleFacultyInquiry(raw, resolvedProfessor, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? facultyResult.messageAr : facultyResult.messageEn, facultyResult.intent);
      return facultyResult;
    }

    // 7. Study Plan Degree Matrix & Relationship
    if (this.isPlanRelationshipInquiry(raw)) {
      this.memory.activeTopic = 'plan';
      const planRelResult = this.handlePlanRelationship(raw, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? planRelResult.messageAr : planRelResult.messageEn, planRelResult.intent);
      return planRelResult;
    }

    // 8. Scenario F: General Study Plan, Graduation Progress
    if (this.isStudyPlanInquiry(raw)) {
      this.memory.activeTopic = 'plan';
      const planResult = this.handleStudyPlan(raw, context, studentMajor, isArabic);
      this.recordAgentResponse(isArabic ? planResult.messageAr : planResult.messageEn, planResult.intent);
      return planResult;
    }

    // 9. Academic Materials & Syllabus Downloads
    if (this.isDownloadInquiry(raw)) {
      this.memory.activeTopic = 'download';
      const downloadResult = await this.handleDownloadInquiry(raw, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? downloadResult.messageAr : downloadResult.messageEn, downloadResult.intent);
      return downloadResult;
    }

    // 10. Scenario B: Unlisted / Specific Course Information & Syllabus Retrieval
    if (effectiveCourseCode || this.isCourseInfoInquiry(raw)) {
      this.memory.activeTopic = 'course';
      const courseInfoResult = await this.handleCourseInformation(raw, effectiveCourseCode, context, isArabic);
      this.recordAgentResponse(isArabic ? courseInfoResult.messageAr : courseInfoResult.messageEn, courseInfoResult.intent);
      return courseInfoResult;
    }

    // 11. Interactive System Actions (Tab Navigation, Theme, Language)
    const actionResult = this.handleSystemAction(raw, context, isArabic);
    if (actionResult) {
      this.recordAgentResponse(isArabic ? actionResult.messageAr : actionResult.messageEn, actionResult.intent);
      return actionResult;
    }

    // 12. Open-ended Semantic RAG Reasoning Fallback
    const fallbackResult = this.handleSemanticRagFallback(raw, context, isArabic);
    this.recordAgentResponse(isArabic ? fallbackResult.messageAr : fallbackResult.messageEn, fallbackResult.intent);
    return fallbackResult;
  }

  // =========================================================================
  // HANDLERS
  // =========================================================================


  // Helper: Clarification for Incomplete Prompts
  private handleClarificationRequest(raw: string, isArabic: boolean): VoiceActionResult | null {
    const lower = raw.toLowerCase().trim();
    const isStandaloneCalculate = /^(احسبلي|احسب لي|احسبها|احسب|e7sebli|e7seb|calculate|calculate for me|calculate gpa)( لو سمحت| من فضلك| بالله| please)?$/i.test(lower);
    if (isStandaloneCalculate) {
      return {
        success: true,
        intent: 'ask_clarification',
        provenance: 'general',
        messageEn: 'I would be happy to calculate your GPA! Please specify what you would like to calculate:\n1. What-If Scenario: e.g. "What if I get an A in AI 418?"\n2. Target GPA Goal: e.g. "How can I raise my GPA to 3.50?"\n3. Current Standing: e.g. "What is my current GPA and earned credits?"',
        messageAr: 'يسعدني مساعدتك في حساب معدلك بدقة! تفضل بتحديد رغبتك:\n1. حساب معدل افتراضي (What-If): مثلاً "احسبها لو جبت A في مادة AI 418"\n2. معرفة الدرجات المطلوبة لمعدل مستهدف: مثلاً "كيف أرفع معدلي إلى 3.50؟"\n3. مراجعة وضعك الحالي: مثلاً "كم معدلي وساعاتي الحالية؟"',
        actionExecuted: 'Requested Clarification',
        suggestedPrompts: isArabic
          ? ['احسبها لو جبت A في AI 418', 'كيف أرفع معدلي إلى 3.50؟', 'كم معدلي الحالي؟']
          : ['What if I get an A in AI 418?', 'How to reach 3.50 GPA?', 'What is my current GPA?'],
      };
    }

    const isStandaloneRegister = /^(سجل لي مادة|سجل مادة|نزل لي مادة|ضيف لي مادة|أبي أسجل مادة|ابغى اسجل مادة|ودي اسجل مادة|register a course|add a course)$/i.test(lower);
    if (isStandaloneRegister) {
      return {
        success: true,
        intent: 'ask_clarification',
        provenance: 'general',
        messageEn: 'I am ready to help you register! Which course code would you like to enroll in? (e.g. "Register AI 418" or "Add SE 311").',
        messageAr: 'أنا مستعد لمساعدتك في التسجيل فوراً! ما هو رمز أو اسم المقرر الذي تود تسجيله في جدولك؟ (مثلاً: "سجل مادة AI 418" أو "أضف SE 311").',
        actionExecuted: 'Requested Clarification',
        suggestedPrompts: isArabic ? ['سجل مادة AI 418', 'سجل مادة SE 311'] : ['Register AI 418', 'Register SE 311'],
      };
    }

    return null;
  }

  // =========================================================================
  // ACADEMIC QUESTIONS
  // These handlers answer with the same rules and numbers the rest of the app uses:
  // registration checks (utils/conflictDetector, utils/prerequisites, utils/creditPolicy),
  // degree progress (utils/studyPlan getGraduationProgress) and the plan analysis that
  // powers the Plan insights panel (utils/courseOffering).
  // =========================================================================

  /** The plan version and route the student selected in the app, or their major's default plan. */
  private resolvePlan(context: VoiceAgentAppContext, major: string): StudyPlan | null {
    if (context.activePlan) {
      return { ...context.activePlan, periods: context.planPeriods ?? context.activePlan.periods };
    }
    return academicRagKnowledge.getStudyPlanByMajor(major);
  }

  private completedCodes(context: VoiceAgentAppContext): Set<string> {
    return new Set(transcriptService.getCompletedCoursesMap(context.transcript).keys());
  }

  /** Plan requirements that list `code` as a prerequisite. */
  private dependentsInPlan(plan: StudyPlan, code: string): Array<{ code: string; title: string; level: number | null }> {
    const norm = normalizeCourseCode(code);
    const dependents: Array<{ code: string; title: string; level: number | null }> = [];
    for (const period of plan.periods) {
      for (const req of period.requirements) {
        if (!req.code || !req.prerequisites) continue;
        if (prerequisiteCodes(req.prerequisites).some((p) => normalizeCourseCode(p) === norm)) {
          if (!dependents.some((d) => d.code === req.code)) dependents.push({ code: req.code, title: req.title, level: period.level });
        }
      }
    }
    return dependents;
  }

  /** Number of later plan courses that need `code`, directly or through other prerequisites. */
  private downstreamCount(plan: StudyPlan, code: string): number {
    const seen = new Set<string>();
    const queue = [normalizeCourseCode(code)];
    while (queue.length) {
      const current = queue.shift()!;
      for (const dependent of this.dependentsInPlan(plan, current)) {
        const norm = normalizeCourseCode(dependent.code);
        if (!seen.has(norm)) { seen.add(norm); queue.push(norm); }
      }
    }
    return seen.size;
  }

  private planLevelOf(plan: StudyPlan, code: string): number | null | undefined {
    const norm = normalizeCourseCode(code);
    for (const period of plan.periods) {
      for (const req of period.requirements) {
        const codes = [req.code, ...(req.alternatives ?? [])].filter(Boolean) as string[];
        if (codes.some((c) => normalizeCourseCode(c) === norm)) return period.level;
      }
    }
    return undefined;
  }

  private formatMeeting(section: CourseSection, isArabic: boolean): string {
    const dayShort: Record<string, [string, string]> = {
      Sunday: ['Sun', 'الأحد'], Monday: ['Mon', 'الاثنين'], Tuesday: ['Tue', 'الثلاثاء'],
      Wednesday: ['Wed', 'الأربعاء'], Thursday: ['Thu', 'الخميس'], Friday: ['Fri', 'الجمعة'], Saturday: ['Sat', 'السبت'],
    };
    if (!section.days?.length || section.startTime === 'TBA') return isArabic ? 'الوقت غير محدد' : 'time TBA';
    const days = section.days.map((d) => (dayShort[d]?.[isArabic ? 1 : 0] ?? d)).join(isArabic ? ' و' : '/');
    return `${days} ${section.startTime}–${section.endTime}`;
  }

  private handleOutOfScopeQuestion(isArabic: boolean): VoiceActionResult {
    return {
      success: false,
      intent: 'refuse_out_of_scope',
      provenance: 'general',
      messageEn: "That's outside what I can help with. I'm Ziyad, the academic assistant for this portal: I can check your degree progress, recommend and register courses, check prerequisites and schedule conflicts, and answer questions about your study plan.",
      messageAr: 'هذا خارج ما أستطيع المساعدة فيه. أنا زياد، المساعد الأكاديمي لهذه البوابة: أستطيع متابعة تقدمك في الخطة، واقتراح المقررات وتسجيلها، وفحص المتطلبات السابقة وتعارض الجدول، والإجابة عن أسئلة خطتك الدراسية.',
      actionExecuted: 'Declined Out-of-Scope Request',
      actionBadge: { label: isArabic ? 'خارج الاختصاص' : 'Out of Scope', icon: 'info' },
      suggestedPrompts: isArabic
        ? ['كم باقي لي عالتخرج؟', 'وش تنصحني آخذ الترم الجاي؟']
        : ['How many credits do I have left?', 'What should I take next semester?'],
    };
  }

  private handleCreditLimit(context: VoiceAgentAppContext, isArabic: boolean): VoiceActionResult {
    const policy = creditPolicy(context.transcript);
    const max = policy.maxCredits ?? 18;
    const current = context.totalCredits;
    const room = Math.max(0, max - current);
    const lowGpa = max === 11;
    const messageEn =
      `The limit in this portal is **${max} credits per term**${lowGpa ? ' because your cumulative GPA is below 2.0' : ' (it drops to 11 when the cumulative GPA is below 2.0)'}. ` +
      `You're at **${current} of ${max}**, so you can add up to **${room}** more.\n\n` +
      `Registering above the limit isn't possible here. An exception would be the Deanship of Admissions & Registration's decision, so ask them directly.`;
    const messageAr =
      `الحد في هذه البوابة **${max} ساعة في الفصل**${lowGpa ? ' لأن معدلك التراكمي أقل من 2.0' : ' (وينخفض إلى 11 ساعة إذا كان المعدل التراكمي أقل من 2.0)'}. ` +
      `مسجل لديك الآن **${current} من ${max}**، أي يمكنك إضافة **${room}** ساعة أخرى.\n\n` +
      `لا يمكن التسجيل فوق الحد هنا. أي استثناء يعود قراره لعمادة القبول والتسجيل، فراجعهم مباشرة.`;
    return {
      success: true,
      intent: 'check_credit_limit',
      provenance: 'verified_sis',
      messageEn,
      messageAr,
      actionExecuted: 'Explained Credit Limit',
      actionBadge: { label: `${current}/${max} Cr`, icon: 'info' },
      suggestedPrompts: isArabic ? ['وش تنصحني آخذ الترم الجاي؟', 'كم باقي لي عالتخرج؟'] : ['What should I take next semester?', 'How many credits do I have left?'],
    };
  }

  private handleFailedCourse(
    question: AcademicQuestion,
    effectiveCourseCode: string | undefined,
    context: VoiceAgentAppContext,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult {
    const code = question.courseCodes[0] ?? effectiveCourseCode;
    if (!code) {
      return {
        success: false,
        intent: 'ask_clarification',
        provenance: 'general',
        messageEn: 'Which course was it? Tell me the course code (e.g. "I failed MATH 102") and I\'ll show what it affects in your plan.',
        messageAr: 'أي مقرر؟ اذكر رمز المقرر (مثلاً: "رسبت في MATH 102") وسأوضح لك ما يتأثر به في خطتك.',
      };
    }
    this.setActiveCourse(code);
    const plan = this.resolvePlan(context, studentMajor);
    const course = getAllCourses().find((c) => normalizeCourseCode(c.courseCode) === normalizeCourseCode(code));
    const title = course?.courseName ?? code;
    const attempts = (context.transcript?.terms ?? []).flatMap((t) => t.courses
      .filter((c) => normalizeCourseCode(c.courseCode) === normalizeCourseCode(code))
      .map((c) => ({ grade: c.grade, status: c.status, term: t.termName })));
    const passedLater = attempts.some((a) => a.status === 'Passed');
    const failedAttempt = attempts.find((a) => a.status !== 'Passed');
    const dependents = plan ? this.dependentsInPlan(plan, code) : [];
    const level = plan ? this.planLevelOf(plan, code) : undefined;
    const openSections = course?.sections.filter((s) => s.status.toLowerCase() === 'open') ?? [];

    const en: string[] = [`**${code} (${title})**`];
    const ar: string[] = [`**${code} (${title})**`];
    if (passedLater) {
      en.push("• Your transcript shows it as passed. If that's out of date (for example a result from this term), this is what failing it means:");
      ar.push('• سجلك يُظهر أنك اجتزته. إذا لم يكن السجل محدثاً (مثلاً نتيجة هذا الفصل)، فهذا ما يترتب على الرسوب فيه:');
    } else if (failedAttempt) {
      en.push(`• Your transcript shows ${failedAttempt.grade || failedAttempt.status} (${failedAttempt.term}).`);
      ar.push(`• سجلك يُظهر ${failedAttempt.grade || failedAttempt.status} (${failedAttempt.term}).`);
    } else {
      en.push("• It isn't on your transcript yet, so this is what happens if you don't pass it:");
      ar.push('• المقرر غير موجود في سجلك بعد، وهذا ما يترتب إذا لم تجتزه:');
    }
    {
      if (dependents.length) {
        const list = dependents.map((d) => d.code).join(', ');
        const indirect = plan ? this.downstreamCount(plan, code) - dependents.length : 0;
        en.push(`• You must pass it before: **${list}** (your ${plan?.majorCode} plan lists it as their prerequisite)${indirect > 0 ? `, and ${indirect} more course${indirect === 1 ? ' depends' : 's depend'} on those` : ''}.`);
        ar.push(`• يجب اجتيازه قبل: **${dependents.map((d) => d.code).join('، ')}** (خطة ${plan?.majorCode} تذكره متطلباً سابقاً لها)${indirect > 0 ? `، ويتوقف عليها ${indirect} مقرر آخر` : ''}.`);
      } else {
        en.push('• No later course in your plan lists it as a prerequisite.');
        ar.push('• لا يوجد مقرر لاحق في خطتك يشترطه متطلباً سابقاً.');
      }
      if (level !== undefined) {
        en.push(level === null ? '• It is part of your plan.' : `• It is a Level ${level} course in your plan, so it still counts towards graduation once you pass it.`);
        ar.push(level === null ? '• المقرر جزء من خطتك.' : `• هو مقرر من المستوى ${level} في خطتك، ويُحتسب للتخرج عند اجتيازه.`);
      } else {
        en.push("• It isn't one of your plan's requirements.");
        ar.push('• ليس من متطلبات خطتك.');
      }
      if (openSections.length) {
        en.push(`• It has ${openSections.length} open section${openSections.length === 1 ? '' : 's'} this term, so you can retake it now.`);
        ar.push(`• له ${openSections.length} شعبة مفتوحة هذا الفصل، فيمكنك إعادته الآن.`);
      } else {
        en.push('• It has no open sections this term.');
        ar.push('• لا توجد له شعب مفتوحة هذا الفصل.');
      }
    }
    return {
      success: true,
      intent: 'failed_course_impact',
      provenance: 'verified_sis',
      messageEn: en.join('\n'),
      messageAr: ar.join('\n'),
      actionExecuted: `Explained impact of ${code}`,
      actionBadge: { label: dependents.length ? `Blocks ${dependents.length} course${dependents.length === 1 ? '' : 's'}` : code, icon: dependents.length ? 'alert' : 'info' },
      suggestedPrompts: isArabic
        ? [`هل ${code} تناسب جدولي؟`, `لو جبت B في ${code}؟`]
        : [`Does ${code} fit my schedule?`, `What if I get a B in ${code}?`],
    };
  }

  private handleTermOfferings(
    question: AcademicQuestion,
    context: VoiceAgentAppContext,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult {
    const plan = this.resolvePlan(context, studentMajor);
    const estimateNoteEn = 'Term availability is estimated from the course level in your plan (odd levels in fall, even levels in spring), not from an official timetable. Check the term schedule before postponing a course.';
    const estimateNoteAr = 'توقيت الطرح تقديري بناءً على مستوى المقرر في خطتك (المستويات الفردية في الخريف والزوجية في الربيع) وليس من جدول رسمي. تحقق من جدول الفصل قبل تأجيل أي مقرر.';
    const freqText = (f: OfferingFrequency) => isArabic
      ? (f === 'BOTH_TERMS' ? 'في الفصلين' : f === 'FALL_ONLY' ? 'في الخريف فقط' : 'في الربيع فقط')
      : (f === 'BOTH_TERMS' ? 'every term' : f === 'FALL_ONLY' ? 'fall only' : 'spring only');

    if (question.courseCodes.length > 0) {
      const en: string[] = [];
      const ar: string[] = [];
      for (const code of question.courseCodes.slice(0, 3)) {
        const course = getAllCourses().find((c) => normalizeCourseCode(c.courseCode) === normalizeCourseCode(code));
        const open = course?.sections.filter((s) => s.status.toLowerCase() === 'open').length ?? 0;
        const total = course?.sections.length ?? 0;
        const level = plan ? this.planLevelOf(plan, code) : undefined;
        const freq = determineOfferingFrequency(code, level ?? null);
        en.push(`• **${code}**: ${total ? `${total} section${total === 1 ? '' : 's'} in this term's schedule (${open} open)` : 'no sections in this term\'s schedule'}. Estimated offering: ${freqText(freq)}${level ? ` (Level ${level} in your plan)` : ''}.`);
        ar.push(`• **${code}**: ${total ? `${total} شعبة في جدول هذا الفصل (${open} مفتوحة)` : 'لا توجد شعب في جدول هذا الفصل'}. الطرح المتوقع: ${freqText(freq)}${level ? ` (المستوى ${level} في خطتك)` : ''}.`);
        this.setActiveCourse(code);
      }
      return {
        success: true,
        intent: 'term_offerings',
        provenance: 'verified_sis',
        messageEn: `${en.join('\n')}\n\n${estimateNoteEn}`,
        messageAr: `${ar.join('\n')}\n\n${estimateNoteAr}`,
        actionExecuted: 'Checked Term Offerings',
        actionBadge: { label: isArabic ? 'توقيت الطرح' : 'Term Offerings', icon: 'info' },
      };
    }

    if (!plan) {
      return { success: false, intent: 'term_offerings', messageEn: 'I could not find your study plan.', messageAr: 'تعذر العثور على خطتك الدراسية.' };
    }
    const completed = this.completedCodes(context);
    const analysis = analyzeCurriculumOfferingAndBottlenecks(plan, completed, 'Fall');
    let pool = question.frequency === 'both' ? analysis.bothTermsCourses : analysis.singleTermCourses;
    if (question.frequency !== 'both' && question.term === 'fall') pool = pool.filter((c) => c.frequency === 'FALL_ONLY');
    if (question.frequency !== 'both' && question.term === 'spring') pool = pool.filter((c) => c.frequency === 'SPRING_ONLY');
    const remaining = pool.filter((c) => !completed.has(normalizeCourseCode(c.code))).sort((a, b) => a.level - b.level);
    const heading = question.frequency === 'both'
      ? (isArabic ? 'مقررات خطتك المتبقية التي تُطرح في الفصلين' : 'Your remaining plan courses offered every term')
      : question.term
        ? (isArabic ? `مقررات خطتك المتبقية التي تُطرح ${question.term === 'fall' ? 'في الخريف فقط' : 'في الربيع فقط'}` : `Your remaining plan courses offered in ${question.term} only`)
        : (isArabic ? 'مقررات خطتك المتبقية التي تُطرح مرة واحدة في السنة' : 'Your remaining plan courses offered once a year');
    const list = remaining.slice(0, 10).map((c) => `• **${c.code}** ${c.title} (${isArabic ? 'المستوى' : 'Level'} ${c.level}, ${freqText(c.frequency)})`).join('\n');
    const more = remaining.length > 10 ? (isArabic ? `\n…و${remaining.length - 10} أخرى في لوحة رؤى الخطة.` : `\n…and ${remaining.length - 10} more in Plan insights.`) : '';
    const empty = isArabic ? 'لا توجد مقررات متبقية من هذا النوع في خطتك.' : 'You have no remaining plan courses of this kind.';
    return {
      success: true,
      intent: 'term_offerings',
      provenance: 'verified_sis',
      messageEn: remaining.length ? `${heading} (${remaining.length}):\n${list}${more}\n\n${estimateNoteEn}` : `${empty}\n\n${estimateNoteEn}`,
      messageAr: remaining.length ? `${heading} (${remaining.length}):\n${list}${more}\n\n${estimateNoteAr}` : `${empty}\n\n${estimateNoteAr}`,
      actionExecuted: 'Listed Term Offerings',
      actionBadge: { label: `${remaining.length} ${isArabic ? 'مقرر' : 'courses'}`, icon: 'info' },
      suggestedPrompts: isArabic ? ['ما المقررات ذات الأولوية؟', 'افتح رؤى الخطة'] : ['Which courses are priority?', 'Open plan insights'],
    };
  }

  private handlePriorityCourses(context: VoiceAgentAppContext, studentMajor: string, isArabic: boolean): VoiceActionResult {
    const plan = this.resolvePlan(context, studentMajor);
    if (!plan) {
      return { success: false, intent: 'priority_courses', messageEn: 'I could not find your study plan.', messageAr: 'تعذر العثور على خطتك الدراسية.' };
    }
    const analysis = analyzeCurriculumOfferingAndBottlenecks(plan, this.completedCodes(context), 'Fall');
    const top = analysis.criticalMustTakeCourses.slice(0, 5);
    if (!top.length) {
      return {
        success: true,
        intent: 'priority_courses',
        provenance: 'verified_sis',
        messageEn: 'None of your remaining courses stands out as urgent right now: none of them blocks several later courses or is overdue from an earlier level.',
        messageAr: 'لا يبرز حالياً أي مقرر متبقٍ كمقرر عاجل: لا يوجد مقرر يعطّل عدة مقررات لاحقة أو متأخر من مستوى سابق.',
      };
    }
    const en = top.map((c) => `• **${c.code}** ${c.title} (Level ${c.level}): ${c.mustTakeReasonsEn.join('; ')}`).join('\n');
    const ar = top.map((c) => `• **${c.code}** ${c.title} (المستوى ${c.level}): ${c.mustTakeReasonsAr.join('؛ ')}`).join('\n');
    return {
      success: true,
      intent: 'priority_courses',
      provenance: 'verified_sis',
      messageEn: `Courses to prioritize this term (${analysis.criticalMustTakeCourses.length} found in your ${plan.majorCode} plan):\n${en}\n\nThe full list is in Plan insights.`,
      messageAr: `مقررات يُنصح بإعطائها الأولوية هذا الفصل (${analysis.criticalMustTakeCourses.length} في خطة ${plan.majorCode}):\n${ar}\n\nالقائمة الكاملة في لوحة رؤى الخطة.`,
      actionExecuted: 'Listed Priority Courses',
      actionBadge: { label: `${analysis.criticalMustTakeCourses.length} ${isArabic ? 'أولوية' : 'Priority'}`, icon: 'alert' },
      suggestedPrompts: isArabic
        ? [`هل ${top[0].code} تناسب جدولي؟`, `سجل ${top[0].code}`]
        : [`Does ${top[0].code} fit my schedule?`, `Add ${top[0].code}`],
    };
  }

  private handleScheduleFit(
    _raw: string,
    effectiveCourseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult {
    const targetCode = effectiveCourseCode || this.memory.activeCourseCode;
    if (!targetCode) {
      return {
        success: false,
        intent: 'check_course_fit',
        provenance: 'general',
        messageEn: 'Which course should I check against your schedule? (e.g. "Does AI 418 fit my schedule?")',
        messageAr: 'أي مقرر تريد أن أفحصه مع جدولك؟ (مثلاً: "هل مادة AI 418 تناسب جدولي؟")',
      };
    }
    const course = getAllCourses().find((c) => normalizeCourseCode(c.courseCode) === normalizeCourseCode(targetCode));
    if (!course) {
      return {
        success: false,
        intent: 'check_course_fit',
        provenance: 'verified_sis',
        messageEn: `${targetCode} is not in the course catalog.`,
        messageAr: `المقرر ${targetCode} غير موجود في دليل المقررات.`,
      };
    }
    this.setActiveCourse(course.courseCode);
    const enrolled = context.enrolledSections;
    const code = course.courseCode;

    if (course.sections.length === 0) {
      return {
        success: false,
        intent: 'check_course_fit',
        provenance: 'verified_sis',
        messageEn: `${code} has no sections in this term's schedule, so it can't be added this term.`,
        messageAr: `لا توجد شعب للمقرر ${code} في جدول هذا الفصل، فلا يمكن إضافته هذا الفصل.`,
        suggestedPrompts: isArabic ? [`متى يُطرح ${code}؟`] : [`When is ${code} offered?`],
      };
    }

    const alreadyEnrolled = enrolled.filter((s) => s.courseCode === code);
    if (alreadyEnrolled.length) {
      const secs = alreadyEnrolled.map((s) => s.section).join(', ');
      return {
        success: true,
        intent: 'check_course_fit',
        provenance: 'verified_sis',
        messageEn: `${code} is already in your schedule (${secs}).`,
        messageAr: `المقرر ${code} موجود بالفعل في جدولك (${secs}).`,
      };
    }
    if (isCourseCompleted(code, context.transcript)) {
      return {
        success: false,
        intent: 'check_course_fit',
        provenance: 'verified_sis',
        messageEn: `You've already passed ${code}, so you don't need to register it again.`,
        messageAr: `لقد اجتزت ${code} بالفعل، فلا حاجة لتسجيله مرة أخرى.`,
      };
    }

    const lectures = course.sections.filter((s) => sectionComponent(s) === 'lecture');
    const primary = lectures.length ? lectures : course.sections.filter((s) => sectionComponent(s) !== 'lab' && sectionComponent(s) !== 'tutorial');
    const candidates = primary.length ? primary : course.sections;
    const companions = requiredCompanionComponents(course);
    const fitting: Array<{ section: CourseSection; with?: CourseSection[] }> = [];
    const blocked: string[] = [];
    for (const section of candidates) {
      const check = checkCoupledSectionConflict(section, course, enrolled);
      if (check.hasConflict) {
        blocked.push(`${section.section}: ${check.conflictReason}`);
        continue;
      }
      const paired = getPairedSection(section, course);
      if (paired || !companions.length) {
        fitting.push({ section, with: paired ? [paired] : undefined });
        continue;
      }
      // Companion chosen by the student: find labs/tutorials that fit alongside this lecture.
      const withLecture = [...enrolled, { ...section, courseCode: code, courseName: course.courseName, credits: course.credits, department: course.department }];
      const options = course.sections.filter((s) => companions.includes(sectionComponent(s))
        && s.status.toLowerCase() === 'open' && !checkSectionConflict(s, withLecture).hasConflict);
      if (options.length) fitting.push({ section, with: options });
      else blocked.push(`${section.section}: ${isArabic ? 'لا توجد شعبة معمل/تمارين مناسبة معها' : 'no lab/tutorial section fits with it'}`);
    }

    const prereq = checkCoursePrerequisites(code, context.transcript);
    const creditIssue = creditLimitIssue(context.totalCredits + course.credits, context.transcript, isArabic ? 'ar' : 'en');
    const caveatsEn: string[] = [];
    const caveatsAr: string[] = [];
    if (!prereq.isMet) {
      caveatsEn.push(`you still need its prerequisite${prereq.missingCodes.length === 1 ? '' : 's'} (${prereq.missingCodes.join(', ')})`);
      caveatsAr.push(`ما زال ينقصك المتطلب السابق (${prereq.missingCodes.join('، ')})`);
    }
    if (creditIssue) {
      caveatsEn.push(`it would take you to ${context.totalCredits + course.credits} credits, over your limit of ${context.maxCredits}`);
      caveatsAr.push(`سيرفع ساعاتك إلى ${context.totalCredits + course.credits}، وهذا فوق حدك البالغ ${context.maxCredits}`);
    }

    const describe = (f: { section: CourseSection; with?: CourseSection[] }) => {
      const main = `${f.section.section} (${this.formatMeeting(f.section, isArabic)})`;
      if (!f.with?.length) return main;
      if (f.with.length === 1) return `${main} ${isArabic ? 'مع' : 'with'} ${f.with[0].section} (${this.formatMeeting(f.with[0], isArabic)})`;
      return `${main} ${isArabic ? 'مع إحدى الشعب' : 'with one of'} ${f.with.map((w) => w.section).join(', ')}`;
    };

    let messageEn: string;
    let messageAr: string;
    if (fitting.length) {
      messageEn = `${code} fits your schedule with no time conflicts: ${fitting.slice(0, 3).map(describe).join('; ')}.`;
      messageAr = `${code} يناسب جدولك دون أي تعارض في الوقت: ${fitting.slice(0, 3).map(describe).join('؛ ')}.`;
      if (caveatsEn.length) {
        messageEn += ` However, you can't register it yet: ${caveatsEn.join(', and ')}.`;
        messageAr += ` لكن لا يمكنك تسجيله الآن: ${caveatsAr.join('، و')}.`;
      }
    } else {
      messageEn = `No open section of ${code} fits your current schedule:\n${blocked.map((b) => `• ${b}`).join('\n')}`;
      messageAr = `لا توجد شعبة مفتوحة من ${code} تناسب جدولك الحالي:\n${blocked.map((b) => `• ${b}`).join('\n')}`;
      if (caveatsEn.length) {
        messageEn += `\nAlso, ${caveatsEn.join(', and ')}.`;
        messageAr += `\nكذلك، ${caveatsAr.join('، و')}.`;
      }
    }
    const canRegister = fitting.length > 0 && caveatsEn.length === 0;
    return {
      success: canRegister,
      intent: 'check_course_fit',
      provenance: 'verified_sis',
      messageEn,
      messageAr,
      actionExecuted: `Evaluated Schedule Fit for ${code}`,
      actionBadge: { label: canRegister ? `${code} Fits` : `${code} Blocked`, icon: canRegister ? 'check' : 'alert' },
      suggestedPrompts: canRegister
        ? (isArabic ? [`سجل ${code}`] : [`Add ${code}`])
        : (isArabic ? [`ما المتطلبات السابقة لـ ${code}؟`, 'طلب استثناء'] : [`What are the prerequisites for ${code}?`, 'Request an override']),
    };
  }

  private handleAcademicQuestion(
    question: AcademicQuestion,
    raw: string,
    effectiveCourseCode: string | undefined,
    context: VoiceAgentAppContext,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult {
    switch (question.intent) {
      case 'out_of_scope':
        return this.handleOutOfScopeQuestion(isArabic);
      case 'course_comparison':
        this.memory.activeTopic = 'course';
        return this.handleCourseComparison(raw, context, studentMajor, isArabic)
          ?? this.handleScheduleFit(raw, question.courseCodes[0], context, isArabic);
      case 'failed_course':
        this.memory.activeTopic = 'course';
        return this.handleFailedCourse(question, effectiveCourseCode, context, studentMajor, isArabic);
      case 'credit_limit':
        this.memory.activeTopic = 'plan';
        return this.handleCreditLimit(context, isArabic);
      case 'schedule_fit':
        this.memory.activeTopic = 'schedule_fit';
        return this.handleScheduleFit(raw, question.courseCodes[0] ?? effectiveCourseCode, context, isArabic);
      case 'term_offerings':
        this.memory.activeTopic = 'plan';
        return this.handleTermOfferings(question, context, studentMajor, isArabic);
      case 'priority_courses':
        this.memory.activeTopic = 'recommendation';
        return this.handlePriorityCourses(context, studentMajor, isArabic);
      case 'graduation_progress':
        this.memory.activeTopic = 'graduation';
        return this.handleGraduationOrProgress(raw, context, studentMajor, isArabic);
    }
  }

  // Helper: Course Comparison without direct action
  private handleCourseComparison(
    raw: string,
    context: VoiceAgentAppContext,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult | null {
    const codes = extractCourseCodes(raw);
    const isComparing = /(بين|أو|او|محتار|تنصحني|انصحني|فرق بين|أفضل|افضل|which|between|\bor\b|compare|choose between|better|versus|\bvs\.?\b)/i.test(raw);
    if (codes.length < 2 || !isComparing) return null;

    const catalog = getAllCourses();
    const plan = this.resolvePlan(context, studentMajor);
    const completed = this.completedCodes(context);
    const facts = codes.slice(0, 2).map((code) => {
      const course = catalog.find((c) => normalizeCourseCode(c.courseCode) === normalizeCourseCode(code));
      const prereq = checkCoursePrerequisites(code, context.transcript);
      const level = plan ? this.planLevelOf(plan, code) : undefined;
      const unlocks = plan ? this.downstreamCount(plan, code) : 0;
      const openSections = course?.sections.filter((s) => s.status.toLowerCase() === 'open').length ?? 0;
      return {
        code, course, prereq, level, unlocks, openSections,
        done: completed.has(normalizeCourseCode(code)),
      };
    });
    if (facts.some((f) => !f.course)) return null;
    const [a, b] = facts;
    this.setActiveCourse(a.code);

    const line = (f: typeof a, ar: boolean) => {
      const parts = ar
        ? [
          `${f.course!.credits} ساعات`,
          f.level !== undefined ? (f.level === null ? 'ضمن خطتك' : `المستوى ${f.level} في خطتك`) : 'ليس من متطلبات خطتك',
          f.done ? 'اجتزته' : f.prereq.isMet ? 'متطلباته مستوفاة' : `ينقصك: ${f.prereq.missingCodes.join('، ')}`,
          f.unlocks ? `يتوقف عليه ${f.unlocks} مقرر لاحق` : 'لا يتوقف عليه مقرر لاحق',
          `${f.openSections} شعبة مفتوحة`,
        ]
        : [
          `${f.course!.credits} credits`,
          f.level !== undefined ? (f.level === null ? 'in your plan' : `Level ${f.level} in your plan`) : 'not in your plan',
          f.done ? 'already passed' : f.prereq.isMet ? 'prerequisites met' : `missing ${f.prereq.missingCodes.join(', ')}`,
          f.unlocks ? `${f.unlocks} later course${f.unlocks === 1 ? '' : 's'} depend${f.unlocks === 1 ? 's' : ''} on it` : 'no later course depends on it',
          `${f.openSections} open section${f.openSections === 1 ? '' : 's'}`,
        ];
      return `• **${f.code}** ${f.course!.courseName}: ${parts.join(ar ? '، ' : ', ')}`;
    };

    // Recommendation from the facts above: eligible first, then earlier plan level, then more courses unlocked.
    const eligible = (f: typeof a) => !f.done && f.prereq.isMet && f.openSections > 0;
    const rank = (f: typeof a) => [eligible(f) ? 0 : 1, f.level ?? 99, -f.unlocks];
    const cmp = (x: typeof a, y: typeof a) => {
      const rx = rank(x); const ry = rank(y);
      for (let i = 0; i < rx.length; i++) if (rx[i] !== ry[i]) return rx[i] - ry[i];
      return 0;
    };
    const order = cmp(a, b);
    let recEn: string;
    let recAr: string;
    if (!eligible(a) && !eligible(b)) {
      recEn = "You can't take either one right now.";
      recAr = 'لا يمكنك تسجيل أيٍّ منهما الآن.';
    } else if (order === 0) {
      recEn = 'On these facts they are equally good choices; pick the one whose section times suit you.';
      recAr = 'بحسب هذه المعطيات الخياران متكافئان؛ اختر ما يناسبك توقيت شعبه.';
    } else {
      const pick = order < 0 ? a : b;
      const other = order < 0 ? b : a;
      const why = !eligible(other)
        ? (isArabic ? `لا يمكنك تسجيل ${other.code} الآن` : `you can't take ${other.code} right now`)
        : (pick.level ?? 99) !== (other.level ?? 99)
          ? (isArabic ? 'لأنه في مستوى أبكر في خطتك' : 'it is from an earlier level of your plan')
          : (isArabic ? `لأن مقررات لاحقة أكثر تتوقف عليه (${pick.unlocks})` : `more later courses depend on it (${pick.unlocks})`);
      recEn = `I'd take **${pick.code}** first: ${why}.`;
      recAr = `أنصح بـ **${pick.code}** أولاً: ${why}.`;
    }

    return {
      success: true,
      intent: 'compare_courses',
      provenance: 'verified_sis',
      messageEn: `${line(a, false)}\n${line(b, false)}\n\n${recEn}`,
      messageAr: `${line(a, true)}\n${line(b, true)}\n\n${recAr}`,
      actionExecuted: `Compared ${a.code} vs ${b.code}`,
      actionBadge: { label: isArabic ? 'مقارنة مقررات' : 'Course Comparison', icon: 'check' },
      suggestedPrompts: isArabic
        ? [`هل ${a.code} تناسب جدولي؟`, `هل ${b.code} تناسب جدولي؟`]
        : [`Does ${a.code} fit my schedule?`, `Does ${b.code} fit my schedule?`],
    };
  }

  // Helper: Sequential Multi-Tool Chaining (Conflict Check -> Auto-Stage Mutation)
  private handleSequentialToolChain(
    raw: string,
    effectiveCourseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult | null {
    const isConflictCheck = /(تعارض|تناسب|مناسبة|فحص|تتعارض|conflict|fit)/i.test(raw);
    const isStageAction = /(احجزها|احجزلي|احجز لي|سجلها|ضيفها|نزلها|reserve|register it|add it|stage it)/i.test(raw);

    if (!isConflictCheck || !isStageAction) return null;

    const targetCode = effectiveCourseCode || this.detectExplicitCourseCode(raw) || this.memory.activeCourseCode;
    if (!targetCode) return null;

    const allCourses = getAllCourses();
    const course = allCourses.find((c) => normalizeCourseCode(c.courseCode) === normalizeCourseCode(targetCode));
    if (!course) return null;

    // Step 1: Run Schedule Fit & Prerequisite Check
    const candidateSection = course.sections.find((s) => s.type === 'Lecture' || s.section.startsWith('L')) || course.sections[0];
    const fitResult = academicCalculator.checkCourseFitForSchedule(
      course,
      candidateSection ? candidateSection.crn : '',
      context.enrolledSections,
      context.transcript
    );

    // If step 1 fails (conflict or prerequisite missing), STOP and explain immediately
    if (!fitResult.canEnroll) {
      const msgEn = `Multi-Step Execution Stopped at Step 1 (Conflict Detection): Cannot proceed with registration for ${course.courseCode}: ${fitResult.reasonsEn.join(' ')}`;
      const msgAr = `توقفت المعالجة عند الخطوة 1 (فحص الجدول): تعذر المضي في تسجيل ${course.courseCode} نظراً لوجود مانع: ${fitResult.reasonsAr.join(' ')}`;
      return {
        success: false,
        intent: 'check_course_fit',
        provenance: 'verified_sis',
        messageEn: msgEn,
        messageAr: msgAr,
        actionExecuted: `Conflict Detected for ${course.courseCode}`,
        actionBadge: { label: isArabic ? 'تعارض زمني' : 'Schedule Conflict', icon: 'alert' },
      };
    }

    // Step 2: Fit check passed -> Proceed to Stage Registration for explicit user confirmation
    return agentToolManager.proposeAddCourse(targetCode, context);
  }

  private handleGpaOrWhatIf(
    raw: string,
    effectiveCourseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult {
    const normalized = normalizeArabicDigits(raw);
    const lower = normalized.toLowerCase();

    // 1. Target GPA Analysis (e.g. "كيف أرفع معدلي إلى 3.50؟" or "how to raise my GPA to 3.5")
    const targetGpaMatch = normalized.match(/(?:ارفع معدلي|أرفع معدلي|رفع معدلي|raise my gpa|reach|target|إلى|الى|to)\s*([1-4](?:\.[0-9]+)?)/i);
    const explicitGpaNumber = normalized.match(/\b([2-4]\.[0-9]{1,2})\b/);
    const isRaisingGpa = /(?:ارفع|أرفع|raise|increase|improve|تحسين|رفع|وصلت|أوصل)/i.test(lower);

    if (isRaisingGpa && (targetGpaMatch || explicitGpaNumber)) {
      const targetGpa = targetGpaMatch ? Number(targetGpaMatch[1]) : Number(explicitGpaNumber![1]);
      const targetAnalysis = academicCalculator.calculateRequiredPointsForTarget(
        context.transcript,
        targetGpa,
        15
      );

      return {
        success: true,
        intent: 'calculate_what_if_gpa',
        provenance: 'calculated_scenario',
        messageEn: targetAnalysis.explanationEn,
        messageAr: targetAnalysis.explanationAr,
        actionExecuted: `Target GPA Analysis (${targetGpa.toFixed(2)})`,
        actionBadge: { label: `Target: ${targetGpa.toFixed(2)}`, icon: 'check' },
        suggestedPrompts: isArabic
          ? ['احسبها لو جبت B+', 'كم معدلي الحالي؟', 'كم باقي لي عالتخرج؟']
          : ['What if I get a B+?', 'What is my current GPA?', 'How many credits to graduate?'],
      };
    }

    // 2. What-If Scenario with explicit letter grades
    const letterGradeMatches = [...normalized.matchAll(/\b([A-Da-d][+]?|[Ff])\b/g)].map((m) => m[1].toUpperCase());
    const arabicGradeMatches = [...normalized.matchAll(/(?:^|[\s،,:(])(أ\+|أ|ب\+|ب|ج\+|ج|د\+|د|هـ|ه|راسب|ممتاز مرتفع|ممتاز|جيد جداً مرتفع|جيد جدا مرتفع|جيد جدا|جيد مرتفع|جيد|مقبول مرتفع|مقبول)(?=$|[\s،,.)?!؟])/g)].map((m) => m[1]);
    const allMentionedGrades = [...letterGradeMatches, ...arabicGradeMatches];

    const isWhatIf = /(?:لو جبت|لو اجيب|وجبت|احسبها لو|احسب.*معدل|إذا نزلت|اذا نزلت|لو نزلت|نزلت.*وجبت|إذا أخذت|اذا اخذت|لو أخذت|لو اخذت|what if|if i get|if i take|what would be my gpa|تتوقع كم يصير|كم يصير معدلي|درجات متوقعة|احسبها)/i.test(lower);

    if (allMentionedGrades.length > 0 && isWhatIf) {
      const targetCourse = effectiveCourseCode || this.memory.activeCourseCode;
      let targetCredits = 3;
      if (targetCourse) {
        const found = academicRagKnowledge.getCourseByCode(targetCourse);
        if (found) targetCredits = found.credits;
      }

      // Detect if user specifies multiple courses e.g. "في مادتين" (2 courses) or "3 مواد"
      let courseCount = allMentionedGrades.length;
      if (/مادتين|مقررين|two courses|2 courses/i.test(normalized)) {
        courseCount = Math.max(courseCount, 2);
      } else if (/ثلاث مواد|3 مواد|three courses|3 courses/i.test(normalized)) {
        courseCount = Math.max(courseCount, 3);
      }

      const scenarios: HypotheticalCourseGrade[] = [];
      for (let i = 0; i < courseCount; i++) {
        const grade = allMentionedGrades[i] || allMentionedGrades[0];
        scenarios.push({
          courseCode: i === 0 && targetCourse ? targetCourse : undefined,
          credits: targetCredits,
          targetGrade: grade,
        });
      }

      const whatIfResult = academicCalculator.calculateWhatIfGpa(context.transcript, scenarios);
      this.memory.lastGpaCalculation = whatIfResult;
      this.memory.activeWhatIfScenario = scenarios;

      const sign = whatIfResult.deltaGpa >= 0 ? `+${whatIfResult.deltaGpa.toFixed(2)}` : whatIfResult.deltaGpa.toFixed(2);
      const badgeText = `GPA: ${whatIfResult.projectedGpa.toFixed(2)} (${sign})`;

      // Check if this was a multi-part query also asking about remaining hours
      let extraProgressEn = '';
      let extraProgressAr = '';
      if (/ساعاتي المتبقية|كم باقي لي|المواد المتبقية|ساعات متبقية|remaining credits|credits to graduate/i.test(normalized)) {
        const plan = academicRagKnowledge.getStudyPlanByMajor(context.currentUser?.department || 'AI');
        if (plan) {
          const audit = academicCalculator.auditDegreeProgress(context.transcript, plan);
          extraProgressEn = `\n\n• **Degree Progress**: You have completed ${audit.completedCredits} of ${audit.totalRequiredCredits} credit hours (${audit.completionPercentage}% completed), with **${audit.remainingCredits} credits remaining**.`;
          extraProgressAr = `\n\n• **المسار الدراسي**: أنجزت ${audit.completedCredits} من أصل ${audit.totalRequiredCredits} ساعة معتمدة (${audit.completionPercentage}%)، ويتبقى لك **${audit.remainingCredits} ساعة معتمدة** للتخرج.`;
        }
      }

      return {
        success: true,
        intent: 'calculate_what_if_gpa',
        provenance: 'calculated_scenario',
        messageEn: whatIfResult.summaryEn + extraProgressEn,
        messageAr: whatIfResult.summaryAr + extraProgressAr,
        actionExecuted: `Projected GPA: ${whatIfResult.projectedGpa.toFixed(2)}`,
        actionBadge: { label: badgeText, icon: 'check' },
        suggestedPrompts: isArabic
          ? ['كم باقي لي عالتخرج؟', 'تناسب جدولي؟', 'كيف أرفع معدلي إلى 3.75؟']
          : ['How many credits to graduate?', 'Does it fit my schedule?', 'How to reach 3.75 GPA?'],
      };
    }

    // 3. Academic Warning & Probation Query
    if (/(إنذار|انذار|تحذير|probation|warning|risk)/i.test(lower)) {
      const base = academicCalculator.getTranscriptBaseMetrics(context.transcript);
      const isWarned = base.cumulativeGpa < 2.0;

      const msgEn = isWarned
        ? `Academic Warning Notice: Your Cumulative GPA is ${base.cumulativeGpa.toFixed(2)} (below 2.00). In this portal that means a maximum load of 11 credit hours per term. I recommend meeting with your academic advisor to plan repeating prior courses.`
        : `Good Standing: Your Cumulative GPA is ${base.cumulativeGpa.toFixed(2)} (above the 2.00 threshold). You are in Good Academic Standing and not at risk of academic warning. Maximum allowed course load: 18 credit hours.`;

      const msgAr = isWarned
        ? `تنبيه الإنذار الأكاديمي: معدلك التراكمي الحالي ${base.cumulativeGpa.toFixed(2)} (أقل من 2.00). وفي هذه البوابة يعني ذلك أن الحد الأقصى للتسجيل 11 ساعة معتمدة في الفصل. يُنصح بمراجعة المرشد الأكاديمي لإعادة المقررات لتحسين المعدل.`
        : `الوضع الأكاديمي سليم: معدلك التراكمي الحالي ${base.cumulativeGpa.toFixed(2)} (أعلى من 2.00). أنت في وضع أكاديمي جيد ولا يوجد إنذار أكاديمي على سجلك. الحد الأقصى المسموح به للتسجيل: 18 ساعة معتمدة.`;

      return {
        success: true,
        intent: 'check_gpa',
        provenance: 'official_bylaw',
        messageEn: msgEn,
        messageAr: msgAr,
        actionExecuted: 'Checked Academic Standing',
        actionBadge: { label: isWarned ? 'Academic Warning' : 'Good Standing', icon: isWarned ? 'alert' : 'check' },
      };
    }

    // 4. Honors Query
    if (/(مرتبة الشرف|مرتبة شرف|شرف|honors)/i.test(lower)) {
      const base = academicCalculator.getTranscriptBaseMetrics(context.transcript);
      const isFirst = base.cumulativeGpa >= 3.75;
      const isSecond = base.cumulativeGpa >= 3.50 && base.cumulativeGpa < 3.75;

      const standingEn = isFirst ? 'First Honors (First Class)' : (isSecond ? 'Second Honors (Second Class)' : 'Good Standing');
      const standingAr = isFirst ? 'مرتبة الشرف الأولى' : (isSecond ? 'مرتبة الشرف الثانية' : 'وضع أكاديمي اعتيادي');

      const msgEn = `Honors Evaluation: Under Prince Mugrin University bylaws, First Honors requires a Cumulative GPA ≥ 3.75, and Second Honors requires 3.50 ≤ GPA < 3.75 upon graduation without prior course failures. Your current Cumulative GPA is ${base.cumulativeGpa.toFixed(2)} (${standingEn}).`;
      const msgAr = `تقييم مرتبة الشرف: بموجب لوائح جامعة الأمير مقرن، تُمنح مرتبة الشرف الأولى للمعدل التراكمي ≥ 3.75، ومرتبة الشرف الثانية للمعدل بين 3.50 و 3.74 عند التخرج دون رسوب سابق. معدلك التراكمي الحالي هو ${base.cumulativeGpa.toFixed(2)} (${standingAr}).`;

      return {
        success: true,
        intent: 'check_gpa',
        provenance: 'official_bylaw',
        messageEn: msgEn,
        messageAr: msgAr,
        actionExecuted: 'Checked Honors Eligibility',
        actionBadge: { label: standingEn, icon: 'check' },
      };
    }

    // 5. Ambiguous query with no numbers: provide clarifying guidance
    if (raw.trim() === 'احسبلي' || raw.trim() === 'احسب' || raw.trim() === 'احسب لي' || lower === 'calculate' || lower === 'calculate gpa') {
      const msgEn = 'I would be glad to calculate your GPA! To give you an exact mathematical projection, would you like to:\n1. Run a What-If scenario? (e.g. "What if I get a B+ in AI 418?")\n2. Calculate required grades for a target GPA? (e.g. "How to raise my GPA to 3.50?")\n3. Check your current cumulative GPA and earned credits?';
      const msgAr = 'يسعدني مساعدتك في حساب معدلك بدقة! تفضل بتحديد رغبتك:\n1. حساب معدل افتراضي (What-If): مثلاً "احسبها لو جبت B+ في مادة AI 418"\n2. معرفة الدرجات المطلوبة لمعدل مستهدف: مثلاً "كيف أرفع معدلي إلى 3.50؟"\n3. معرفة معدلك التراكمي الحالي وساعاتك المنجزة.';

      return {
        success: true,
        intent: 'calculate_what_if_gpa',
        provenance: 'general',
        messageEn: msgEn,
        messageAr: msgAr,
        suggestedPrompts: isArabic
          ? ['احسبها لو جبت B+', 'كيف أرفع معدلي إلى 3.50؟', 'كم معدلي الحالي؟']
          : ['What if I get a B+?', 'How to raise my GPA to 3.50?', 'What is my current GPA?'],
      };
    }

    // 6. Base Cumulative GPA Inquiry
    const base = academicCalculator.getTranscriptBaseMetrics(context.transcript);
    if (context.setIsTranscriptModalOpen) {
      context.setIsTranscriptModalOpen(true);
    }

    const msgEn = `Your official Cumulative GPA is **${base.cumulativeGpa.toFixed(2)}** based on **${base.totalEarnedCredits}** earned credits (**${base.standing}**). Your maximum allowed course registration load is **${base.cumulativeGpa < 2.0 ? '11' : '18'}** credit hours.`;
    const msgAr = `معدلك التراكمي الرسمي هو **${base.cumulativeGpa.toFixed(2)}** بناءً على **${base.totalEarnedCredits}** ساعة معتمدة منجزة (**${base.standing === 'Good Standing' ? 'وضع أكاديمي جيد' : 'إنذار أكاديمي'}**). الحد الأقصى المسموح به للتسجيل: **${base.cumulativeGpa < 2.0 ? '11' : '18'}** ساعة معتمدة.`;

    return {
      success: true,
      intent: 'check_gpa',
      provenance: 'verified_sis',
      messageEn: msgEn,
      messageAr: msgAr,
      actionExecuted: `Cumulative GPA: ${base.cumulativeGpa.toFixed(2)}`,
      actionBadge: { label: `GPA: ${base.cumulativeGpa.toFixed(2)}`, icon: 'info' },
      suggestedPrompts: isArabic
        ? ['احسبها لو جبت B+', 'كم باقي لي عالتخرج؟', 'تتوقع أقدر أتخرج الترم الجاي؟']
        : ['What if I get a B+?', 'How many credits to graduate?', 'Can I graduate next semester?'],
    };
  }

  private handleGraduationOrProgress(
    raw: string,
    context: VoiceAgentAppContext,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult {
    const plan = this.resolvePlan(context, studentMajor);

    if (!plan) {
      return {
        success: false,
        intent: 'audit_progress',
        messageEn: `Could not locate official study plan for ${studentMajor}.`,
        messageAr: `تعذر العثور على الخطة الدراسية الرسمية لتخصص ${studentMajor}.`,
        provenance: 'general',
      };
    }

    const audit = academicCalculator.auditDegreeProgress(context.transcript, plan);
    const timeline = academicCalculator.estimateGraduationTimeline(context.transcript, plan);
    this.memory.lastAuditResult = audit;

    const lower = raw.toLowerCase();
    const isAskingAboutNextTerm = /(الترم الجاي|الترم القادم|الفصل القادم|الفصل الجاي|next semester|next term)/i.test(lower);
    const isAskingAboutBottlenecks = /(مأخرتني|معطلتني|متطلبات معطلة|bottleneck|delaying)/i.test(lower);

    // Specific question: Can I graduate next semester?
    if (isAskingAboutNextTerm) {
      return {
        success: true,
        intent: 'estimate_graduation',
        provenance: 'verified_sis',
        messageEn: timeline.explanationEn,
        messageAr: timeline.explanationAr,
        actionExecuted: `Evaluated Graduation: ${timeline.canGraduateNextTerm ? 'Eligible' : 'Requires More Semesters'}`,
        actionBadge: {
          label: timeline.canGraduateNextTerm ? 'Next Term Grad Eligible' : `${timeline.minimumSemestersRemaining} Semesters Left`,
          icon: timeline.canGraduateNextTerm ? 'check' : 'info',
        },
        suggestedPrompts: isArabic
          ? ['وش المواد اللي مأخرتني؟', 'شيك لي على الخطة', 'احسبها لو جبت B+']
          : ['What are my bottleneck courses?', 'Audit full degree plan', 'What if I get a B+?'],
      };
    }

    // Specific question: Bottleneck courses
    if (isAskingAboutBottlenecks && audit.prerequisiteBottlenecks.length > 0) {
      const listEn = audit.prerequisiteBottlenecks
        .map((b) => `• **${b.courseCode}** (${b.title}): Unlocks **${b.unlocksCount}** subsequent courses (${b.unlockedCourses.join(', ')})`)
        .join('\n');
      const listAr = audit.prerequisiteBottlenecks
        .map((b) => `• **${b.courseCode}** (${b.title}): يفتح **${b.unlocksCount}** مقررات لاحقة (${b.unlockedCourses.join('، ')})`)
        .join('\n');

      const msgEn = `Prerequisite Bottleneck Analysis for ${plan.majorName}:\nThe following courses are critical pathways that unlock the largest number of future requirements:\n\n${listEn}\n\nPrioritizing these in your upcoming registration is strongly recommended to prevent graduation delays.`;
      const msgAr = `تحليل المقررات الحرجة (عنق الزجاجة) لتخصص ${plan.majorName}:\nالمقررات التالية تمثل مسارات حاسمة لفتح أكبر عدد من المواد اللاحقة في خطتك:\n\n${listAr}\n\nيُنصح بشدة بإعطائها الأولوية في التسجيل لتجنب تأخير مسيرة التخرج.`;

      return {
        success: true,
        intent: 'audit_progress',
        provenance: 'verified_sis',
        messageEn: msgEn,
        messageAr: msgAr,
        actionExecuted: `Identified ${audit.prerequisiteBottlenecks.length} Bottlenecks`,
        actionBadge: { label: `${audit.prerequisiteBottlenecks.length} Critical Bottlenecks`, icon: 'alert' },
        suggestedPrompts: isArabic
          ? ['هل توجد شعب مفتوحة لها؟', 'تناسب جدولي؟', 'كم باقي لي عالتخرج؟']
          : ['Are there open sections?', 'Does it fit my schedule?', 'How many credits left?'],
      };
    }

    // Comprehensive Degree Audit
    const msgEn = `${audit.summaryEn}\n\n• Minimum Academic Semesters Remaining: **${timeline.minimumSemestersRemaining}** (based on max regular load of ${timeline.maxLoadPerTerm} credits).\n• Eligibility to graduate next semester: **${timeline.canGraduateNextTerm ? 'Yes' : 'No (Remaining credits exceed semester ceiling)'}**.\n\nWould you like me to inspect specific remaining requirements or check course schedule compatibility?`;
    const msgAr = `${audit.summaryAr}\n\n• الحد الأدنى من الفصول الدراسية المتبقية: **${timeline.minimumSemestersRemaining}** فصول (بناءً على الحد الأقصى للتسجيل ${timeline.maxLoadPerTerm} ساعة).\n• إمكانية التخرج في الترم القادم: **${timeline.canGraduateNextTerm ? 'نعم' : 'لا (الساعات المتبقية تتجاوز سقف التسجيل الفصلي)'}**.\n\nهل ترغب في استعراض المتطلبات المتبقية بالتفصيل أو فحص ملاءمة المواد لجدولك؟`;

    return {
      success: true,
      intent: 'audit_progress',
      provenance: 'verified_sis',
      messageEn: msgEn,
      messageAr: msgAr,
      actionExecuted: `Audited ${plan.majorCode} Degree Plan`,
      actionBadge: { label: `${audit.remainingCredits} Cr Remaining (${audit.completionPercentage}%)`, icon: 'info' },
      suggestedPrompts: isArabic
        ? ['تتوقع أقدر أتخرج الترم الجاي؟', 'وش المواد اللي مأخرتني؟', 'احسبها لو جبت B+']
        : ['Can I graduate next semester?', 'What courses are delaying me?', 'What if I get a B+?'],
    };
  }


  private handleRecommendation(
    raw: string,
    context: VoiceAgentAppContext,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult {
    const recData = academicRagKnowledge.recommendCoursesForStudent(
      context.transcript,
      studentMajor,
      raw
    );

    const recs = recData.recommendedCourses;
    if (recs.length === 0) {
      return {
        success: true,
        intent: 'recommend_courses',
        messageEn: `Based on your academic record in ${studentMajor}, you are on track with your degree requirements. Check your Degree Study Plan tab for upcoming senior electives.`,
        messageAr: `بناءً على سجلك الأكاديمي في تخصص ${studentMajor}، فإن مسارك متقدم ومستوفٍ للمقررات الحالية. يمكنك الاطلاع على تبويب الخطة الدراسية لمقررات التخرج المتبقية.`,
        actionExecuted: 'Evaluated Degree Progress',
        actionBadge: { label: 'Degree Analysis', icon: 'check' },
      };
    }

    const topCourse = recs[0];
    this.setActiveCourse(topCourse.courseCode);

    const listEn = recs
      .map((r) => `• **${r.courseCode} (${r.title})** [${r.credits} Cr]: ${r.reasonEn}`)
      .join('\n');

    const listAr = recs
      .map((r) => `• **${r.courseCode} (${r.title})** [${r.credits} ساعات]: ${r.reasonAr}`)
      .join('\n');

    const messageEn = `Here are my academic recommendations tailored to your record (${recData.totalPassedCredits} passed credits, Level ${recData.currentLevelEstimated}):\n\n${listEn}\n\nWould you like me to check section times or download the syllabus for ${topCourse.courseCode}?`;
    const messageAr = `بناءً على تحليلي لسجلك الأكاديمي (${recData.totalPassedCredits} ساعة منجزة، المستوى ${recData.currentLevelEstimated})، أنصحك بالمقررات التالية المؤهلة في خطتك:\n\n${listAr}\n\nهل ترغب في فحص مواعيد الشعب أو تحميل التوصيف الأكاديمي لمقرر ${topCourse.courseCode}؟`;

    return {
      success: true,
      intent: 'recommend_courses',
      messageEn,
      messageAr,
      actionExecuted: `Recommended ${recs.length} courses`,
      actionBadge: { label: 'Course Recommendations', icon: 'check' },
      suggestedPrompts: isArabic
        ? [
            `تحميل توصيف ${topCourse.courseCode}`,
            `ما هي متطلبات ${topCourse.courseCode}؟`,
            `من يدرس مقرر ${topCourse.courseCode}؟`,
          ]
        : [
            `Download ${topCourse.courseCode} syllabus`,
            `What are prerequisites for ${topCourse.courseCode}?`,
            `Who teaches ${topCourse.courseCode}?`,
          ],
    };
  }

  private handlePrerequisites(
    _raw: string,
    courseCode: string | undefined,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult {
    const targetCode = courseCode || this.memory.activeCourseCode || 'AI 418';
    this.setActiveCourse(targetCode);

    const prereqData = academicRagKnowledge.getPrerequisites(targetCode, studentMajor);

    let messageEn = prereqData.explanationEn;
    let messageAr = prereqData.explanationAr;

    if (prereqData.backwardChain.length > 0) {
      const chainEn = prereqData.backwardChain
        .map((p) => `- ${p.code} (${p.title})${p.prereqs.length > 0 ? ` [Requires: ${p.prereqs.join(', ')}]` : ' [Foundation]'}`)
        .join('\n');
      messageEn += `\n\nPrerequisite Pathway:\n${chainEn}`;

      const chainAr = prereqData.backwardChain
        .map((p) => `- ${p.code} (${p.title})${p.prereqs.length > 0 ? ` [يتطلب: ${p.prereqs.join('، ')}]` : ' [مقرر تأسيسي]'}`)
        .join('\n');
      messageAr += `\n\nمسار المتطلبات التمهيدية:\n${chainAr}`;
    }

    return {
      success: true,
      intent: 'check_prerequisites',
      messageEn,
      messageAr,
      actionExecuted: `Prerequisites for ${targetCode}`,
      actionBadge: { label: `${targetCode} Prerequisites`, icon: 'info' },
      suggestedPrompts: isArabic
        ? [
            `من يدرس مقرر ${targetCode}؟`,
            `هل توجد شعب مفتوحة لـ ${targetCode}؟`,
            `تحميل توصيف ${targetCode}`,
          ]
        : [
            `Who teaches ${targetCode}?`,
            `Are there open sections for ${targetCode}?`,
            `Download ${targetCode} syllabus`,
          ],
    };
  }

  private handlePolicyOrOverride(
    _raw: string,
    courseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult {
    const targetCode = courseCode || this.memory.activeCourseCode || 'AI 418';
    this.setActiveCourse(targetCode);

    const course = academicRagKnowledge.getCourseByCode(targetCode);
    const crn = course?.sections[0]?.crn || '10842';

    // Retrieve the override procedure
    const guide = universityAssistanceService.getProcedureById('academic-exception');
    const draft = universityAssistanceService.generateCustomDraft(
      {
        type: 'COURSE_OVERRIDE_PETITION',
        courseCode: targetCode,
        crn,
        reason: 'graduating-senior',
      },
      context.currentUser
    );

    // Trigger Screen S4 override petition modal
    if (context.onOpenOverrideModal) {
      context.onOpenOverrideModal(targetCode, 'Capacity Override', crn);
    }

    const messageEn = `Capacity and prerequisite overrides are decided by the Department Chair. I have prepared your official petition draft for ${targetCode} (CRN ${crn}) and opened the Screen S4 form for you to review and submit.`;
    const messageAr = `يقرر رئيس القسم استثناءات السعة والمتطلبات السابقة. لقد قمت بصياغة خطاب الالتماس الرسمي لمقرر ${targetCode} (شعبة ${crn}) وفتح نموذج الشاشة S4 لمراجعته وتأكيد إرساله.`;

    return {
      success: true,
      intent: 'open_override',
      assistanceLevel: 'INTEGRATION',
      procedureGuide: guide,
      generatedDraft: draft,
      messageEn,
      messageAr,
      actionExecuted: `Opened S4 Override for ${targetCode}`,
      actionBadge: { label: `S4 Override: ${targetCode}`, icon: 'enroll' },
      suggestedPrompts: isArabic
        ? [`أين مكتب رئيس القسم؟`, `من يدرس مقرر ${targetCode}؟`, `عرض السجل الأكاديمي`]
        : [`Where is Department Chair office?`, `Who teaches ${targetCode}?`, `View transcript`],
    };
  }

  private handleSectionInquiry(
    _raw: string,
    courseCode: string | undefined,
    _context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult {
    const targetCode = courseCode || this.memory.activeCourseCode || 'AI 418';
    this.setActiveCourse(targetCode);

    const course = academicRagKnowledge.getCourseByCode(targetCode);
    if (!course || course.sections.length === 0) {
      return {
        success: true,
        intent: 'check_sections',
        messageEn: `There are currently no active sections scheduled for ${targetCode} this term. Would you like me to guide you through submitting an override petition?`,
        messageAr: `لا توجد شعب مطروحة حالياً لمقرر ${targetCode} في هذا الفصل. هل ترغب في تقديم طلب التماس استثناء؟`,
        actionExecuted: `Checked sections for ${targetCode}`,
        actionBadge: { label: `${targetCode} Sections`, icon: 'info' },
      };
    }

    const openSections = course.sections.filter((s) => s.status === 'open');

    const secListEn = course.sections
      .map(
        (s) =>
          `• **CRN ${s.crn}** (Sec ${s.section} - ${s.type}): ${s.days.join('')} ${s.startTime}-${s.endTime} | Room: ${s.room} | Instructor: ${s.instructor} | Status: **${s.status.toUpperCase()}**`
      )
      .join('\n');

    const secListAr = course.sections
      .map(
        (s) =>
          `• **شعبة ${s.section}** (CRN: ${s.crn} - ${s.type}): أيام ${s.days.join('')} من ${s.startTime} إلى ${s.endTime} | قاعة: ${s.room} | المدرس: ${s.instructor} | الحالة: **${s.status === 'open' ? 'متاحة للتسجيل' : 'مغلقة / ممتلئة'}**`
      )
      .join('\n');

    const allClosed = openSections.length === 0;
    const followUpNoteEn = allClosed
      ? 'All sections are currently full. Would you like me to open the override petition for you?'
      : `There ${openSections.length === 1 ? 'is' : 'are'} ${openSections.length} open section(s) available for registration.`;
    const followUpNoteAr = allClosed
      ? 'كافة الشعب مغلقة حالياً. هل ترغب في فتح نموذج الالتماس لتجاوز السعة؟'
      : `توجد ${openSections.length} شعبة متاحة للتسجيل حالياً.`;

    const messageEn = `For **${course.courseCode} (${course.courseName})**, here are the ${course.sections.length} scheduled sections:\n\n${secListEn}\n\n${followUpNoteEn}`;
    const messageAr = `بالنسبة لمقرر **${course.courseCode} (${course.courseNameAr || course.courseName})**، إليك تفاصيل الشعب المطروحة (${course.sections.length} شعب):\n\n${secListAr}\n\n${followUpNoteAr}`;

    return {
      success: true,
      intent: 'check_sections',
      messageEn,
      messageAr,
      actionExecuted: `Listed Sections for ${targetCode}`,
      actionBadge: { label: `${targetCode} (${openSections.length} Open)`, icon: 'info' },
      suggestedPrompts: isArabic
        ? [
            `طلب استثناء سعة شعبة`,
            `من يدرس مقرر ${targetCode}؟`,
            `تحميل توصيف ${targetCode}`,
          ]
        : [
            `Request capacity override`,
            `Who teaches ${targetCode}?`,
            `Download ${targetCode} syllabus`,
          ],
    };
  }

  private handleFacultyInquiry(
    raw: string,
    facultyParam: UpmFacultyMember | undefined,
    courseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult {
    const studentMajor = context.currentUser?.department || this.memory.activeMajor || 'AI';
    const targetCode = courseCode || this.memory.activeCourseCode;
    const grounded = academicRagKnowledge.searchFacultyGrounded(raw, {
      department: context.currentUser?.department,
      courseCode: targetCode,
      studentMajor,
    });

    // 0a. Handle Department Chair & Leadership Roles
    if (grounded.matchType === 'role' && grounded.roleCategory === 'chair') {
      if (grounded.status === 'found') {
        if (grounded.chairNameEn) {
          this.memory.activeProfessorName = grounded.chairNameEn;
        }
        return {
          success: true,
          intent: 'lookup_faculty',
          provenance: 'verified_sis',
          assistanceLevel: 'INTEGRATION',
          messageEn: grounded.messageEn,
          messageAr: grounded.messageAr,
          actionExecuted: `Department Chair: ${grounded.chairNameEn} (${grounded.departmentCode})`,
          actionBadge: { label: grounded.chairNameEn?.split(' ').slice(-1)[0] || 'Chair', icon: 'check' },
          suggestedPrompts: isArabic
            ? [`صيغ لي إيميل له`, `أين يقع مكتبه؟`, `متى ساعاته المكتبية؟`]
            : [`Draft an email to him`, `Where is his office?`, `When are his office hours?`],
        };
      } else {
        return {
          success: true,
          intent: 'lookup_faculty',
          provenance: 'verified_sis',
          assistanceLevel: 'INTEGRATION',
          messageEn: grounded.messageEn,
          messageAr: grounded.messageAr,
          actionExecuted: 'Department Chair: Unverified in University Records',
          actionBadge: { label: isArabic ? 'غير مدرج بالسجلات' : 'Unverified in Records', icon: 'info' },
          suggestedPrompts: isArabic
            ? [`أين تقع عمادة الكلية؟`, `من هو رئيس قسم هندسة البرمجيات؟`, `من هو المشرف الأكاديمي لقسم الذكاء الاصطناعي؟`]
            : [`Where is the deanship?`, `Who is SE department chair?`, `Who is AI department lead?`],
        };
      }
    }

    // 0b. Handle Campus Roles (Advisors, Lab Coordinators, Specialists)
    if (grounded.matchType === 'role' && (grounded.roleCategory === 'advisor' || grounded.roleCategory === 'lab_coordinator')) {
      const first = grounded.matches[0];
      if (first) {
        this.memory.activeProfessorName = first.nameEn;
      }
      return {
        success: true,
        intent: 'lookup_faculty',
        provenance: 'verified_sis',
        assistanceLevel: 'INTEGRATION',
        messageEn: grounded.messageEn,
        messageAr: grounded.messageAr,
        actionExecuted: first?.specialRoleEn || 'Campus Role',
        actionBadge: { label: isArabic ? 'دور معتمد' : 'Verified Role', icon: 'check' },
        suggestedPrompts: isArabic
          ? [`صيغ لي إيميل له`, `أين يقع مكتبه؟`]
          : [`Draft an email to him`, `Where is his office?`],
      };
    }

    // 0c. Handle Course Faculty Inquiry
    if (grounded.matchType === 'course') {
      if (grounded.status === 'found') {
        const top = grounded.matches[0];
        if (top) this.memory.activeProfessorName = top.nameEn;
        return {
          success: true,
          intent: 'lookup_faculty',
          provenance: 'verified_sis',
          assistanceLevel: 'INTEGRATION',
          messageEn: grounded.messageEn,
          messageAr: grounded.messageAr,
          actionExecuted: `Instructors for ${targetCode || 'Course'}`,
          actionBadge: { label: isArabic ? 'مدرس المادة' : 'Course Faculty', icon: 'info' },
          suggestedPrompts: isArabic
            ? [`صيغ لي إيميل رسمي له`, `متى ساعاته المكتبية؟`]
            : [`Draft an email to him`, `When are his office hours?`],
        };
      } else {
        return {
          success: false,
          intent: 'lookup_faculty',
          provenance: 'verified_sis',
          assistanceLevel: 'INTEGRATION',
          messageEn: grounded.messageEn,
          messageAr: grounded.messageAr,
          actionExecuted: `Faculty not found for ${targetCode || 'course'}`,
          actionBadge: { label: isArabic ? 'مدرس غير مسجل' : 'Unassigned Instructor', icon: 'info' },
        };
      }
    }

    // 0d. Handle Department Faculty List Inquiry
    if (grounded.matchType === 'department') {
      if (grounded.status === 'found') {
        return {
          success: true,
          intent: 'lookup_faculty',
          provenance: 'verified_sis',
          assistanceLevel: 'INTEGRATION',
          messageEn: grounded.messageEn,
          messageAr: grounded.messageAr,
          actionExecuted: 'Department Faculty Lookup',
          actionBadge: { label: isArabic ? 'أعضاء القسم' : 'Dept Faculty', icon: 'info' },
        };
      } else {
        return {
          success: false,
          intent: 'lookup_faculty',
          provenance: 'verified_sis',
          assistanceLevel: 'INTEGRATION',
          messageEn: grounded.messageEn,
          messageAr: grounded.messageAr,
          actionExecuted: 'Department Faculty: Unlisted',
          actionBadge: { label: isArabic ? 'غير مسجل' : 'Not Listed', icon: 'info' },
        };
      }
    }

    // 0e. Person Inquiry: Handle Not Found / Unlisted
    if (grounded.status === 'not_found' && !facultyParam) {
      return {
        success: false,
        intent: 'lookup_faculty',
        provenance: 'verified_sis',
        assistanceLevel: 'INTEGRATION',
        messageEn: grounded.messageEn,
        messageAr: grounded.messageAr,
        actionExecuted: 'Faculty not found',
        actionBadge: { label: isArabic ? 'غير مسجل بالدليل' : 'Not Listed', icon: 'info' },
      };
    }

    const faculty =
      facultyParam ||
      (grounded.status === 'found' && grounded.matches.length > 0
        ? UPM_ALL_INSTRUCTORS.find((f) => f.id === grounded.matches[0].id || f.nameEn.toLowerCase() === grounded.matches[0].nameEn.toLowerCase())
        : undefined) ||
      this.resolveProfessor(raw, targetCode);

    if (!faculty) {
      return {
        success: false,
        intent: 'lookup_faculty',
        provenance: 'verified_sis',
        assistanceLevel: 'INTEGRATION',
        messageEn: grounded.messageEn,
        messageAr: grounded.messageAr,
        actionExecuted: 'Faculty not found',
        actionBadge: { label: isArabic ? 'غير مسجل بالدليل' : 'Not Listed', icon: 'info' },
      };
    }

    this.setActiveProfessor(faculty);
    const isVerified = faculty.isOfficeVerified !== false && faculty.officeLocation !== 'UNVERIFIED';

    // 1. Check if user wants an email prepared
    const wantsEmail = /email|message|write to|contact|send.*email|draft.*email|إيميل|بريد|مراسلة|خطاب|ارسل|أراسله|اراسله/i.test(raw);
    if (wantsEmail) {
      const draft = universityAssistanceService.generateCustomDraft(
        {
          type: 'PROFESSOR_EMAIL',
          courseCode: targetCode || faculty.coursesTaught[0] || 'AI 418',
          crn: '10842',
          professorName: faculty.nameEn,
          reason: 'academic-inquiry',
        },
        context.currentUser
      );

      const messageEn = `I have drafted a formal academic email to **${faculty.nameEn}** (${faculty.email}) regarding **${targetCode || faculty.coursesTaught[0] || 'your academic inquiry'}**. You can review the draft below or copy it to student Outlook.`;
      const messageAr = `لقد قمت بصياغة بريد أكاديمي رسمي موجه إلى **${faculty.nameAr}** (${faculty.email}) بخصوص **${targetCode || faculty.coursesTaught[0] || 'استفسارك الأكاديمي'}**. يمكنك مراجعة نص الخطاب أو نسخه إلى البريد الجامعي.`;

      return {
        success: true,
        intent: 'draft_academic_request',
        assistanceLevel: 'ASSISTANCE',
        generatedDraft: draft,
        portalUrl: draft.officialPortalUrl,
        messageEn,
        messageAr,
        actionExecuted: `Drafted Email to ${faculty.nameEn}`,
        actionBadge: { label: 'Email Draft Ready', icon: 'check' },
        suggestedPrompts: isArabic
          ? [`متى ساعاته المكتبية؟`, `أين مكتبه؟`]
          : [`When are his office hours?`, `Where is his office?`],
      };
    }

    // 2. Check if user specifically asked for Office Location
    const asksLocation = /office location|where is.*office|where can i find|office number|which building|which room|where is he located|where to find|أين.*مكتب|مقر.*مكتب|وين مكتبه|وين مكانه|وين ألقاه|وين القاه|أي مبنى|اي مبنى|رقم المكتب|مكان المكتب/i.test(raw);
    if (asksLocation) {
      if (!isVerified) {
        const messageEn = `**${faculty.nameEn}** is an instructor in the **${faculty.department}** Department at Prince Mugrin University. However, his private office room number and hours are currently unverified in the public directory. For his official office location, please consult the course syllabus on D2L or visit the Department administration in Building B.`;
        const messageAr = `**${faculty.nameAr}** هو عضو هيئة تدريس في قسم **${faculty.department}** بجامعة الأمير مقرن. نود الإحاطة بأن رقم مكتبه وساعاته المكتبية غير مسجلة حالياً في الدليل العام للجامعة. يمكنك مراجعة توصيف المقرر عبر منصة D2L أو مراجعة سكرتارية القسم في مبنى B.`;

        return {
          success: true,
          intent: 'lookup_faculty',
          assistanceLevel: 'INTEGRATION',
          messageEn,
          messageAr,
          actionExecuted: `Located: ${faculty.nameEn} (Office Unverified)`,
          actionBadge: { label: isArabic ? 'مكتب غير معتمد' : 'Office Unverified', icon: 'info' },
          suggestedPrompts: isArabic
            ? [`متى ساعاته المكتبية؟`, `صيغ لي بريد إلكتروني له`]
            : [`When are his office hours?`, `Draft an email to him`],
        };
      }

      const messageEn = `**${faculty.nameEn}**'s office is located in **${faculty.officeLocation}** (${faculty.titleEn}). His posted office hours are **${faculty.officeHoursEn}**. Official email: ${faculty.email}.`;
      const messageAr = `مقر مكتب **${faculty.nameAr}** يقع في **${faculty.officeLocation}** (${faculty.titleAr}). الساعات المكتبية المعلنة: **${faculty.officeHoursAr}**. البريد الجامعي: ${faculty.email}.`;

      return {
        success: true,
        intent: 'lookup_faculty',
        assistanceLevel: 'INTEGRATION',
        messageEn,
        messageAr,
        actionExecuted: `Located Office: ${faculty.officeLocation}`,
        actionBadge: { label: faculty.officeLocation, icon: 'info' },
        suggestedPrompts: isArabic
          ? [`متى ساعاته المكتبية؟`, `صيغ لي بريد إلكتروني له`]
          : [`When are his office hours?`, `Draft an email to him`],
      };
    }

    // 3. Check if user specifically asked for Office Hours
    const asksHours = /office hours|hours|when can i meet|when can i see|when is he available|available time|ساعات.*مكتبية|ساعاته|متى.*أقابله|متى.*اقابله|متى.*أشوفه|أوقات.*مكتب|أوقاته|متى.*موجود/i.test(raw);
    if (asksHours) {
      if (!isVerified) {
        const messageEn = `Official posted office hours for **${faculty.nameEn}** (${faculty.department}) are currently unverified in the public directory. Please consult the course syllabus on D2L or contact the instructor via email at ${faculty.email}.`;
        const messageAr = `الساعات المكتبية المعتمدة لـ **${faculty.nameAr}** (قسم ${faculty.department}) غير مدرجة في الدليل العام. يرجى مراجعة توصيف المقرر في D2L أو مراسلته عبر البريد: ${faculty.email}.`;

        return {
          success: true,
          intent: 'lookup_faculty',
          assistanceLevel: 'INTEGRATION',
          messageEn,
          messageAr,
          actionExecuted: `Office Hours Unverified: ${faculty.nameEn}`,
          actionBadge: { label: isArabic ? 'ساعات غير مدرجة' : 'Hours Unverified', icon: 'info' },
          suggestedPrompts: isArabic
            ? [`أين مكتبه؟`, `صيغ لي بريد إلكتروني له`]
            : [`Where is his office?`, `Draft an email to him`],
        };
      }

      const messageEn = `The official office hours for **${faculty.nameEn}** are **${faculty.officeHoursEn}** in **${faculty.officeLocation}**. Official email: ${faculty.email}.`;
      const messageAr = `الساعات المكتبية المعتمدة لـ **${faculty.nameAr}** هي: **${faculty.officeHoursAr}** (مقر المكتب: ${faculty.officeLocation}). البريد الجامعي: ${faculty.email}.`;

      return {
        success: true,
        intent: 'lookup_faculty',
        assistanceLevel: 'INTEGRATION',
        messageEn,
        messageAr,
        actionExecuted: `Office Hours: ${faculty.officeHoursEn}`,
        actionBadge: { label: 'Office Hours', icon: 'info' },
        suggestedPrompts: isArabic
          ? [`أين مكتبه؟`, `صيغ لي بريد إلكتروني له`]
          : [`Where is his office?`, `Draft an email to him`],
      };
    }

    // 4. Check if user asked Who Teaches the course
    const asksWhoTeaches = /who teaches|who is teaching|who is the instructor|who is the professor|who gives|من يدرس|مين يدرس|من المدرس|مين المدرس|من الدكتور|مين الدكتور|مين يعطيها|من يعطيها|مدرس المادة/i.test(raw);
    if (asksWhoTeaches) {
      const activeCode = targetCode || faculty.coursesTaught[0] || 'the course';
      if (!isVerified) {
        const messageEn = `**${faculty.nameEn}** (${faculty.titleEn}, ${faculty.department}) teaches **${activeCode}**. Official email: ${faculty.email}. Note: Specific office room number is unverified in the public directory; check syllabus on D2L.`;
        const messageAr = `يتولى تدريس مقرر **${activeCode}** الأستاذ **${faculty.nameAr}** (${faculty.titleAr}، قسم ${faculty.department}). البريد الجامعي: ${faculty.email}. ملاحظة: رقم مكتبه غير مسجل في الدليل العام ويمكن مراجعته في D2L.`;

        return {
          success: true,
          intent: 'lookup_faculty',
          assistanceLevel: 'INTEGRATION',
          messageEn,
          messageAr,
          actionExecuted: `Instructor: ${faculty.nameEn}`,
          actionBadge: { label: faculty.nameEn.split(' ').slice(-1)[0] || 'Instructor', icon: 'info' },
          suggestedPrompts: isArabic
            ? [`صيغ لي إيميل رسمي له`, `متى ساعاته المكتبية؟`]
            : [`Draft an email to him`, `When are his office hours?`],
        };
      }

      const messageEn = `**${faculty.nameEn}** (${faculty.titleEn}) teaches **${activeCode}**. Office: ${faculty.officeLocation}. Office hours: ${faculty.officeHoursEn}. Official email: ${faculty.email}.`;
      const messageAr = `يتولى تدريس مقرر **${activeCode}** الأستاذ **${faculty.nameAr}** (${faculty.titleAr}). مقر المكتب: ${faculty.officeLocation}. الساعات المكتبية: ${faculty.officeHoursAr}. البريد الجامعي: ${faculty.email}.`;

      return {
        success: true,
        intent: 'lookup_faculty',
        assistanceLevel: 'INTEGRATION',
        messageEn,
        messageAr,
        actionExecuted: `Instructor: ${faculty.nameEn}`,
        actionBadge: { label: faculty.nameEn.split(' ').slice(-1)[0] || 'Instructor', icon: 'info' },
        suggestedPrompts: isArabic
          ? [`أين يقع مكتبه؟`, `متى ساعاته المكتبية؟`, `صيغ لي إيميل رسمي له`]
          : [`Where is his office?`, `When are his office hours?`, `Draft an email to him`],
      };
    }

    // 5. General Faculty Directory Card
    if (!isVerified) {
      const coursesStr = faculty.coursesTaught.length > 0 ? faculty.coursesTaught.join(', ') : 'N/A';
      const coursesStrAr = faculty.coursesTaught.length > 0 ? faculty.coursesTaught.join('، ') : 'غير محدد';
      const messageEn = `**${faculty.nameEn}** (${faculty.titleEn}) is an instructor in the **${faculty.department}** Department at Prince Mugrin University. Official email: **${faculty.email}**. Courses: ${coursesStr}. Note: Office location is unverified in public directory; please refer to D2L or the department office in Building B.`;
      const messageAr = `**${faculty.nameAr}** (${faculty.titleAr}) - عضو هيئة تدريس في قسم **${faculty.department}** بجامعة الأمير مقرن. البريد الجامعي: **${faculty.email}**. المقررات: ${coursesStrAr}. ملاحظة: مقر المكتب غير مدرج بالدليل العام ويمكن مراجعته في D2L أو إدارة القسم بمبنى B.`;

      return {
        success: true,
        intent: 'lookup_faculty',
        assistanceLevel: 'INTEGRATION',
        messageEn,
        messageAr,
        actionExecuted: `Faculty Lookup: ${faculty.nameEn} (Office Unverified)`,
        actionBadge: { label: isArabic ? 'مكتب غير معتمد' : 'Office Unverified', icon: 'info' },
        suggestedPrompts: isArabic
          ? [`صيغ لي إيميل رسمي له`, `متى ساعاته المكتبية؟`]
          : [`Draft an email to him`, `When are his office hours?`],
      };
    }

    const messageEn = `**${faculty.nameEn}** (${faculty.titleEn}) is located in Office **${faculty.officeLocation}**. Office hours: **${faculty.officeHoursEn}**. Official email: **${faculty.email}**. Courses taught: ${faculty.coursesTaught.join(', ')}.`;
    const messageAr = `**${faculty.nameAr}** (${faculty.titleAr}) - مقر المكتب: **${faculty.officeLocation}**. الساعات المكتبية: **${faculty.officeHoursAr}**. البريد الجامعي: **${faculty.email}**. المقررات التي يدرسها: ${faculty.coursesTaught.join('، ')}.`;

    return {
      success: true,
      intent: 'lookup_faculty',
      assistanceLevel: 'INTEGRATION',
      messageEn,
      messageAr,
      actionExecuted: `Faculty Lookup: ${faculty.nameEn}`,
      actionBadge: { label: faculty.nameEn.split(' ').slice(-1)[0] || 'Faculty', icon: 'info' },
      suggestedPrompts: isArabic
        ? [`أين مكتبه؟`, `متى ساعاته المكتبية؟`, `صيغ لي إيميل رسمي له`]
        : [`Where is his office?`, `When are his office hours?`, `Draft an email to him`],
    };
  }

  private handleCampusLocation(
    loc: UpmCampusLocation,
    isArabic: boolean
  ): VoiceActionResult {
    const roomStr = loc.roomNumber ? ` (Room: **${loc.roomNumber}**)` : '';
    const roomStrAr = loc.roomNumber ? ` (مكتب/قاعة: **${loc.roomNumber}**)` : '';
    const hoursStr = loc.hoursEn ? `\nOperating Hours: ${loc.hoursEn}` : '';
    const hoursStrAr = loc.hoursAr ? `\nأوقات العمل: ${loc.hoursAr}` : '';

    // Locations and hours come from the app's built-in directory; the project has no official campus map to check them against.
    const unverifiedEn = "\n\nNote: these location details come from this app's built-in directory and haven't been checked against an official campus map.";
    const unverifiedAr = '\n\nملاحظة: تفاصيل الموقع هذه من دليل التطبيق الداخلي ولم يتم التحقق منها مقابل خريطة رسمية للحرم.';
    const messageEn = `**${loc.nameEn}** is listed in **${loc.building}**, **${loc.floor}**${roomStr}.\nDescription: ${loc.descriptionEn}${hoursStr}${unverifiedEn}`;
    const messageAr = `مقر **${loc.nameAr}** مسجل في **${loc.building}**، **${loc.floor}**${roomStrAr}.\nالوصف: ${loc.descriptionAr}${hoursStrAr}${unverifiedAr}`;

    return {
      success: true,
      intent: 'lookup_campus_location',
      assistanceLevel: 'INTEGRATION',
      messageEn,
      messageAr,
      actionExecuted: `Located: ${loc.nameEn}${loc.roomNumber ? ` (${loc.roomNumber})` : ''}`,
      actionBadge: { label: `${loc.building} ${loc.roomNumber || ''}`.trim(), icon: 'info' },
      suggestedPrompts: isArabic
        ? [`أين مكتب التسجيل والقبول؟`, `أين عمادة شؤون الطلاب؟`, `أين العيادة الطبية؟`]
        : [`Where is the registrar?`, `Where is student affairs?`, `Where is the clinic?`],
    };
  }

  private handlePlanRelationship(
    _raw: string,
    courseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult {
    const targetCode = courseCode || this.memory.activeCourseCode || 'AI 418';
    this.setActiveCourse(targetCode);

    const studentMajor = context.currentUser?.department || this.memory.activeMajor || 'AI';
    const course = academicRagKnowledge.getCourseByCode(targetCode);
    const planInfo = course?.levelsInPlans.find((p) => p.majorCode.toUpperCase() === studentMajor.toUpperCase());

    if (planInfo) {
      const messageEn = `**${targetCode} (${course?.courseName})** is a **mandatory degree requirement** in your **${studentMajor}** study plan, scheduled for **Level ${planInfo.level}** (${course?.credits} credit hours). Prerequisites: ${course?.prerequisites.length ? course.prerequisites.join(', ') : 'None'}.`;
      const messageAr = `مقرر **${targetCode} (${course?.courseNameAr || course?.courseName})** هو **متطلب إجباري معتمد** في خطتك الدراسية لتخصص **${studentMajor}**، ومجدول في **المستوى ${planInfo.level}** (${course?.credits} ساعات معتمدة). المتطلبات السابقة: ${course?.prerequisites.length ? course.prerequisites.join('، ') : 'لا يوجد متطلب سابق'}.`;

      return {
        success: true,
        intent: 'check_plan_relationship',
        messageEn,
        messageAr,
        actionExecuted: `Plan Status: ${targetCode} (Level ${planInfo.level})`,
        actionBadge: { label: `${studentMajor} Level ${planInfo.level}`, icon: 'check' },
        suggestedPrompts: isArabic
          ? [`من يدرس مقرر ${targetCode}؟`, `هل توجد شعب مفتوحة؟`, `تحميل توصيف ${targetCode}`]
          : [`Who teaches ${targetCode}?`, `Are there open sections?`, `Download ${targetCode} syllabus`],
      };
    } else {
      const otherPlans = course?.levelsInPlans.map((p) => `${p.majorCode} (Level ${p.level})`).join(', ') || 'General Catalog';
      const messageEn = `**${targetCode}** is part of the official curriculum for **${otherPlans}**. It is not listed as a core requirement for your ${studentMajor} plan, but may be taken as a university elective or credit overload subject to advisor approval.`;
      const messageAr = `مقرر **${targetCode}** معتمد ضمن خطة **${otherPlans}**. ليس مقرراً إجبارياً في خطة ${studentMajor}، ولكن يمكنك تسجيله كمتطلب اختياري عام بموافقة المرشد الأكاديمي.`;

      return {
        success: true,
        intent: 'check_plan_relationship',
        messageEn,
        messageAr,
        actionExecuted: `Plan Status: ${targetCode}`,
        actionBadge: { label: 'Elective / Cross-Plan', icon: 'info' },
        suggestedPrompts: isArabic
          ? [`عرض الخطة الدراسية`, `تحميل توصيف ${targetCode}`, `من يدرس مقرر ${targetCode}؟`]
          : [`Show study plan`, `Download ${targetCode} syllabus`, `Who teaches ${targetCode}?`],
      };
    }
  }

  private handleStudyPlan(
    _raw: string,
    context: VoiceAgentAppContext,
    studentMajor: string,
    isArabic: boolean
  ): VoiceActionResult {
    const passedCredits = context.transcript?.totalCreditsEarned || 67;
    const gpa = context.transcript?.cumulativeGpa ? context.transcript.cumulativeGpa.toFixed(2) : '3.84';
    const totalRequired = 132;
    const remainingCredits = Math.max(0, totalRequired - passedCredits);

    const messageEn = `Your degree plan in ${studentMajor} requires 132 total credit hours. You have completed ${passedCredits} credits (GPA: ${gpa}), leaving approximately ${remainingCredits} credits to graduation across Levels 5-8.`;
    const messageAr = `تتطلب خطتك الدراسية في تخصص ${studentMajor} إجمالي 132 ساعة معتمدة. أنجزت منها ${passedCredits} ساعة بمعدل تراكمي ${gpa}، ومتبقي لك حوالي ${remainingCredits} ساعة موزعة على المستويات 5-8 حتى التخرج.`;

    if (context.setActiveTab) {
      context.setActiveTab('plan');
    }

    return {
      success: true,
      intent: 'navigate_tab',
      messageEn,
      messageAr,
      actionExecuted: 'Opened Study Plan View',
      actionBadge: { label: `${studentMajor} Degree Plan`, icon: 'navigate' },
      suggestedPrompts: isArabic
        ? ['ايش المواد المناسبة للتسجيل؟', 'تحميل الخطة الدراسية', 'عرض الجدول']
        : ['What courses should I take next?', 'Download study plan', 'Show schedule'],
    };
  }

  private async handleCourseInformation(
    _raw: string,
    courseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): Promise<VoiceActionResult> {
    const targetCode = courseCode || this.memory.activeCourseCode || 'AI 418';
    this.setActiveCourse(targetCode);

    const course = academicRagKnowledge.getCourseByCode(targetCode);

    if (!course) {
      return {
        success: false,
        intent: 'unknown',
        messageEn: `Course "${targetCode}" is not listed in Prince Mugrin University's current academic catalog. You can ask me to search for courses in AI, SE, CS, MATH, or other departments.`,
        messageAr: `المقرر "${targetCode}" غير مسجل في دليل مقررات جامعة الأمير مقرن الحالي. يمكنك سؤالي عن مقررات الذكاء الاصطناعي، البرمجيات، الحاسب، أو الرياضيات.`,
      };
    }

    const secCount = course.sections.length;
    const openSecCount = course.sections.filter((s) => s.status === 'open').length;
    const instructorNames = course.instructors.length > 0 ? course.instructors.join(', ') : 'Faculty Department';

    // Academic relationship to the active student's degree program
    const studentMajor = context.currentUser?.department || this.memory.activeMajor || 'AI';
    const isDirectMajorPlan = course.levelsInPlans.some((p) => p.majorCode.toUpperCase() === studentMajor.toUpperCase());
    const planInfo =
      course.levelsInPlans.length > 0
        ? course.levelsInPlans.map((p) => `${p.majorCode} (Level ${p.level})`).join(', ')
        : `${course.department} Curriculum`;

    let planContextEn = '';
    let planContextAr = '';
    if (!isDirectMajorPlan) {
      planContextEn = ` Note: This course is formally part of the ${planInfo} curriculum. While outside your mandatory ${studentMajor} core, it may be registered as a general university elective or cross-department study.`;
      planContextAr = ` تنبيه: هذا المقرر معتمد ضمن خطة (${planInfo}). ورغم أنه ليس إجبارياً في خطة ${studentMajor} الأساسية، يمكنك تسجيله كمتطلب اختياري عام أو لتطوير مهاراتك.`;
    }

    const messageEn = `${course.courseCode}: "${course.courseName}" (${course.credits} Cr, Dept: ${course.department}). Instructor(s): ${instructorNames}. Active sections: ${secCount} (${openSecCount} open for registration). Prerequisites: ${course.prerequisites.length > 0 ? course.prerequisites.join(', ') : 'None'}.${planContextEn}`;
    const messageAr = `${course.courseCode}: "${course.courseNameAr || course.courseName}" (${course.credits} ساعات، قسم: ${course.department}). المدرسون: ${instructorNames}. الشعب المطروحة: ${secCount} شعب (${openSecCount} شعبة متاحة للتسجيل). المتطلبات السابقة: ${course.prerequisites.length > 0 ? course.prerequisites.join('، ') : 'لا يوجد متطلب سابق'}.${planContextAr}`;

    return {
      success: true,
      intent: 'search_catalog',
      messageEn,
      messageAr,
      actionExecuted: `Retrieved details for ${course.courseCode}`,
      actionBadge: { label: course.courseCode, icon: 'info' },
      suggestedPrompts: isArabic
        ? [`تحميل توصيف ${course.courseCode}`, `ما هي متطلبات ${course.courseCode}؟`, `طلب استثناء سعة شعبة`]
        : [`Download ${course.courseCode} syllabus`, `What are prerequisites for ${course.courseCode}?`, `Request override`],
    };
  }

  private async handleDownloadInquiry(
    _raw: string,
    courseCode: string | undefined,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): Promise<VoiceActionResult> {
    const targetCode = courseCode || this.memory.activeCourseCode || 'AI 418';
    this.setActiveCourse(targetCode);

    const res = await academicMaterialsService.downloadCourseSyllabus(targetCode);

    if (res.success) {
      context.showToast(isArabic ? `تم تحميل توصيف ${targetCode}` : `Downloaded ${targetCode} syllabus`, 'success');
      return {
        success: true,
        intent: 'download_material',
        downloadedMaterial: res.material,
        messageEn: `I have downloaded the official accredited syllabus for ${targetCode} (${res.material.fileName}).`,
        messageAr: `تم تحميل التوصيف الأكاديمي المعتمد لمقرر ${targetCode} (${res.material.fileName}) بنجاح.`,
        actionExecuted: `Downloaded ${res.material.fileName}`,
        actionBadge: { label: res.material.fileName, icon: 'download' },
      };
    }

    return {
      success: false,
      intent: 'download_material',
      messageEn: `Could not locate syllabus for ${targetCode}.`,
      messageAr: `تعذر العثور على توصيف مقرر ${targetCode}.`,
    };
  }

  private handleSystemAction(
    raw: string,
    context: VoiceAgentAppContext,
    _isArabic: boolean
  ): VoiceActionResult | null {
    const lower = raw.toLowerCase();

    // Language Change
    if (/arabic|english|العربية|الإنجليزية|الانجليزية|لغة|عربي|إنجليزي|حول للعربي|حول للإنجليزي/i.test(lower)) {
      const nextLang = /arabic|العربية|عربي|للعربي/i.test(lower) ? 'ar' : 'en';
      context.setLanguage(nextLang);
      return {
        success: true,
        intent: 'change_language',
        messageEn: nextLang === 'en' ? 'Switched interface to English.' : 'تم تغيير الواجهة إلى اللغة العربية.',
        messageAr: nextLang === 'ar' ? 'تم تغيير الواجهة إلى اللغة العربية.' : 'Switched interface to English.',
        actionExecuted: `Language: ${nextLang.toUpperCase()}`,
        actionBadge: { label: nextLang === 'ar' ? 'العربية' : 'English', icon: 'info' },
      };
    }

    // Schedule Navigation
    if (/schedule|timetable|calendar|الجدول|جدولي/i.test(lower)) {
      if (context.setActiveTab) context.setActiveTab('schedule');
      return {
        success: true,
        intent: 'navigate_tab',
        messageEn: 'Here is your weekly schedule timetable.',
        messageAr: 'إليك جدول المحاضرات الأسبوعي الخاص بك.',
        actionExecuted: 'Opened Weekly Schedule',
        actionBadge: { label: 'Weekly Schedule', icon: 'navigate' },
      };
    }

    // Transcript
    if (/transcript|grades|gpa|السجل|معدلي|درجاتي/i.test(lower)) {
      if (context.setIsTranscriptModalOpen) context.setIsTranscriptModalOpen(true);
      const gpa = context.transcript?.cumulativeGpa.toFixed(2) || '3.84';
      const credits = context.transcript?.totalCreditsEarned || 67;
      return {
        success: true,
        intent: 'check_gpa',
        messageEn: `Your cumulative GPA is ${gpa} (Good Standing) with ${credits} credits earned. Official transcript modal is open.`,
        messageAr: `معدلك التراكمي هو ${gpa} (وضع أكاديمي ممتاز) مع ${credits} ساعة معتمدة منجزة. تم فتح كشف الدرجات الرسمي.`,
        actionExecuted: 'Opened Official Transcript',
        actionBadge: { label: `GPA: ${gpa}`, icon: 'info' },
      };
    }

    // Dark/Light Theme
    if (/dark mode|light mode|الوضع الداكن|الوضع الفاتح/i.test(lower)) {
      if (context.setDarkTheme) context.setDarkTheme((prev) => !prev);
      return {
        success: true,
        intent: 'toggle_theme',
        messageEn: 'Switched display theme.',
        messageAr: 'تم تبديل مظهر الواجهة.',
        actionExecuted: 'Toggled Theme',
        actionBadge: { label: 'Display Theme', icon: 'theme' },
      };
    }

    return null;
  }

  private handleSocialIntent(
    raw: string,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult | null {
    const text = raw.trim();
    const lower = text.toLowerCase();

    // Greeting
    if (
      /(^|\s)(مرحبا|مرحباً|أهلاً|اهلا|هلا|هاي|السلام عليكم|سلام عليكم|صباح الخير|مساء الخير|يا هلا|أهلاً زياد|اهلا زياد|هلا زياد|مرحبا زياد)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(hello|hi|hey|good morning|good afternoon|good evening|how are you|hey zaid|hi zaid)($|\b)/i.test(lower)
    ) {
      const studentName = context.currentUser?.name || (isArabic ? 'يا بطل' : 'there');
      return {
        success: true,
        intent: 'greeting',
        messageEn: `Hello ${context.currentUser?.name || 'there'}! I am Ziyad, your academic AI assistant for Prince Mugrin University. I can help recommend courses based on your transcript, explain prerequisites, help you prepare override petitions, and download syllabi. What can I do for you today?`,
        messageAr: `أهلاً بك ${studentName}! أنا زياد، المساعد الذكي لجامعة الأمير مقرن. يسعدني مساعدتك في اقتراح المقررات المناسبة لسجلك، شرح المتطلبات، إرشادك في استثناءات السعة، أو تحميل التوصيفات. كيف يمكنني خدمتك اليوم؟`,
        actionExecuted: 'Greeted Student',
        actionBadge: { label: isArabic ? 'تحية ترحيبية' : 'Greeting', icon: 'info' },
      };
    }

    // Identity / Capabilities
    if (
      /من أنت|من انت|عرف بنفسك|عرف عن نفسك|ما هو دورك|ما هي مهامك|ماذا تفعل|ماذا تعمل|ماذا تستطيع|ما هي قدراتك|من زياد/i.test(text) ||
      /who are you|what can you do|what is your role|introduce yourself|tell me about yourself|what are your capabilities/i.test(lower)
    ) {
      return {
        success: true,
        intent: 'identity_info',
        messageEn: `I am Ziyad, the academic assistant in this UPM portal. I work from your transcript, your study plan and this term's course sections:\n1. Academic Progression: Analyzing your transcript and study plans to recommend eligible courses.\n2. Prerequisite Intelligence: Explaining prerequisite dependencies and course relationships.\n3. University Procedures: Guiding you through bylaws (override petitions, registration limits, grade appeals) and drafting official academic letters.\n4. Educational Materials: Instant access and downloads for syllabi, slides, and learning outcomes across 40+ courses.`,
        messageAr: `أنا "زياد"، المساعد الأكاديمي في بوابة جامعة الأمير مقرن. أعمل من سجلك الأكاديمي وخطتك الدراسية وشعب هذا الفصل لمساعدتك في:\n1. التوجيه الأكاديمي: فحص سجلك وخطتك الدراسية واقتراح المقررات المؤهلة للتسجيل.\n2. شبكة المتطلبات: توضيح شروط ومسار المتطلبات السابقة للمقررات.\n3. اللوائح والأنظمة: شرح لائحة الدراسة (طلبات الاستثناء، حدود الساعات، التظلمات) وصياغة الخطابات الرسمية.\n4. المناهج والمصادر: الوصول المباشر وتحميل توصيفات المقررات والسلايدات لأكثر من 40 مادة.`,
        actionExecuted: 'Identity & Capabilities',
        actionBadge: { label: isArabic ? 'نبذة عن زياد' : 'About Ziyad', icon: 'info' },
      };
    }

    // Gratitude
    if (
      /(^|\s)(شكراً|شكرا|مشكور|يعطيك العافية|الله يعطيك العافية|جزاك الله خيراً|جزاك الله خير|تسلم|أشكرك|اشكرك|شكراً جزيلاً|شكرا جزيلا|ممتاز شكراً)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(thank you|thanks|thank you so much|appreciate it|great thanks|thanks a lot)($|\b)/i.test(lower)
    ) {
      const activeCtx = this.memory.activeCourseCode ? ` regarding ${this.memory.activeCourseCode}` : '';
      const activeCtxAr = this.memory.activeCourseCode ? ` بخصوص مقرر ${this.memory.activeCourseCode}` : '';
      return {
        success: true,
        intent: 'gratitude',
        messageEn: `You are very welcome! I am glad I could assist you${activeCtx}. I am always here to support your academic journey at Prince Mugrin University. Let me know if you need any other assistance!`,
        messageAr: `على الرحب والسعة دائماً! يسعدني دوماً تقديم المساعدة الأكاديمية${activeCtxAr}. أنا هنا لدعم مسيرتك في جامعة الأمير مقرن، تفضل بأي استفسار آخر في أي وقت!`,
        actionExecuted: 'Acknowledged Gratitude',
        actionBadge: { label: isArabic ? 'العفو' : 'Welcome', icon: 'info' },
      };
    }

    // Farewell
    if (
      /(^|\s)(مع السلامة|وداعاً|وداعا|باي|في أمان الله|إلى اللقاء|أراك لاحقاً)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(goodbye|bye|bye bye|see you later)($|\b)/i.test(lower)
    ) {
      return {
        success: true,
        intent: 'farewell',
        messageEn: 'Goodbye and take care! Wishing you every success in your studies. Press Alt+V or click my button whenever you need academic assistance.',
        messageAr: 'في أمان الله ورعايته! أتمنى لك فصلاً حافلاً بالتميز والدرجات العليا. يمكنك استدعائي في أي لحظة بالضغط على زر زياد أو الاختصار Alt+V.',
        actionExecuted: 'Said Farewell',
        actionBadge: { label: isArabic ? 'مع السلامة' : 'Goodbye', icon: 'info' },
      };
    }

    return null;
  }

  private handleSemanticRagFallback(
    raw: string,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): VoiceActionResult {
    // Only search procedures for matching keywords without overwriting active context
    const matchedProcs = academicRagKnowledge.searchProcedures(raw);

    if (matchedProcs.length > 0) {
      const proc = matchedProcs[0];
      const messageEn = `Regarding your inquiry on "${raw}": UPM policy on **${proc.titleEn}** states: ${proc.officialPolicyEn}. Next recommended step: ${proc.stepsEn[0]}.`;
      const messageAr = `بخصوص استفسارك حول "${raw}": تنص لائحة جامعة الأمير مقرن في **${proc.titleAr}** على: ${proc.officialPolicyAr}. الخطوة التالية الموصى بها: ${proc.stepsAr[0]}.`;

      return {
        success: true,
        intent: 'university_procedure_guide',
        procedureGuide: proc,
        messageEn,
        messageAr,
        actionExecuted: `Guided on ${proc.titleEn}`,
        actionBadge: { label: proc.category, icon: 'info' },
      };
    }

    // If query is specifically asking about university regulations not in local procedure guides (e.g. external transfer, postponement)
    const isUnfamiliarPolicy = /(تحويل خارجي|التحويل الخارجي|شروط التحويل|تأجيل الفصل|تاجيل الفصل|منحة|المنح الدراسية|external transfer|postpone semester|scholarship)/i.test(raw);
    if (isUnfamiliarPolicy) {
      const messageEn = `Regarding "${raw}": Detailed regulatory bylaws for this specific procedure are not currently published in the automated student assistant database. For official institutional requirements and accredited evaluation, please visit the **Deanship of Admissions & Registration**.`;
      const messageAr = `بخصوص استفسارك حول "${raw}": نود الإفادة بأن اللوائح والضوابط التفصيلية لهذا الإجراء غير مدرجة حالياً في الدليل الإلكتروني المعتمد للمرشد. للحصول على الإجراء والاشتراطات الرسمية المعتمدة، يرجى مراجعة **عمادة القبول والتسجيل**.`;

      return {
        success: true,
        intent: 'university_procedure_guide',
        provenance: 'official_bylaw',
        messageEn,
        messageAr,
        actionExecuted: 'Referred to Deanship of Admissions & Registration',
        actionBadge: { label: isArabic ? 'عمادة القبول والتسجيل' : 'Registrar Office', icon: 'info' },
      };
    }

    // Acknowledge ongoing context if available
    let contextHintEn = '';
    let contextHintAr = '';
    if (this.memory.activeCourseCode) {
      contextHintEn = ` (We are currently discussing **${this.memory.activeCourseCode}**).`;
      contextHintAr = ` (نحن نناقش حالياً مقرر **${this.memory.activeCourseCode}**).`;
    }

    const messageEn = `I understand you are asking about "${raw}"${contextHintEn}. As your UPM academic assistant, I can help you register courses, recommend subjects based on your ${context.currentUser?.department || 'AI'} study plan, check prerequisite relationships, explain university bylaws (such as capacity overrides), or download official course syllabi. Feel free to ask in your own words!`;
    const messageAr = `فهمت استفسارك حول "${raw}"${contextHintAr}. بصفتي رفيقك الأكاديمي في جامعة الأمير مقرن، يسعدني مساعدتك في: تسجيل المقررات، اقتراح مواد مناسبة لسجلك في خطة ${context.currentUser?.department || 'الذكاء الاصطناعي'}، فحص المتطلبات السابقة، شرح اللوائح الجامعية (مثل استثناءات سعة الشعب)، أو تحميل توصيفات المواد الرسمية. تفضل بسؤالي بصيغتك الخاصة!`;

    return {
      success: true,
      intent: 'help',
      messageEn,
      messageAr,
      actionExecuted: 'Provided Academic Guidance',
      actionBadge: { label: isArabic ? 'مساعدة أكاديمية' : 'Academic Guide', icon: 'info' },
    };
  }

  // =========================================================================
  // RECOGNITION & CONTEXT RESOLUTION HELPERS
  // =========================================================================

  private setActiveCourse(courseCode: string) {
    this.memory.activeCourseCode = courseCode;
    const c = academicRagKnowledge.getCourseByCode(courseCode);
    if (c) {
      this.memory.activeCourseTitle = c.courseName;
      this.memory.activeCourseTitleAr = c.courseNameAr;

      // Automatically link primary instructor if available
      if (c.instructors && c.instructors.length > 0) {
        const inst = academicRagKnowledge.searchFaculty(c.instructors[0], courseCode)[0];
        if (inst) {
          this.setActiveProfessor(inst);
        }
      }
    }
  }

  private setActiveProfessor(faculty: UpmFacultyMember) {
    this.memory.activeProfessorName = faculty.nameEn;
    this.memory.activeProfessorNameAr = faculty.nameAr;
    this.memory.activeProfessorEmail = faculty.email;
    this.memory.activeProfessorOffice = faculty.officeLocation;
    this.memory.activeProfessorHoursEn = faculty.officeHoursEn;
    this.memory.activeProfessorHoursAr = faculty.officeHoursAr;
    this.memory.activeProfessorIsVerified = faculty.isOfficeVerified !== false && faculty.officeLocation !== 'UNVERIFIED';
  }

  /**
   * Queries the Server-Side LLM Gateway (/api/agent/chat)
   * Falls back gracefully to deterministic logic if no key is configured or on error.
   */
  private async queryLlmGateway(
    raw: string,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): Promise<VoiceActionResult | null> {
    try {
      const conversationHistory: LlmConversationMessage[] = this.memory.turns.slice(-6).map((t) => ({
        role: t.sender === 'user' ? 'user' : 'assistant',
        content: t.text,
      }));

      const baseMetrics = academicCalculator.getTranscriptBaseMetrics(context.transcript);
      const enrolledCrns = context.enrolledSections?.map((s) => s.crn) || [];

      const requestPayload: LlmGatewayRequest = {
        message: raw,
        conversationHistory,
        context: {
          language: isArabic ? 'ar' : 'en',
          studentId: context.currentUser?.id,
          studentName: context.currentUser?.name,
          department: context.currentUser?.department || this.memory.activeMajor || 'AI',
          cumulativeGpa: baseMetrics.cumulativeGpa,
          totalCredits: baseMetrics.totalEarnedCredits,
          enrolledCrns,
          activeCourseCode: this.memory.activeCourseCode,
          activeProfessorName: this.memory.activeProfessorName,
          planId: context.activePlan?.id,
          completedCourses: [...this.completedCodes(context)],
        },
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
      }).catch(() => null);

      clearTimeout(timeoutId);

      if (!res || !res.ok) {
        return null;
      }

      const data: LlmGatewayResponse = await res.json().catch(() => null as any);
      if (!data || !data.success) {
        return null;
      }

      // If the LLM generated natural text reasoning (including following a multi-tool ReAct loop)
      if (data.text && data.text.trim()) {
        const text = data.text.trim();

        // If a mutation was staged on the server ReAct loop, stage it in agentToolManager
        if (data.requiresConfirmation && data.stagedAction) {
          const action = data.stagedAction;
          agentToolManager.setPendingMutation({
            id: action.pendingActionId || `mut-${Date.now()}`,
            type: action.type || 'add_course',
            courseCode: action.courseCode,
            sectionCrn: action.sectionCrn,
            credits: action.credits || 3,
            createdAt: Date.now(),
          });
        }

        const modelLabel = data.model ? `Ziyad AI (${data.model})` : `Ziyad AI (${data.provider || 'adaptive'})`;
        return {
          success: true,
          intent: (data.toolsExecuted && data.toolsExecuted[0] as any) || 'chat',
          provenance: 'adaptive_llm',
          messageEn: text,
          messageAr: text,
          actionExecuted: `LLM Reasoning (${data.provider || 'adaptive'} - ${data.model || 'model'})`,
          actionBadge: { label: modelLabel, icon: 'info' },
          requiresConfirmation: data.requiresConfirmation,
          pendingActionId: data.stagedAction?.pendingActionId,
        };
      }

      if (data.toolCalls && data.toolCalls.length > 0) {
        return await this.dispatchLlmToolCall(data.toolCalls[0], raw, context, isArabic);
      }

      return null;
    } catch {
      return null;
    }
  }

  /**
   * Deterministically dispatches and executes tool calls selected by the LLM
   */
  private async dispatchLlmToolCall(
    toolCall: LlmGatewayToolCall,
    raw: string,
    context: VoiceAgentAppContext,
    isArabic: boolean
  ): Promise<VoiceActionResult | null> {
    const args = toolCall.arguments || {};
    switch (toolCall.name) {
      case 'calculate_what_if_gpa': {
        const hypothetical = Array.isArray(args.hypotheticalCourses) ? args.hypotheticalCourses : [];
        if (hypothetical.length === 0) return null;
        const res = academicCalculator.calculateWhatIfGpa(context.transcript, hypothetical);
        return {
          success: true,
          intent: 'calculate_what_if_gpa',
          provenance: 'calculated_scenario',
          messageEn: res.summaryEn,
          messageAr: res.summaryAr,
          actionExecuted: `Projected GPA: ${res.projectedGpa.toFixed(2)}`,
          actionBadge: { label: `Projected GPA ${res.projectedGpa.toFixed(2)}`, icon: 'check' },
        };
      }
      case 'calculate_target_gpa': {
        const target = Number(args.targetGpa) || 3.5;
        const credits = Number(args.upcomingCredits) || 15;
        const res = academicCalculator.calculateRequiredPointsForTarget(context.transcript, target, credits);
        return {
          success: true,
          intent: 'check_gpa',
          provenance: 'calculated_scenario',
          messageEn: res.explanationEn,
          messageAr: res.explanationAr,
          actionExecuted: `Target GPA ${target}`,
          actionBadge: { label: `Target GPA ${target}`, icon: 'check' },
        };
      }
      case 'audit_degree_progress': {
        const major = context.currentUser?.department || this.memory.activeMajor || 'AI';
        const plan = academicRagKnowledge.getStudyPlanByMajor(major);
        if (!plan) return null;
        const audit = academicCalculator.auditDegreeProgress(context.transcript, plan);
        const msgEn = `Degree Progress for ${major}: You have completed ${audit.completedCredits} of ${audit.totalRequiredCredits} credit hours (${audit.completionPercentage}%). Remaining: ${audit.remainingCredits} credits.`;
        const msgAr = `المسار الدراسي لتخصص ${major}: أنجزت ${audit.completedCredits} من أصل ${audit.totalRequiredCredits} ساعة معتمدة (${audit.completionPercentage}%). الساعات المتبقية للتخرج: ${audit.remainingCredits} ساعة.`;
        return {
          success: true,
          intent: 'audit_progress',
          provenance: 'calculated_scenario',
          messageEn: msgEn,
          messageAr: msgAr,
          actionExecuted: `Audited ${major} Progress`,
          actionBadge: { label: `${audit.completedCredits}/${audit.totalRequiredCredits} Cr`, icon: 'info' },
        };
      }
      case 'check_course_fit': {
        const code = args.courseCode || this.memory.activeCourseCode;
        if (!code) return null;
        return this.handleScheduleFit(raw, code, context, isArabic);
      }
      case 'propose_add_course': {
        const code = args.courseCode;
        if (!code) return null;
        return agentToolManager.proposeAddCourse(code, context);
      }
      case 'propose_drop_course': {
        const code = args.courseCode;
        if (!code) return null;
        return agentToolManager.proposeDropCourse(code, context);
      }
      case 'lookup_faculty': {
        const name = args.facultyName || this.memory.activeProfessorName;
        if (!name) return null;
        const profs = academicRagKnowledge.searchFaculty(name);
        if (profs.length === 0) return null;
        return this.handleFacultyInquiry(raw, profs[0], this.memory.activeCourseCode, context, isArabic);
      }
      case 'get_university_procedure': {
        const query = args.procedureQuery || raw;
        const procs = academicRagKnowledge.searchProcedures(query);
        if (procs.length === 0) return null;
        const proc = procs[0];
        return {
          success: true,
          intent: 'university_procedure_guide',
          procedureGuide: proc,
          messageEn: `UPM Procedure on ${proc.titleEn}: ${proc.officialPolicyEn}. Step 1: ${proc.stepsEn[0]}`,
          messageAr: `إجراء جامعة الأمير مقرن في ${proc.titleAr}: ${proc.officialPolicyAr}. الخطوة 1: ${proc.stepsAr[0]}`,
          actionExecuted: `Guided on ${proc.titleEn}`,
          actionBadge: { label: proc.category, icon: 'info' },
        };
      }
      case 'ask_clarification': {
        const msgEn = args.questionEn || 'Could you please clarify your request with more details?';
        const msgAr = args.questionAr || 'هل يمكنك توضيح استفسارك بمزيد من التفاصيل؟';
        return {
          success: true,
          intent: 'ask_clarification',
          messageEn: msgEn,
          messageAr: msgAr,
          actionExecuted: 'Requested Clarification',
          actionBadge: { label: isArabic ? 'استيضاح' : 'Clarification', icon: 'info' },
        };
      }
      case 'refuse_out_of_scope': {
        const msgEn = args.reasonEn || 'This request is outside the scope of the academic SIS assistant.';
        const msgAr = args.reasonAr || 'هذا الطلب خارج نطاق المرشد الأكاديمي لنظام التسجيل.';
        return {
          success: false,
          intent: 'refuse_out_of_scope',
          messageEn: msgEn,
          messageAr: msgAr,
          actionExecuted: 'Declined Out-of-Scope Request',
          actionBadge: { label: isArabic ? 'خارج الاختصاص' : 'Out of Scope', icon: 'info' },
        };
      }
      default:
        return null;
    }
  }

  public detectExplicitCourseCode(text: string): string | undefined {
    const normalized = normalizeArabicDigits(text);
    // 1. Direct code pattern e.g. "AI 418", "MATH 101", "SE311"
    const m = normalized.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    if (m) return `${m[1].toUpperCase()} ${m[2]}`;

    // 2. Recognized standard course names in Arabic and English
    if (/تفاعل الإنسان|تفاعل الانسان|\bhci\b|human[- ]computer interaction/i.test(normalized)) return 'AI 418';
    if (/تعلم الآلة|تعلم الالة|\bmachine learning\b|\bml\b/i.test(normalized)) return 'AI 305';
    if (/معالجة الصور|رؤية الحاسب|\bimage processing\b|\bcomputer vision\b/i.test(normalized)) return 'AI 361';
    if (/تحليل عددي|طرق عددية|\bnumerical analysis\b|\bnumerical methods\b/i.test(normalized)) return 'MATH 303';
    if (/متطلبات البرمجيات|\bsoftware requirements\b/i.test(normalized)) return 'SE 311';
    if (/تصميم وبنيان البرمجيات|\bsoftware design\b/i.test(normalized)) return 'SE 322';
    if (/نظم تشغيل|\boperating systems\b/i.test(normalized)) return 'CS 221';
    if (/تراكيب البيانات|خوارزميات|\bdata structures\b/i.test(normalized)) return 'CS 214';
    if (/أمن الشبكات|\bnetwork security\b/i.test(normalized)) return 'FC 401';
    if (/تحقيق جنائي|\bdigital forensics\b/i.test(normalized)) return 'FC 301';
    if (/تفاضل وتكامل 1|\bcalculus 1\b|\bcalculus i\b/i.test(normalized)) return 'MATH 101';
    if (/تفاضل وتكامل 2|\bcalculus 2\b|\bcalculus ii\b/i.test(normalized)) return 'MATH 102';
    if (/معادلات تفاضلية|\bdifferential equations\b/i.test(normalized)) return 'MATH 201';
    if (/هندسة البرمجيات|\bsoftware engineering\b/i.test(normalized)) return 'SWE 301';

    return undefined;
  }

  private resolveUnlistedCourse(text: string): string | undefined {
    const cleanQuery = text
      .replace(/tell me about|what is|information about|معلومات عن|عن مادة|عن مقرر|مقرر|مادة|course/gi, '')
      .trim();

    if (cleanQuery.length >= 3) {
      const dynamicMatches = academicRagKnowledge.searchCourses(cleanQuery, 1);
      if (dynamicMatches.length > 0) {
        return dynamicMatches[0].courseCode;
      }
    }
    return undefined;
  }

  private isCourseReferent(text: string): boolean {
    return (
      /\b(it|its|this|that|this course|the course|this class|the class|this subject|the subject|the same course)\b/i.test(text) ||
      /(المادة|هذي المادة|هذه المادة|المقرر|هذا المقرر|نفس المادة|نفس المقرر|لها|فيه|فيها|إياها|اياها|ساعاتها|كم ساعاتها|متطلباتها|توصيفها|كم ساعة|ساعاته)/i.test(text)
    );
  }

  private isProfessorReferent(text: string): boolean {
    const hasNewName = /(?:dr\.?|doctor|prof\.?|professor|دكتور|دكتورة|أستاذ|استاذ)\s+[a-zA-Z\u0600-\u06FF]{3,}/i.test(text);
    if (hasNewName) return false;

    return (
      /\b(he|him|his|his office|his hours|his email|the professor|the doctor|the instructor)\b/i.test(text) ||
      /(مكتبه|إيميله|ايميله|ساعاته|أوقاته|عنده|معه|أقابله|اقابله|عن الدكتور|عن الدكتورة|عن الأستاذ)/i.test(text) ||
      /(^|\s)(الدكتور|الدكتورة|الأستاذ|الاستاذ|المدرس)($|\s|[!?.،,])/i.test(text)
    );
  }

  private isFollowUpInquiry(text: string): boolean {
    return (
      this.isCourseReferent(text) ||
      this.isProfessorReferent(text) ||
      this.isFacultyInquiry(text) ||
      this.isSectionInquiry(text) ||
      this.isPrerequisiteInquiry(text) ||
      this.isOverrideOrPolicyInquiry(text) ||
      this.isPlanRelationshipInquiry(text) ||
      this.isGpaOrWhatIfInquiry(text) ||
      this.isScheduleFitInquiry(text) ||
      this.isGraduationOrProgressInquiry(text) ||
      this.isDownloadInquiry(text)
    );
  }

  private isGpaOrWhatIfInquiry(text: string): boolean {
    const lower = text.toLowerCase();
    return (
      /(معدل|معدلي|التراكمي|احسب.*معدل|احسبها|لو جبت|لو اجيب|وجبت|إذا نزلت|اذا نزلت|لو نزلت|نزلت.*وجبت|إذا أخذت|اذا اخذت|ارفع معدلي|أرفع معدلي|إنذار أكاديمي|انذار اكاديمي|مرتبة الشرف|مرتبة شرف|تحسين المعدل|درجة متوقعة|e7seb|mo3adali|gpa)/i.test(text) ||
      /\b(gpa|cumulative gpa|what-if|what if|calculate gpa|project gpa|raise my gpa|raise gpa|academic warning|academic probation|first honors|second honors|if i get|if i take)\b/i.test(lower)
    );
  }

  private isGraduationOrProgressInquiry(text: string): boolean {
    const lower = text.toLowerCase();
    return (
      /(تخرج|أتخرج|اتخرج|التخرج|متى أتخرج|متى اتخرج|كم باقي لي عالتخرج|الترم الجاي أتخرج|الترم القادم|فصول باقية|كم ترم باقي|شيك الخطة|تدقيق الخطة|المواد المتبقية|المقررات المتبقية|مقررات مأخرتني|معطلتني|كم ساعة متبقية|kam baqi|takharoj)/i.test(text) ||
      /\b(graduate|graduation|when will i graduate|can i graduate next semester|can i graduate next term|remaining credits|semesters left|degree audit|audit progress|bottleneck courses|courses delaying me)\b/i.test(lower)
    );
  }

  private isScheduleFitInquiry(text: string): boolean {
    const lower = text.toLowerCase();
    return (
      /(تناسب جدولي|تناسبني|تتعارض|في تعارض|تتعارض مع شيء|تتعارض مع جدولي|أقدر أنزلها مع|اقدر انزلها مع|تتعارض مع مادة|توقيتها مناسب|وقتها يناسب)/i.test(text) ||
      /\b(fits my schedule|fit in schedule|conflict with schedule|any conflict|does it clash|clash with my schedule|time conflict)\b/i.test(lower)
    );
  }

  private resolveProfessor(text: string, activeCourseCode?: string): UpmFacultyMember | undefined {
    // 0. Detect negation or correction e.g. "ما قصدت دكتور صوفان، قصدت دكتور جمعة" or "not dr soufan, but dr jomaa"
    const negationMatch = text.match(/(?:ما قصدت|ما اقصد|مو|مو دكتور|مش|not|did not mean)\s*(?:دكتور|د\.|doctor|dr\.?)?\s*([a-zA-Z\u0600-\u06FF]+)/i);
    const negatedToken = negationMatch ? negationMatch[1].replace(/[،,\s.?!]/g, '').toLowerCase() : null;

    // 1. Direct name match in query, filtering out negated name
    const list = academicRagKnowledge.searchFaculty(text);
    const validList = negatedToken
      ? list.filter((f) => !f.nameEn.toLowerCase().includes(negatedToken) && !f.nameAr.includes(negatedToken))
      : list;

    if (validList.length > 0) return validList[0];

    // 2. Pronoun referents ("him", "his office", "الدكتور", "مكتبه")
    if (this.isProfessorReferent(text) && this.memory.activeProfessorName) {
      const match = academicRagKnowledge.searchFaculty(this.memory.activeProfessorName);
      if (match.length > 0) return match[0];
    }

    // 3. If query specifically asks who teaches a course, resolve from that course's instructors
    const asksWhoTeaches = /who teaches|who is teaching|who is the instructor|who is the professor|who gives|من يدرس|مين يدرس|من المدرس|مين المدرس|من الدكتور|مين الدكتور|مين يعطيها|من يعطيها|مدرس المادة/i.test(text);
    const courseCodeToUse = activeCourseCode || this.memory.activeCourseCode;
    if (asksWhoTeaches && courseCodeToUse) {
      const course = academicRagKnowledge.getCourseByCode(courseCodeToUse);
      if (course && course.instructors && course.instructors.length > 0) {
        for (const inst of course.instructors) {
          const m = academicRagKnowledge.searchFaculty(inst);
          if (m.length > 0) return m[0];
        }
      }
      const courseFaculty = academicRagKnowledge.searchFaculty(courseCodeToUse);
      if (courseFaculty.length > 0) return courseFaculty[0];
    }

    return undefined;
  }

  private isCampusLocationInquiry(text: string): boolean {
    return (
      /\b(where is|location|building|office|room|floor|hours|clinic|library|admissions?|registrar|student affairs|deanship|female campus)\b/i.test(text) ||
      /(أين|اين|وين|موقع|مكان|مبنى|مكتب|عمادة|قبول|تسجيل|شؤون|شئون|مكتبة|عيادة|طالبات)/i.test(text)
    );
  }

  private isRecommendationInquiry(text: string): boolean {
    return /recommend|what should i take|suggest|advice|help me choose|which course|which one|don't know which|not sure which|what to take|تنصحني|انصحني|ماذا أسجل|ايش انزل|ايش اسجل|اقتراح|مواد مقترحة|ايش اخذ|وش اسجل|محتار|ما أدري ايش|مش عارف ايش/i.test(
      text
    );
  }

  private isPrerequisiteInquiry(text: string): boolean {
    return (
      /\b(prerequisite|prereq|prerequisites|before taking|required before|requirements? for|can i take it without|must i take.*before|dependencies)\b/i.test(text) ||
      /(متطلب|متطلبات|متطلب سابق|شروط المقرر|لازم اكون مخلص|لازم أكون مخلص|قبل ما انزل|قبل ما أنزل|هل اقدر اسجل بدون|هل أقدر أسجل بدون|هل استطيع تسجيل.*بدون)/i.test(text)
    );
  }

  private isOverrideOrPolicyInquiry(text: string): boolean {
    return (
      /\b(override|petition|closed section|capacity|full section|class is full|section is full|it is full|it's full|is full|no seats|no seat|seats are full|article 24|exception|waiver)\b/i.test(text) ||
      /(استثناء|سعة شعبة|الشعبة مقفلة|الشعب مغلقة|الشعبة ممتلئة|ممتلئة|الشعبة فل|\bفل\b|ما فيها مقاعد|ما فيه مقاعد|ما فيها كراسي|التماس|المادة 24|تجاوز سعة|استثناء سعة|تجاوز السعة|شعبة مقفلة|شعبة مغلقة)/i.test(text)
    );
  }

  private isSectionInquiry(text: string): boolean {
    return (
      /\b(sections?|open section|available section|schedule time|class time|crn|how many sections|are there open sections|any open seats|is there space|seats available)\b/i.test(text) ||
      /(شعب|الشعب|الشعبة|كم شعبة|شعب مفتوحة|شعبة متاحة|مواعيد المحاضر|أوقات الشعب|وقت المحاضرة|أرقام الشعب|مقاعد|هل توجد شعب)/i.test(text)
    );
  }

  private isFacultyInquiry(text: string): boolean {
    return academicRagKnowledge.isFacultyInquiry(text);
  }

  private isPlanRelationshipInquiry(text: string): boolean {
    return (
      /\b(in my plan|degree plan|graduation requirement|is it required|required for graduation|counts? (for|towards)|mandatory|elective|which level)\b/i.test(text) ||
      /(في خطتي|مطلوبة للتخرج|إجبارية|اجبارية|اختيارية|تحسب لي|في أي مستوى|في اي مستوى|متطلب تخرج|مقرر إجباري)/i.test(text)
    );
  }

  private isStudyPlanInquiry(text: string): boolean {
    return /study plan|curriculum|degree plan|graduation|how many credits left|خطة دراسية|الخطة|خطتي|كم باقي لي|التخرج|متى اتخرج/i.test(
      text
    );
  }

  private isCourseInfoInquiry(text: string): boolean {
    return /tell me about|what is|information about|معلومات عن|عن مادة|عن مقرر|اشرح لي مادة/i.test(
      text
    );
  }

  private isDownloadInquiry(text: string): boolean {
    return (
      /\b(download|get syllabus|syllabus|outline|slides|handbook|workbook|materials|lecture notes)\b/i.test(text) ||
      /(تحميل|تنزيل|احفظ|ابغى توصيف|أبغى توصيف|توصيف المقرر|توصيف|سلايدات|المذكرات|كراسة|ملخص)/i.test(text)
    );
  }

  private isPureEnglish(text: string): boolean {
    const letters = text.replace(/[^a-zA-Z]/g, '');
    return letters.length >= 4 && !/[\u0600-\u06FF]/.test(text);
  }

  private recordAgentResponse(text: string, intent?: string) {
    this.memory.lastIntent = intent;
    this.memory.turns.push({
      id: `turn-${Date.now()}-a`,
      sender: 'agent',
      text,
      timestamp: Date.now(),
      intent,
      activeCourseCode: this.memory.activeCourseCode,
      activeProfessorName: this.memory.activeProfessorName,
    });
  }
}

export const cognitiveAgent = new CognitiveAgent();
