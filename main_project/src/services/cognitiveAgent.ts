import { academicRagKnowledge } from './academicRagKnowledge';
import { universityAssistanceService } from './universityAssistanceService';
import { academicMaterialsService } from './academicMaterialsService';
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
  activeTopic?: 'course' | 'professor' | 'location' | 'override' | 'prerequisites' | 'recommendation' | 'sections' | 'plan' | 'download' | 'general';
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

    // 1. Social Engagements (Greetings, Identity, Gratitude, Farewell)
    const socialResult = this.handleSocialIntent(raw, context, isArabic);
    if (socialResult) {
      this.recordAgentResponse(isArabic ? socialResult.messageAr : socialResult.messageEn, socialResult.intent);
      return socialResult;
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

    // 4. Scenario E: University Bylaws, Overrides & Closed Sections (Article 24)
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

    // Retrieve Article 24 procedure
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

    const messageEn = `Per UPM Article 24 bylaw, capacity overrides are approved by the Department Chair for graduating seniors and prerequisite chokepoints. I have prepared your official petition draft for ${targetCode} (CRN ${crn}) and opened the Screen S4 form for you to review and submit.`;
    const messageAr = `وفقاً للمادة 24 من لائحة جامعة الأمير مقرن، تُمنح استثناءات السعة بموافقة رئيس القسم للطلبة الخريجين أو عند انعدام البدائل. لقد قمت بصياغة خطاب الالتماس الرسمي لمقرر ${targetCode} (شعبة ${crn}) وفتح نموذج الشاشة S4 لمراجعته وتأكيد إرساله.`;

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
        messageEn: `There are currently no active sections scheduled for ${targetCode} this term. Would you like me to guide you through submitting an Article 24 override petition?`,
        messageAr: `لا توجد شعب مطروحة حالياً لمقرر ${targetCode} في هذا الفصل. هل ترغب في تقديم طلب التماس استثناء وفق المادة 24؟`,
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
      ? 'All sections are currently full. Would you like me to open the Article 24 override petition for you?'
      : `There ${openSections.length === 1 ? 'is' : 'are'} ${openSections.length} open section(s) available for registration.`;
    const followUpNoteAr = allClosed
      ? 'كافة الشعب مغلقة حالياً. هل ترغب في فتح نموذج الالتماس لتجاوز السعة وفق المادة 24؟'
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
    const targetCode = courseCode || this.memory.activeCourseCode;
    const faculty =
      facultyParam ||
      this.resolveProfessor(raw, targetCode);

    // 0. Handle Unlisted / Unknown Faculty
    if (!faculty) {
      const nameMatch = raw.match(/(?:dr\.?|doctor|prof\.?|professor|دكتور|دكتورة|أستاذ|استاذ|المهندس|مهندس)\s+([a-zA-Z\u0600-\u06FF\s]+)/i);
      const queriedName = nameMatch ? nameMatch[1].trim() : raw.trim();

      if (courseCode) {
        return {
          success: false,
          intent: 'lookup_faculty',
          messageEn: `No instructor information is currently assigned or available for **${courseCode}** in the public university schedule. Please check the department office or course syllabus on D2L.`,
          messageAr: `لا توجد معلومات مدرس معتمدة مسجلة حالياً لمقرر **${courseCode}** في الجدول الدراسي العام. يرجى مراجعة إدارة القسم أو منصة D2L.`,
          actionExecuted: `Faculty not found for ${courseCode}`,
          actionBadge: { label: isArabic ? 'مدرس غير مسجل' : 'Unassigned Instructor', icon: 'info' },
        };
      }

      return {
        success: false,
        intent: 'lookup_faculty',
        messageEn: `No faculty record was found for **${queriedName}** in the Prince Mugrin University faculty directory. Please verify the professor's name or contact your academic department administration in Building B.`,
        messageAr: `لم يتم العثور على سجل للأستاذ **${queriedName}** في دليل أعضاء هيئة التدريس بجامعة الأمير مقرن. يرجى التحقق من صحة الاسم أو مراجعة سكرتارية القسم في مبنى B.`,
        actionExecuted: `Faculty not found: ${queriedName}`,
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

    const messageEn = `**${loc.nameEn}** is located in **${loc.building}**, **${loc.floor}**${roomStr}.\nDescription: ${loc.descriptionEn}${hoursStr}`;
    const messageAr = `مقر **${loc.nameAr}** يقع في **${loc.building}**، **${loc.floor}**${roomStrAr}.\nالوصف: ${loc.descriptionAr}${hoursStrAr}`;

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
        messageEn: `Hello ${context.currentUser?.name || 'there'}! I am Robot Zaid, your academic AI assistant for Prince Mugrin University. I can help recommend courses based on your transcript, explain prerequisites, guide you through Article 24 overrides, and download syllabi. What can I do for you today?`,
        messageAr: `أهلاً بك ${studentName}! أنا الروبوت الأكاديمي زياد، المساعد الذكي لجامعة الأمير مقرن. يسعدني مساعدتك في اقتراح المقررات المناسبة لسجلك، شرح المتطلبات، إرشادك في استثناءات السعة (المادة 24)، أو تحميل التوصيفات. كيف يمكنني خدمتك اليوم؟`,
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
        messageEn: `I am Robot Zaid, the official intelligent academic assistant for Prince Mugrin University (UPM). I am deeply integrated with your real university files:\n1. Academic Progression: Analyzing your transcript and study plans to recommend eligible courses.\n2. Prerequisite Intelligence: Explaining prerequisite dependencies and course relationships.\n3. University Procedures: Guiding you through bylaws (Article 24 overrides, registration limits, petitions) and drafting official academic letters.\n4. Educational Materials: Instant access and downloads for syllabi, slides, and learning outcomes across 40+ courses.`,
        messageAr: `أنا الروبوت الأكاديمي "زياد"، المساعد الذكي الرسمي لجامعة الأمير مقرن (UPM). أمتلك صلاحية مباشرة للاطلاع على الملفات الأكاديمية بالجامعة لمساعدتك في:\n1. التوجيه الأكاديمي: فحص سجلك وخطتك الدراسية واقتراح المقررات المؤهلة للتسجيل.\n2. شبكة المتطلبات: توضيح شروط ومسار المتطلبات السابقة للمقررات.\n3. اللوائح والأنظمة: شرح لائحة الدراسة (المادة 24 للاستثناءات، الساعات، التظلمات) وصياغة الخطابات الرسمية.\n4. المناهج والمصادر: الوصول المباشر وتحميل توصيفات المقررات والسلايدات لأكثر من 40 مادة.`,
        actionExecuted: 'Identity & Capabilities',
        actionBadge: { label: isArabic ? 'نبذة عن زياد' : 'About Zaid', icon: 'info' },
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
        messageAr: 'في أمان الله ورعايته! أتمنى لك فصلاً حافلاً بالتميز والدرجات العليا. يمكنك استدعائي في أي لحظة بالضغط على زر الروبوت أو الاختصار Alt+V.',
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

    // Acknowledge ongoing context if available
    let contextHintEn = '';
    let contextHintAr = '';
    if (this.memory.activeCourseCode) {
      contextHintEn = ` (We are currently discussing **${this.memory.activeCourseCode}**).`;
      contextHintAr = ` (نحن نناقش حالياً مقرر **${this.memory.activeCourseCode}**).`;
    }

    const messageEn = `I understand you are asking about "${raw}"${contextHintEn}. As your UPM academic assistant, I can help you register courses, recommend subjects based on your ${context.currentUser?.department || 'AI'} study plan, check prerequisite relationships, explain university bylaws (such as capacity overrides under Article 24), or download official course syllabi. Feel free to ask in your own words!`;
    const messageAr = `فهمت استفسارك حول "${raw}"${contextHintAr}. بصفتي رفيقك الأكاديمي في جامعة الأمير مقرن، يسعدني مساعدتك في: تسجيل المقررات، اقتراح مواد مناسبة لسجلك في خطة ${context.currentUser?.department || 'الذكاء الاصطناعي'}، فحص المتطلبات السابقة، شرح اللوائح الجامعية (مثل استثناءات سعة الشعب وفق المادة 24)، أو تحميل توصيفات المواد الرسمية. تفضل بسؤالي بصيغتك الخاصة!`;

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
      /(المادة|هذي المادة|هذه المادة|المقرر|هذا المقرر|نفس المادة|نفس المقرر|لها|فيه|فيها|إياها|اياها)/i.test(text)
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
      this.isDownloadInquiry(text)
    );
  }

  private resolveProfessor(text: string, activeCourseCode?: string): UpmFacultyMember | undefined {
    // 1. Direct name match in query (without courseCode to avoid course overriding name)
    const list = academicRagKnowledge.searchFaculty(text);
    if (list.length > 0) return list[0];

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
    return (
      /\b(dr|doctor|professor|instructor|office|office hours|who teaches|who is teaching|who gives|reach him|email him|contact him)\b/i.test(text) ||
      /(دكتور|أستاذ|استاذ|دكتورة|مدرس|مكتب|ساعات مكتبية|من يدرس|مين يدرس|من المدرس|مين المدرس|من الدكتور|مين الدكتور|مين يعطيها|من يعطيها|مكتبه|ساعاته|إيميله|ايميله)/i.test(text)
    );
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
