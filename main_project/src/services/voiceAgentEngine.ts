import type {
  ParsedVoiceIntent,
  VoiceActionResult,
} from '../types/voiceAgent';
import { voiceService } from './voiceService';
import { academicMaterialsService } from './academicMaterialsService';
import { universityAssistanceService } from './universityAssistanceService';
import type { DrafterType } from '../types/universityServices';
import { getAllCourses } from '../data/coursesData';
import {
  BASE_DEPARTMENT_OPTIONS,
  KNOWN_DEPARTMENT_NAMES,
} from '../data/departments';
import {
  isFacultyInquiry,
  isDepartmentChairInquiry,
} from '../data/upmOfficialData';
import type { Course, CourseSection, EnrolledSection } from '../types/course';
import type { StudentTranscript } from '../types/transcript';
import type { PlanPeriod, StudyPlan } from '../types/studyPlan';
import { checkCoupledSectionConflict } from '../utils/conflictDetector';
import { creditLimitIssue } from '../utils/creditPolicy';
import { cognitiveAgent, normalizeArabicDigits } from './cognitiveAgent';
import { agentToolManager } from './agentToolManager';
import { classifyAcademicQuestion, isQuestionForm } from './assistantIntent';

/**
 * Commands that act on the app. These keep priority over question routing, so
 * "Add AI 305 if it fits my schedule" still stages the registration.
 */
const COMMAND_INTENTS = new Set<ParsedVoiceIntent['type']>([
  'confirm_action', 'cancel_action', 'add_course', 'drop_course', 'clear_schedule',
  'confirm_registration', 'export_schedule', 'toggle_theme', 'change_language',
  'download_material', 'draft_academic_request', 'open_override',
]);

export interface VoiceAgentAppContext {
  currentUser: { id: string; name: string; department: string } | null;
  transcript: StudentTranscript | null;
  enrolledSections: EnrolledSection[];
  totalCredits: number;
  maxCredits: number;
  language: 'ar' | 'en';
  darkTheme: boolean;
  activeTab: 'schedule' | 'plan';
  activeDept: string;
  /** The study plan version and route the student selected (so Ziyad and the app use the same plan). */
  activePlan?: StudyPlan;
  planPeriods?: PlanPeriod[];

  // Actions to trigger hands-free execution:
  setActiveTab: (tab: 'schedule' | 'plan') => void;
  setActiveDept: (dept: string) => void;
  setLanguage: (lang: 'ar' | 'en') => void;
  setDarkTheme: (dark: boolean | ((v: boolean) => boolean)) => void;
  setIsTranscriptModalOpen: (open: boolean) => void;
  setIsConfirmModalOpen: (open: boolean) => void;
  setIsAiAdvisorOpen: (open: boolean) => void;
  onOpenOverrideModal?: (courseCode?: string, title?: string, crn?: string) => void;
  onSelectSection: (section: CourseSection, course: Course) => string | null | void;
  onDropSection: (crn: string) => void;
  onClearSchedule: () => void;
  onSetSearchQuery?: (query: string) => void;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export class VoiceAgentEngine {
  /**
   * Main entry point: Parses natural spoken text and executes the corresponding action.
   */
  public async executeCommand(
    text: string,
    context: VoiceAgentAppContext
  ): Promise<VoiceActionResult> {
    const raw = text.trim();
    if (!raw) {
      return {
        success: false,
        intent: 'unknown',
        detectedLanguage: 'en',
        messageEn: 'I did not catch that. Please try speaking your command again.',
        messageAr: 'لم أتمكن من سماعك بوضوح. يرجى إعادة الأمر الصوتي مرة أخرى.',
      };
    }

    const detectedLang = voiceService.detectLanguage(raw);
    const intent = this.parseIntent(raw);

    let result: VoiceActionResult;

    // A question ("How many credits do I have left to graduate?", "Does AI 305 fit in my schedule?")
    // goes to the academic reasoner even when the command parser matched one keyword in it
    // ("credits", "schedule") or a greeting in front of it.
    // "Should I take AI 361 or AI 418 first?" and "Is there a conflict if I add AI 382?" are questions,
    // not registration commands, even though they contain "take"/"add" and a course code.
    const academicQuestion = classifyAcademicQuestion(raw);
    const questionAboutACommand = (intent.type === 'add_course' || intent.type === 'drop_course')
      && isQuestionForm(raw)
      && (academicQuestion?.intent === 'schedule_fit' || academicQuestion?.intent === 'course_comparison');
    if (academicQuestion && (!COMMAND_INTENTS.has(intent.type) || questionAboutACommand)) {
      result = await cognitiveAgent.processInquiry(raw, context);
      result.detectedLanguage = detectedLang;
      return result;
    }

    // Handle direct schedule state mutations & hands-free SIS actions
    switch (intent.type) {
      case 'confirm_action':
        result = agentToolManager.confirmPendingMutation(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'cancel_action': {
        const cancelRes = agentToolManager.cancelPendingMutation();
        result = {
          success: cancelRes.success,
          intent: 'cancel_action',
          messageEn: cancelRes.messageEn,
          messageAr: cancelRes.messageAr,
          actionExecuted: 'Cancelled Action',
          actionBadge: { label: 'Cancelled', icon: 'info' },
          detectedLanguage: detectedLang,
        };
        return result;
      }

      case 'add_course':
        result = this.handleAddCourse(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'drop_course':
        result = this.handleDropCourse(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'clear_schedule':
        result = this.handleClearSchedule(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'confirm_registration':
        result = this.handleConfirmRegistration(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'export_schedule':
        result = this.handleExportSchedule(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'toggle_theme':
        result = this.handleToggleTheme(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'change_language':
        result = this.handleChangeLanguage(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'open_portal':
        result = this.handleOpenPortal(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'navigate_tab': {
        // handleNavigateTab also opens the transcript and Plan insights panels.
        result = this.handleNavigateTab({ ...intent, tab: intent.tab || 'schedule' }, context);
        result.detectedLanguage = detectedLang;
        return result;
      }

      case 'filter_department': {
        if (intent.department) {
          context.setActiveDept(intent.department);
        }
        result = {
          success: true,
          intent: 'filter_department',
          messageEn: `Filtered course catalog by ${intent.department || 'All'} department.`,
          messageAr: `تمت تصفية المقررات بقسم ${intent.department || 'الكل'}.`,
          actionExecuted: `Filtered Department: ${intent.department}`,
          actionBadge: { label: intent.department || 'Filter', icon: 'info' },
        };
        result.detectedLanguage = detectedLang;
        return result;
      }

      case 'search_catalog': {
        if (intent.searchQuery !== undefined) {
          context.onSetSearchQuery?.(intent.searchQuery);
        }
        result = {
          success: true,
          intent: 'search_catalog',
          messageEn: `Searching course catalog for "${intent.searchQuery || ''}".`,
          messageAr: `جاري البحث في دليل المقررات عن "${intent.searchQuery || ''}".`,
          actionExecuted: `Searched: ${intent.searchQuery}`,
          actionBadge: { label: intent.searchQuery || 'Search', icon: 'info' },
        };
        result.detectedLanguage = detectedLang;
        return result;
      }

      case 'check_credits':
        result = this.handleCheckCredits(context, raw);
        result.detectedLanguage = detectedLang;
        return result;

      case 'check_gpa':
        result = this.handleCheckGpa(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'open_override':
        result = this.handleOpenOverride(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'download_material':
        result = await this.handleDownloadMaterial(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'find_materials':
        result = await this.handleFindMaterials(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'draft_academic_request':
        result = this.handleDraftAcademicRequest(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'university_procedure_guide':
        result = this.handleUniversityProcedureGuide(intent, context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'list_subjects':
        result = this.handleListSubjects(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'greeting':
        result = this.handleGreeting(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'identity_info':
        result = this.handleIdentityInfo(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'gratitude':
        result = this.handleGratitude(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'farewell':
        result = this.handleFarewell(context);
        result.detectedLanguage = detectedLang;
        return result;

      case 'help':
        result = this.handleHelp(context);
        result.detectedLanguage = detectedLang;
        return result;
    }

    // All academic questions, RAG study plan recommendations, prerequisite checks,
    // unlisted courses, multi-turn queries, bylaws, and faculty intelligence are
    // processed through the CognitiveAgent
    result = await cognitiveAgent.processInquiry(raw, context);
    result.detectedLanguage = detectedLang;
    return result;
  }

  /**
   * Natural Language Intent Parser for English and Arabic commands
   */
  public parseIntent(input: string): ParsedVoiceIntent {
    const text = normalizeArabicDigits(input.trim());
    const lower = text.toLowerCase();

    // 0a. Farewell & Departure
    if (
      /(^|\s)(مع السلامة|وداعاً|وداعا|باي|في أمان الله|في امان الله|إلى اللقاء|الى اللقاء|أراك لاحقاً|اراك لاحقا|مع السلامه)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(goodbye|bye|bye bye|see you|see you later|farewell)($|\b)/i.test(lower)
    ) {
      return { type: 'farewell', rawText: text };
    }

    // 0b. Gratitude & Appreciation
    if (
      /(^|\s)(شكراً|شكرا|مشكور|يعطيك العافية|الله يعطيك العافية|جزاك الله خيراً|جزاك الله خير|تسلم|أشكرك|اشكرك|شكراً جزيلاً|شكرا جزيلا|ممتاز شكراً|تمام شكراً)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(thank you|thanks|thank you so much|thanks a lot|appreciate it|great thanks)($|\b)/i.test(lower)
    ) {
      return { type: 'gratitude', rawText: text };
    }

    // 0c. Identity & Capabilities (Who are you? What can you do?)
    if (
      /من أنت|من انت|عرف بنفسك|عرف عن نفسك|ما هو دورك|ما هي مهامك|ماذا تفعل|ماذا تعمل|ماذا تستطيع|ما هي قدراتك|من زياد|من هو زياد/i.test(text) ||
      /who are you|what can you do|what is your role|introduce yourself|tell me about yourself|what are your capabilities/i.test(lower)
    ) {
      return { type: 'identity_info', rawText: text };
    }

    // 0d. Greetings & Social Engagement (Bilingual Arabic & English)
    if (
      /(^|\s)(مرحبا|مرحباً|أهلاً|اهلا|هلا|هاي|السلام عليكم|سلام عليكم|صباح الخير|مساء الخير|يا هلا|أهلاً زياد|اهلا زياد|هلا زياد|مرحبا زياد|مرحبا يا زياد|أهلاً يا زياد|كيف حالك|شلونك|كيفك|شخبارك|أخبارك)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(hello|hi|hey|good morning|good afternoon|good evening|how are you|hey zaid|hi zaid|hello zaid|hey ziyad|hi ziyad|hello ziyad|hey robot)($|\b)/i.test(lower)
    ) {
      return { type: 'greeting', rawText: text };
    }

    // 0e. Confirmation of Pending Academic Mutation
    if (
      agentToolManager.getPendingMutation() &&
      (/(^|\s)(أكد|تأكيد|نعم|أوافق|اعتمد|سجلها|احذفها|اعتمدها|تثبيت|موافق)($|\s|[!?.،,])/i.test(text) ||
       /(^|\b)(confirm|yes|proceed|accept|confirm it)($|\b)/i.test(lower))
    ) {
      return { type: 'confirm_action', rawText: text };
    }

    // 0f. Cancellation of Pending Academic Mutation
    if (
      agentToolManager.getPendingMutation() &&
      (/(^|\s)(إلغاء|الغاء|كنسل|لا|تراجع|ارفض)($|\s|[!?.،,])/i.test(text) ||
       /(^|\b)(cancel|no|abort|stop|reject)($|\b)/i.test(lower))
    ) {
      return { type: 'cancel_action', rawText: text };
    }

    // 1. Detect Course Code pattern (e.g. AI 418, AI305, MATH 303, SE-311, FC 101, CS 214)
    const courseRegex = /\b([a-zA-Z]{2,4})[- ]?([0-9]{3})\b/i;
    const courseMatch = text.match(courseRegex);
    let matchedCourseCode = courseMatch
      ? `${courseMatch[1].toUpperCase()} ${courseMatch[2]}`
      : undefined;

    // Recognize common course names in Arabic & English
    if (!matchedCourseCode) {
      if (/تفاعل الإنسان|تفاعل الانسان|\bhci\b/i.test(text)) matchedCourseCode = 'AI 418';
      else if (/تعلم الآلة|تعلم الالة|\bmachine learning\b|\bml\b/i.test(text)) matchedCourseCode = 'AI 305';
      else if (/معالجة الصور|\bimage processing\b/i.test(text)) matchedCourseCode = 'AI 361';
      else if (/تحليل عددي|طرق عددية|\bnumerical\b/i.test(text)) matchedCourseCode = 'MATH 303';
      else if (/متطلبات البرمجيات/i.test(text)) matchedCourseCode = 'SE 311';
    }

    // 2. Detect Department / Subject
    let detectedDept: string | undefined = undefined;
    const AMBIGUOUS_DEPT_CODES = new Set(['IS', 'ARE', 'ME', 'GE', 'OR', 'IT']);
    for (const opt of BASE_DEPARTMENT_OPTIONS) {
      const isAmbiguous = AMBIGUOUS_DEPT_CODES.has(opt.code.toUpperCase());
      const codeRegex = isAmbiguous
        ? new RegExp(`\\b(?:department(?: of)?|dept(?: of)?|major(?: in)?|filter(?: by)?|تصفية(?: بقسم)?|عرض(?: قسم)?|قسم|تخصص)\\s+${opt.code}\\b|\\b${opt.code}\\s+(?:department|dept|major|قسم|تخصص)\\b`, 'i')
        : new RegExp(`\\b${opt.code}\\b`, 'i');
      const nameRegex = new RegExp(`\\b${opt.name.replace(/[-]/g, ' ')}\\b`, 'i');
      if (codeRegex.test(lower) || nameRegex.test(lower)) {
        detectedDept = opt.code;
        break;
      }
    }
    // Also check Arabic department names
    if (/ذكاء اصطناعي|الذكاء الاصطناعي/i.test(text)) detectedDept = 'AI';
    else if (/هندسة برمجيات|البرمجيات/i.test(text)) detectedDept = 'SE';
    else if (/علوم حاسب|علوم الحاسب/i.test(text)) detectedDept = 'CS';
    else if (/أمن سيبراني|الامن السيبراني|جنائي/i.test(text)) detectedDept = 'FC';
    else if (/نظم معلومات|نظم المعلومات/i.test(text)) detectedDept = 'IS';
    else if (/رياضيات|حساب/i.test(text)) detectedDept = 'MATH';
    else if (/فيزياء/i.test(text)) detectedDept = 'PHYS';
    else if (/كيمياء/i.test(text)) detectedDept = 'CHEM';
    else if (/إحصاء/i.test(text)) detectedDept = 'STAT';
    else if (/كهرباء|هندسة كهربائية/i.test(text)) detectedDept = 'EE';
    else if (/ميكانيكا|هندسة ميكانيكية/i.test(text)) detectedDept = 'ME';
    else if (/مدنية|هندسة مدنية/i.test(text)) detectedDept = 'CE';
    else if (/معمارية|هندسة معمارية/i.test(text)) detectedDept = 'ARE';
    else if (/إسلامية|دراسات إسلامية/i.test(text)) detectedDept = 'ISLM';
    else if (/لغة عربية|إنسانيات/i.test(text)) detectedDept = 'HAL';
    else if (/محاسبة/i.test(text)) detectedDept = 'ACCT';
    else if (/مالية/i.test(text)) detectedDept = 'FIN';

    // 2.3 Check if query is an inquiry about faculty, instructors, or department leadership
    const isFacultyOrChair = isFacultyInquiry(text) || isDepartmentChairInquiry(text);

    // 2.5 Check if the query is a What-If GPA scenario or academic calculation/projection
    const isWhatIfOrCalculation =
      /(?:احسب|احسبلي|احسبها|حساب|what-if|what if|calculate|project|لو جبت|لو اجيب|لو أخذت|لو اخذت|إذا نزلت|اذا نزلت|لو نزلت|نزلت.*وجبت|وجبت|أرفع معدلي|ارفع معدلي|رفع معدلي|تحسين المعدل|درجة متوقعة|تقدير متوقع)/i.test(text) ||
      /(?:معدل|معدلي|gpa).*(?:نزلت|أخذت|اخذت|جبت|ساعات|hours|credits)/i.test(text) ||
      /(?:\b[A-Da-d][+]?\b|\b[Ff]\b|ممتاز|جيد جدا|جيد|مقبول|راسب).*(?:معدل|ساعات|gpa)/i.test(text);

    // 3. Add / Register Course (Prioritize before general download to handle Saudi phrases like "نزل لي AI 418")
    const isExplicitDownload = /syllabus|course description|outline|slides|notes|workbook|handbook|توصيف|سلايدات|مذكرات|ملخص|محاضرات/i.test(lower);
    const isRegisterPhrase = /add|register|enroll|take|join|nazeli|nazzil|nazel|sawili add|إضافة|سجل|تسجيل|أضف|اضف|ضيف|سجلي|سجلني|نزل لي|نزللي|نزلي|انزل|أنزل|سجل لي|ضيف لي|ابي اسجل|ابغى اسجل|ودي اسجل|احجز لي|احجزها/i.test(lower);

    if (!isWhatIfOrCalculation && !isFacultyOrChair && matchedCourseCode && isRegisterPhrase && !isExplicitDownload) {
      return {
        type: 'add_course',
        rawText: text,
        courseCode: matchedCourseCode,
      };
    }

    // 4. Drop / Remove Course
    const isDropPhrase = /drop|remove|delete|cancel|shili|sheel|ahzif|حذف|احذف|إلغاء|الغاء|اسقط|إسقاط|شيل|احذف لي|شيل لي/i.test(lower);
    if (matchedCourseCode && isDropPhrase) {
      return {
        type: 'drop_course',
        rawText: text,
        courseCode: matchedCourseCode,
      };
    }

    // 5. Download commands
    const isExplicitDownloadVerb = /(?:^|\s)(download|save|fetch|export|تحميل|تنزيل|حمل|حمّل)($|\s)/i.test(lower);
    const isDownloadWithTarget = /(?:نزل|نزل لي|أبغى|ابغى|أريد|اريد|اعطني|أعطني|هات)\s+(?:توصيف|سيلبس|خطة|ملف|سلايدات|syllabus|outline|study plan|curriculum)/i.test(lower);
    const isSyllabusPhrase = /syllabus|course description|outline|توصيف|خطة مقرر/i.test(lower);
    const isStudyPlanPhrase = /study plan|curriculum|degree plan|خطة دراسية|الخطة/i.test(lower);

    if (
      !isWhatIfOrCalculation &&
      !isFacultyOrChair &&
      (isExplicitDownloadVerb || isDownloadWithTarget || isSyllabusPhrase || isStudyPlanPhrase)
    ) {
      if (isSyllabusPhrase || (matchedCourseCode && isExplicitDownloadVerb)) {
        return {
          type: 'download_material',
          rawText: text,
          courseCode: matchedCourseCode,
          department: detectedDept,
          materialType: 'syllabus',
        };
      }
      if (isStudyPlanPhrase) {
        return {
          type: 'download_material',
          rawText: text,
          department: detectedDept || 'AI',
          materialType: 'study_plan',
        };
      }
      if (matchedCourseCode) {
        return {
          type: 'download_material',
          rawText: text,
          courseCode: matchedCourseCode,
          department: detectedDept,
        };
      }
    }

    // 6. Find / Show Materials
    if (
      /materials|lectures|slides|handbook|workbook|notes|documents|resources|محاضرات|سلايدات|مذكرات|كراسة|ملخص|مواد|مصادر|عروض|أوراق/i.test(lower)
    ) {
      return {
        type: 'find_materials',
        rawText: text,
        courseCode: matchedCourseCode,
        department: detectedDept,
      };
    }

    // 7. Clear Schedule
    if (/clear schedule|clear all|reset schedule|مسح الجدول|تفريغ الجدول|إعادة ضبط الجدول|حذف الكل|مسح كل المواد/i.test(lower)) {
      return { type: 'clear_schedule', rawText: text };
    }

    // 8. Confirm Registration
    if (/confirm registration|confirm schedule|submit schedule|تأكيد التسجيل|اعتماد الجدول|تثبيت الجدول/i.test(lower)) {
      return { type: 'confirm_registration', rawText: text };
    }

    // 9. Export / Download Schedule
    if (/export schedule|download schedule|calendar ics|تصدير الجدول|تحميل الجدول|طباعة الجدول/i.test(lower)) {
      return { type: 'export_schedule', rawText: text };
    }

    // 10. Check Credits
    if (!isWhatIfOrCalculation && (/credits|credit hours|how many credits|ساعات|كم ساعة|الساعات المتبقية|ساعاتي|كم باقي لي ساعة|مجموع الساعات|ساعاتي المنجزة|كم ساعاتي/i.test(lower) || this.asksForEarnedCredits(text))) {
      return { type: 'check_credits', rawText: text };
    }

    // 11. Check GPA
    if (!isWhatIfOrCalculation && /gpa|grades|standing|معدل|معدلي|السجل التراكمي|الدرجات|معدلي التراكمي|وضعي الأكاديمي|كم معدلي|معدلي كم/i.test(lower)) {
      return { type: 'check_gpa', rawText: text };
    }

    // 12. Recommend Courses / Priority
    if (/recommend|what should i take|priority courses|suggest|مقترح|ماذا أسجل|المواد ذات الأولوية|اقتراح/i.test(lower)) {
      return { type: 'recommend_courses', rawText: text };
    }

    // 13. Check Prerequisites
    if (/prerequisite|prereq|متطلب|متطلبات|شروط المقرر/i.test(lower)) {
      return {
        type: 'check_prerequisites',
        rawText: text,
        courseCode: matchedCourseCode,
      };
    }

    // 13b. Plan insights panel (priority courses and term offerings)
    if (/\b(plan insights|insights panel|priority panel)\b|رؤى الخطة|لوحة الرؤى/i.test(text)) {
      return { type: 'navigate_tab', rawText: text, tab: 'help' };
    }

    // 14. Navigation: Tabs and Views
    if (/schedule|timetable|calendar|الجدول|الجدول الدراسي|جدولي|جدول المحاضرات|افتح الجدول|ورني الجدول|روح للجدول/i.test(lower)) {
      return { type: 'navigate_tab', rawText: text, tab: 'schedule' };
    }
    if (/study plan|curriculum|degree roadmap|الخطة الدراسية|الخطة|خطتي|شجرة المواد|افتح الخطة|ورني الخطة|شيك الخطة/i.test(lower)) {
      return { type: 'navigate_tab', rawText: text, tab: 'plan' };
    }
    if (/transcript|academic record|السجل الأكاديمي|السجل|كشف الدرجات|سجلي|افتح السجل|ورني السجل|كشف درجاتي/i.test(lower)) {
      return { type: 'navigate_tab', rawText: text, tab: 'transcript' };
    }
    // Explicit tab navigation to Advisor/Help tab (only on explicit navigation verbs, never on knowledge questions)
    if (!isFacultyOrChair) {
      if (/^(?:open|go to|show|switch to|navigate to)\s+(?:advisor|help|assistance)\b/i.test(lower)) {
        return { type: 'navigate_tab', rawText: text, tab: 'help' };
      }
      if (/^(?:افتح|انتقل إلى|انتقل الى|روح إلى|روح الى)\s+(?:صفحة|تبويب|قسم)?\s*(?:المرشد|المساعدة|الدعم)/i.test(text)) {
        return { type: 'navigate_tab', rawText: text, tab: 'help' };
      }
    }

    // 15. Filter Department
    // Only execute department filter if the intent is explicitly to filter/view courses in that department
    // and NEVER for faculty inquiries, chair inquiries, or general academic questions.
    const isExplicitFilterVerb = /filter|show department|go to department|view department|display department|browse department|تصفية|عرض قسم|ورني قسم|افتح قسم|مقررات قسم|مواد قسم/i.test(lower);
    const isQuestionPhrase = /^(who|where|what|which|how|why|when|tell me|من|أين|اين|ما|ماذا|كيف|لماذا|هل|كم|عطني|اعطني|هات)\b/i.test(text.trim());

    if (!isFacultyOrChair && !isQuestionPhrase && detectedDept && !matchedCourseCode) {
      if (isExplicitFilterVerb || /^(?:department|dept|major|courses in|قسم|تخصص|مقررات|مواد)?\s*[\w\u0600-\u06FF\s]+$/i.test(text.trim())) {
        return { type: 'filter_department', rawText: text, department: detectedDept };
      }
    }

    // 16. Search Catalog
    if (/search|find|look for|بحث|ابحث عن/i.test(lower)) {
      const q = text
        .replace(/search for|search|find|look for|بحث عن|ابحث عن|ابحث/gi, '')
        .trim();
      return { type: 'search_catalog', rawText: text, searchQuery: q };
    }

    // 17. Theme toggle
    if (/dark mode|light mode|night mode|toggle theme|الوضع الداكن|الوضع الفاتح|المظهر الداكن|المظهر الفاتح|الوضع الليلي/i.test(lower)) {
      return { type: 'toggle_theme', rawText: text };
    }

    // 18. Language change
    if (/arabic|english|العربية|الإنجليزية|الانجليزية|لغة|عربي|إنجليزي|انجليزي|تغيير اللغة|حول للعربي|حول للإنجليزي|تكلم عربي|تكلم انجليزي/i.test(lower)) {
      let targetLang: 'ar' | 'en' | undefined = undefined;
      if (/arabic|العربية|عربي|للعربي|تكلم عربي/i.test(lower)) targetLang = 'ar';
      else if (/english|الإنجليزية|الانجليزية|إنجليزي|انجليزي|للإنجليزي|تكلم انجليزي/i.test(lower)) targetLang = 'en';
      return { type: 'change_language', rawText: text, targetLanguage: targetLang };
    }

    // 19. Draft Academic Requests & Emails (Level 2: Assistance)
    if (/draft|write|prepare|صيغ|صياغة|اكتب|جهز|إعداد خطاب/i.test(lower)) {
      if (/email|message|بريد|إيميل|ايميل|رسالة/i.test(lower)) {
        return {
          type: 'draft_academic_request',
          rawText: text,
          courseCode: matchedCourseCode,
          drafterType: 'PROFESSOR_EMAIL',
        };
      }
      if (/override|petition|استثناء|التماس/i.test(lower)) {
        return {
          type: 'draft_academic_request',
          rawText: text,
          courseCode: matchedCourseCode,
          drafterType: 'COURSE_OVERRIDE_PETITION',
        };
      }
      if (/appeal|grievance|تظلم|طعن|إعادة تصحيح/i.test(lower)) {
        return {
          type: 'draft_academic_request',
          rawText: text,
          courseCode: matchedCourseCode,
          drafterType: 'GRADE_APPEAL',
        };
      }
      if (/excuse|absence|عذر|غياب|تقرير طبي/i.test(lower)) {
        return {
          type: 'draft_academic_request',
          rawText: text,
          courseCode: matchedCourseCode,
          drafterType: 'ABSENCE_EXCUSE',
        };
      }
      if (/advisor|مرشد|إرشاد/i.test(lower)) {
        return {
          type: 'draft_academic_request',
          rawText: text,
          drafterType: 'ADVISOR_MESSAGE',
        };
      }
    }

    // 20. University Procedure & Policy Guidance (Level 1: Guidance)
    if (/how to|procedure|policy|guide|how do i|كيف|طريقة|إجراء|خطوات|شرح|لائحة|نظام/i.test(lower)) {
      if (/override|exception|استثناء|تجاوز سعة/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'academic-exception', courseCode: matchedCourseCode };
      }
      if (/register|add drop|تسجيل|حذف وإضافة|حذف واضافة/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'course-registration' };
      }
      if (/grade|gpa|درجات|معدل/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'semester-grades' };
      }
      if (/transcript|record|سجل|شهادة|إفادة/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'academic-records' };
      }
      if (/professor|faculty|instructor|دكتور|أستاذ|استاذ|ساعات مكتبية/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'contact-professors' };
      }
      if (/advisor|مرشد|إرشاد/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'academic-advising' };
      }
      if (/appeal|complaint|grievance|تظلم|شكوى|اعتراض/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'academic-complaints' };
      }
      if (/d2l|brightspace|بلاك بورد|منصة التعليم/i.test(lower)) {
        return { type: 'university_procedure_guide', rawText: text, guideId: 'd2l-platform' };
      }
    }

    // 21. Lookup Faculty Directory / Leadership (Level 3: Integration)
    if (isFacultyOrChair) {
      return { type: 'lookup_faculty', rawText: text };
    }

    // 22. Open University Portals (Level 3: Integration)
    if (/open d2l|افتح d2l|بوابة d2l|open sis|افتح البانر|افتح sis|open banner|البريد الجامعي|open outlook|open email/i.test(lower)) {
      return { type: 'open_portal', rawText: text };
    }

    // 23. Override petition (Unified 3-level trigger)
    if (/override|petition|استثناء|طلب استثناء|استثناء رئيس القسم/i.test(lower)) {
      return {
        type: 'open_override',
        rawText: text,
        courseCode: matchedCourseCode,
      };
    }

    // 20. List Subjects
    if (/all subjects|departments|majors|all courses|كل التخصصات|التخصصات المتاحة|جميع الأقسام|الكليات/i.test(lower)) {
      return { type: 'list_subjects', rawText: text };
    }

    // 21. Help
    if (/help|commands|what can you do|أوامر|ماذا تستطيع|تعليمات|مساعدة/i.test(lower)) {
      return { type: 'help', rawText: text };
    }

    return { type: 'unknown', rawText: text };
  }

  // --- Handlers ---

  public async handleDownloadMaterial(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): Promise<VoiceActionResult> {
    if (intent.courseCode) {
      const res = await academicMaterialsService.downloadCourseSyllabus(intent.courseCode);
      if (res.success) {
        context.showToast(`Downloading syllabus for ${intent.courseCode}`, 'success');
        return {
          success: true,
          intent: 'download_material',
          messageEn: `I have downloaded the official syllabus and learning outcomes for ${intent.courseCode} (${res.material.fileName}).`,
          messageAr: `تم تحميل التوصيف الأكاديمي الرسمي لمقرر ${intent.courseCode} (${res.material.fileName}) بنجاح.`,
          actionExecuted: `Downloaded ${res.material.fileName}`,
          actionBadge: { label: res.material.fileName, icon: 'download' },
          downloadedMaterial: res.material,
        };
      }
    }

    if (intent.materialType === 'study_plan' && intent.department) {
      const res = await academicMaterialsService.downloadStudyPlan(intent.department);
      if (res.success) {
        context.showToast(`Downloading study plan for ${intent.department}`, 'success');
        return {
          success: true,
          intent: 'download_material',
          messageEn: `I have downloaded the official degree study plan for ${intent.department} (${res.material.fileName}).`,
          messageAr: `تم تحميل الخطة الدراسية الرسمية لتخصص ${intent.department} بنجاح.`,
          actionExecuted: `Downloaded ${res.material.fileName}`,
          actionBadge: { label: res.material.fileName, icon: 'download' },
          downloadedMaterial: res.material,
        };
      }
    }

    // Search materials for a match
    const query = intent.courseCode || intent.department || intent.rawText;
    const matches = academicMaterialsService.searchMaterials(query);
    if (matches.length > 0) {
      const top = matches[0];
      await academicMaterialsService.downloadMaterial(top);
      context.showToast(`Downloading ${top.title}`, 'success');
      return {
        success: true,
        intent: 'download_material',
        messageEn: `I found and downloaded "${top.title}" (${top.fileName}).`,
        messageAr: `تم العثور على "${top.titleAr || top.title}" وتحميله (${top.fileName}) بنجاح.`,
        actionExecuted: `Downloaded ${top.fileName}`,
        actionBadge: { label: top.fileName, icon: 'download' },
        downloadedMaterial: top,
        matchedMaterials: matches.slice(0, 5),
      };
    }

    return {
      success: false,
      intent: 'download_material',
      messageEn: `I could not find a specific downloadable file for "${query}". Try asking for "download AI 418 syllabus" or "download study plan for SE".`,
      messageAr: `لم أعثر على ملف محدد لـ "${query}". يمكنك تجربة: "تحميل توصيف AI 418" أو "تحميل خطة هندسة البرمجيات".`,
      suggestedPrompts: [
        'Download AI 418 syllabus',
        'Download AI 305 lectures',
        'Download Math 303 materials',
        'Download Software Engineering study plan',
      ],
    };
  }

  public handleFindMaterials(
    intent: ParsedVoiceIntent,
    _context: VoiceAgentAppContext
  ): VoiceActionResult {
    const q = intent.courseCode || intent.department || intent.rawText;
    const matches = academicMaterialsService.searchMaterials(q);

    if (matches.length > 0) {
      return {
        success: true,
        intent: 'find_materials',
        messageEn: `I found ${matches.length} academic materials for ${q}. You can click any file to download it instantly.`,
        messageAr: `وجدت ${matches.length} من المواد والمصادر الأكاديمية لـ ${q}. يمكنك النقر على أي ملف لتحميله مباشرة.`,
        actionExecuted: `Found ${matches.length} materials for ${q}`,
        actionBadge: { label: `${matches.length} Resources Found`, icon: 'download' },
        matchedMaterials: matches,
      };
    }

    return {
      success: false,
      intent: 'find_materials',
      messageEn: `No materials found matching "${q}". Let me show you all available subjects.`,
      messageAr: `لم يتم العثور على مصادر لـ "${q}". سأعرض لك التخصصات المتاحة.`,
      suggestedPrompts: ['Show all subjects', 'Show AI 418 materials', 'Show Math 303 materials'],
    };
  }

  public handleNavigateTab(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    if (intent.tab === 'schedule') {
      context.setActiveTab('schedule');
      return {
        success: true,
        intent: 'navigate_tab',
        messageEn: 'Navigated to your weekly schedule and registration view.',
        messageAr: 'تم الانتقال إلى صفحة الجدول الدراسي والتسجيل.',
        actionExecuted: 'Switched to Weekly Schedule',
        actionBadge: { label: 'Weekly Schedule', icon: 'navigate' },
      };
    }
    if (intent.tab === 'plan') {
      context.setActiveTab('plan');
      return {
        success: true,
        intent: 'navigate_tab',
        messageEn: 'Navigated to the full degree study plan view.',
        messageAr: 'تم الانتقال إلى الخطة الدراسية للدرجة العلمية.',
        actionExecuted: 'Switched to Study Plan',
        actionBadge: { label: 'Study Plan View', icon: 'navigate' },
      };
    }
    if (intent.tab === 'transcript') {
      context.setIsTranscriptModalOpen(true);
      return {
        success: true,
        intent: 'navigate_tab',
        messageEn: 'Opened your official UPM student academic transcript.',
        messageAr: 'تم فتح السجل الأكاديمي الرسمي للطالب.',
        actionExecuted: 'Opened Academic Transcript',
        actionBadge: { label: 'Official Transcript', icon: 'navigate' },
      };
    }
    if (intent.tab === 'help') {
      context.setIsAiAdvisorOpen(true);
      return {
        success: true,
        intent: 'navigate_tab',
        messageEn: 'Opened Plan insights: your priority courses and term offerings.',
        messageAr: 'تم فتح رؤى الخطة: المقررات ذات الأولوية ودورية الطرح.',
        actionExecuted: 'Opened Plan Insights',
        actionBadge: { label: 'Plan insights', icon: 'navigate' },
      };
    }

    return {
      success: false,
      intent: 'navigate_tab',
      messageEn: 'I could not determine which view to navigate to.',
      messageAr: 'لم أتمكن من تحديد الصفحة المطلوبة.',
    };
  }

  public handleFilterDepartment(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const dept = intent.department || 'AI';
    context.setActiveTab('schedule');
    context.setActiveDept(dept);
    const deptName = KNOWN_DEPARTMENT_NAMES[dept] || dept;

    return {
      success: true,
      intent: 'filter_department',
      messageEn: `Filtered course catalog by ${deptName} (${dept}).`,
      messageAr: `تم تصفية المقررات لقسم ${deptName} (${dept}).`,
      actionExecuted: `Filtered by ${dept}`,
      actionBadge: { label: `${dept} Catalog`, icon: 'navigate' },
    };
  }

  public handleSearchCatalog(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const query = intent.searchQuery || '';
    context.setActiveTab('schedule');
    if (context.onSetSearchQuery) {
      context.onSetSearchQuery(query);
    }
    return {
      success: true,
      intent: 'search_catalog',
      messageEn: `Searching course catalog for "${query}".`,
      messageAr: `جاري البحث في دليل المقررات عن "${query}".`,
      actionExecuted: `Searched "${query}"`,
      actionBadge: { label: `Search: ${query}`, icon: 'navigate' },
    };
  }

  private handleAddCourse(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const code = intent.courseCode;
    if (!code) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: 'Please specify the course code you want to add, for example: "Add AI 305".',
        messageAr: 'يرجى تحديد رمز المادة التي ترغب في إضافتها، مثلاً: "إضافة AI 305".',
      };
    }

    // Direct execution bypass if requested explicitly
    if (/مباشرة|فوراً|بدون تأكيد|directly|immediately|without confirmation/i.test(intent.rawText)) {
      return this.executeDirectAddCourse(code, context);
    }

    return agentToolManager.proposeAddCourse(code, context);
  }

  public executeDirectAddCourse(
    code: string,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const allCourses = getAllCourses();
    const course = allCourses.find((c) => c.courseCode.toUpperCase() === code.toUpperCase());

    if (!course) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `Course ${code} was not found in the course catalog.`,
        messageAr: `لم يتم العثور على المقرر ${code} في دليل المقررات.`,
      };
    }

    // Check if already enrolled
    if (context.enrolledSections.some((s) => s.courseCode === course.courseCode)) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `You are already registered in ${course.courseCode}.`,
        messageAr: `أنت مسجل بالفعل في مقرر ${course.courseCode}.`,
      };
    }

    // Find an open lecture section
    const openSection = course.sections.find((s) => s.type === 'Lecture' || s.section.startsWith('L'));
    const candidateSection = openSection || course.sections[0];

    if (!candidateSection) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `There are currently no sections available for ${course.courseCode}.`,
        messageAr: `لا توجد شعب متاحة حالياً لمقرر ${course.courseCode}.`,
      };
    }

    // Check conflict
    const conflict = checkCoupledSectionConflict(candidateSection, course, context.enrolledSections);
    if (conflict.hasConflict) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `Cannot add ${course.courseCode}: ${conflict.conflictReason}`,
        messageAr: `تعذر إضافة ${course.courseCode}: ${conflict.conflictReason}`,
      };
    }

    // Check credit limit
    const prospectiveCredits = context.totalCredits + course.credits;
    const creditIssue = creditLimitIssue(prospectiveCredits, context.transcript, context.language);
    if (creditIssue) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `Credit limit reached: ${creditIssue}`,
        messageAr: `تجاوز الحد المسموح به للساعات: ${creditIssue}`,
      };
    }

    // Execute registration hands-free
    const issue = context.onSelectSection(candidateSection, course);
    if (issue) return { success: false, intent: 'add_course', messageEn: issue, messageAr: issue };

    return {
      success: true,
      intent: 'add_course',
      messageEn: `Successfully registered ${course.courseCode} (${candidateSection.section}) for ${course.credits} credit hours.`,
      messageAr: `تم تسجيل مقرر ${course.courseCode} (الشعبة ${candidateSection.section}) بنجاح بواقع ${course.credits} ساعات معتمدة.`,
      actionExecuted: `Enrolled ${course.courseCode}`,
      actionBadge: { label: `Registered ${course.courseCode}`, icon: 'enroll' },
    };
  }

  private handleDropCourse(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const code = intent.courseCode;
    if (!code) {
      return {
        success: false,
        intent: 'drop_course',
        messageEn: 'Please specify the course code to drop, e.g., "Drop AI 305".',
        messageAr: 'يرجى تحديد رمز المادة المطلوب حذفها، مثلاً: "حذف AI 305".',
      };
    }

    if (/مباشرة|فوراً|بدون تأكيد|directly|immediately|without confirmation/i.test(intent.rawText)) {
      return this.executeDirectDropCourse(code, context);
    }

    return agentToolManager.proposeDropCourse(code, context);
  }

  public executeDirectDropCourse(
    code: string,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const enrolled = context.enrolledSections.find(
      (s) => s.courseCode.toUpperCase() === code.toUpperCase()
    );

    if (!enrolled) {
      return {
        success: false,
        intent: 'drop_course',
        messageEn: `You are not currently enrolled in ${code}.`,
        messageAr: `أنت لست مسجلاً حالياً في مقرر ${code}.`,
      };
    }

    context.onDropSection(enrolled.crn);

    return {
      success: true,
      intent: 'drop_course',
      messageEn: `Successfully removed ${code} (${enrolled.section}) from your schedule.`,
      messageAr: `تم حذف مقرر ${code} (الشعبة ${enrolled.section}) من جدولك بنجاح.`,
      actionExecuted: `Dropped ${code}`,
      actionBadge: { label: `Dropped ${code}`, icon: 'check' },
    };
  }

  private handleClearSchedule(context: VoiceAgentAppContext): VoiceActionResult {
    return agentToolManager.proposeClearSchedule(context);
  }

  private handleConfirmRegistration(context: VoiceAgentAppContext): VoiceActionResult {
    if (context.enrolledSections.length === 0) {
      return {
        success: false,
        intent: 'confirm_registration',
        messageEn: 'Your schedule is currently empty. Please register in courses before confirming.',
        messageAr: 'جدولك فارغ حالياً. يرجى تسجيل المواد قبل التأكيد.',
      };
    }
    context.setIsConfirmModalOpen(true);
    return {
      success: true,
      intent: 'confirm_registration',
      messageEn: `Opened registration verification for ${context.enrolledSections.length} enrolled sections (${context.totalCredits} Credits).`,
      messageAr: `تم فتح شاشة تأكيد التسجيل لـ ${context.enrolledSections.length} شعب مسجلة (${context.totalCredits} ساعة).`,
      actionExecuted: 'Opened Registration Confirmation',
      actionBadge: { label: 'Confirm Registration', icon: 'check' },
    };
  }

  private handleExportSchedule(context: VoiceAgentAppContext): VoiceActionResult {
    if (context.enrolledSections.length === 0) {
      return {
        success: false,
        intent: 'export_schedule',
        messageEn: 'Your schedule has no registered courses to export.',
        messageAr: 'لا توجد مواد مسجلة لتصدير الجدول.',
      };
    }

    // Generate readable schedule summary and download
    const lines = [
      '# University of Prince Mugrin (UPM) - Fall 2026 Registered Schedule',
      `Student: ${context.currentUser?.name || 'Student'} (${context.currentUser?.id || ''})`,
      `Total Credits: ${context.totalCredits} Credits`,
      '------------------------------------------------------------',
      'CRN | Course Code | Course Title | Section | Days | Time | Room | Instructor',
      ...context.enrolledSections.map(
        (s) =>
          `${s.crn} | ${s.courseCode} | ${s.courseName} | ${s.section} | ${(s.days || []).join(',')} | ${s.startTime}-${s.endTime} | ${s.room} | ${s.instructor}`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `UPM_Schedule_${context.currentUser?.id || '2026'}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return {
      success: true,
      intent: 'export_schedule',
      messageEn: `Exported your registered weekly schedule (${context.totalCredits} credits).`,
      messageAr: `تم تصدير وتحميل جدولك الدراسي (${context.totalCredits} ساعة معتمدة).`,
      actionExecuted: 'Exported Schedule File',
      actionBadge: { label: 'Schedule Exported', icon: 'download' },
    };
  }

  private asksForEarnedCredits(text: string): boolean {
    const hasCreditUnit = /\b(?:credits?|hours?)\b|ساعات|ساع[ةه]/i.test(text);
    const hasCompletion = /\b(?:earned|completed|passed|accumulated)\b|اجتزت|اجتياز|ناجح|نجحت|أنجزت|انجزت|منجز[هة]|مجتاز|مكتسب|أكملت|اكملت|خلصت/i.test(text);
    return hasCreditUnit && hasCompletion;
  }

  public handleCheckCredits(context: VoiceAgentAppContext, question = ''): VoiceActionResult {
    if (this.asksForEarnedCredits(question)) {
      const earned = context.transcript?.totalCreditsEarned;
      if (earned === undefined || !Number.isFinite(earned)) {
        return {
          success: false,
          intent: 'check_credits',
          messageEn: 'Your academic record does not show an earned credit total. Open or import your transcript to check it.',
          messageAr: 'إجمالي الساعات المجتازة غير متاح في سجلك. افتح سجلك الأكاديمي أو استورده للتحقق منه.',
        };
      }
      return {
        success: true,
        intent: 'check_credits',
        messageEn: `You have earned ${earned} credits according to your academic record.`,
        messageAr: `اجتزت ${earned} ساعة معتمدة بحسب سجلك الأكاديمي.`,
        actionBadge: { label: context.language === 'ar' ? `${earned} ساعة مجتازة` : `${earned} earned credits`, icon: 'info' },
      };
    }

    const remaining = Math.max(context.maxCredits - context.totalCredits, 0);
    return {
      success: true,
      intent: 'check_credits',
      messageEn: `You currently have ${context.totalCredits} registered credits out of your allowed maximum of ${context.maxCredits} credits (${remaining} remaining).`,
      messageAr: `لديك حالياً ${context.totalCredits} ساعة مسجلة من أصل ${context.maxCredits} ساعة معتمدة مسموح بها (متبقي ${remaining} ساعة).`,
      actionExecuted: `Checked Credits: ${context.totalCredits}/${context.maxCredits}`,
      actionBadge: { label: `${context.totalCredits} / ${context.maxCredits} Cr`, icon: 'check' },
    };
  }

  public handleCheckGpa(context: VoiceAgentAppContext): VoiceActionResult {
    const gpa = context.transcript?.cumulativeGpa?.toFixed(2) ?? '—';
    const credits = context.transcript?.totalCreditsEarned ?? 0;
    return {
      success: true,
      intent: 'check_gpa',
      messageEn: `Your cumulative GPA is ${gpa} with ${credits} total credits earned to date.`,
      messageAr: `معدلك التراكمي هو ${gpa} مع اجتياز ${credits} ساعة معتمدة حتى الآن.`,
      actionExecuted: `GPA: ${gpa}`,
      actionBadge: { label: `GPA ${gpa}`, icon: 'info' },
    };
  }

  public handleRecommendCourses(context: VoiceAgentAppContext): VoiceActionResult {
    context.setActiveTab('plan');
    return {
      success: true,
      intent: 'recommend_courses',
      messageEn:
        'I recommend checking your next bottleneck courses in your degree plan. Switched to Study Plan view to highlight your prerequisite chain.',
      messageAr:
        'أنصحك بالتركيز على مقررات سلاسل المتطلبات الأساسية. تم الانتقال إلى الخطة الدراسية لتوضيح مسار تقدمك الأكاديمي.',
      actionExecuted: 'Opened Study Plan Advising',
      actionBadge: { label: 'Recommended Plan', icon: 'navigate' },
    };
  }

  public handleCheckPrerequisites(
    intent: ParsedVoiceIntent,
    _context: VoiceAgentAppContext
  ): VoiceActionResult {
    const code = intent.courseCode || 'AI 418';
    return {
      success: true,
      intent: 'check_prerequisites',
      messageEn: `For ${code}, please ensure you have completed all foundational courses. You can submit an override petition if you need special permission.`,
      messageAr: `لمقرر ${code}، يرجى التأكد من اجتياز المقررات التأسيسية. يمكنك رفع طلب استثناء مسبق في حال الحاجة لموافقة رئيس القسم.`,
      actionExecuted: `Prerequisite Check: ${code}`,
      actionBadge: { label: `Prereq: ${code}`, icon: 'info' },
      suggestedPrompts: [`Open override petition for ${code}`, `Download syllabus for ${code}`],
    };
  }

  public handleListSubjects(_context: VoiceAgentAppContext): VoiceActionResult {
    const subjects = academicMaterialsService.getAllSubjects();
    const count = subjects.length;
    return {
      success: true,
      intent: 'list_subjects',
      messageEn: `The university portal provides access to all ${count} academic departments across Engineering, Computing, Sciences, and General Education.`,
      messageAr: `توفر البوابة إمكانية الوصول إلى جميع الأقسام الأكاديمية البالغ عددها ${count} قسماً في كليات الهندسة، الحاسبات، العلوم والدراسات العامة.`,
      actionExecuted: `Listed ${count} Subjects`,
      actionBadge: { label: `${count} Subjects Available`, icon: 'info' },
    };
  }

  private handleToggleTheme(
    _intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    context.setDarkTheme((prev) => !prev);
    const newTheme = !context.darkTheme ? 'Dark Mode' : 'Light Mode';
    return {
      success: true,
      intent: 'toggle_theme',
      messageEn: `Switched interface appearance to ${newTheme}.`,
      messageAr: `تم تغيير مظهر الواجهة بنجاح.`,
      actionExecuted: `Toggled Theme to ${newTheme}`,
      actionBadge: { label: newTheme, icon: 'theme' },
    };
  }

  private handleChangeLanguage(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const nextLang = intent.targetLanguage || (context.language === 'ar' ? 'en' : 'ar');
    context.setLanguage(nextLang);
    return {
      success: true,
      intent: 'change_language',
      messageEn: nextLang === 'en' ? 'Switched system language to English.' : 'تم تغيير لغة النظام إلى اللغة العربية بنجاح.',
      messageAr: nextLang === 'ar' ? 'تم تغيير لغة النظام إلى اللغة العربية بنجاح.' : 'Switched system language to English.',
      actionExecuted: `Language: ${nextLang.toUpperCase()}`,
      actionBadge: { label: nextLang === 'ar' ? 'العربية' : 'English', icon: 'info' },
    };
  }

  public handleOpenOverride(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const courseCode = intent.courseCode || 'AI 418';
    const crn = '10842';

    // 1. Level 1 Guidance: Retrieve official procedure
    const guide = universityAssistanceService.getProcedureById('academic-exception');

    // 2. Level 2 Assistance: Generate custom draft
    const draft = universityAssistanceService.generateCustomDraft(
      {
        type: 'COURSE_OVERRIDE_PETITION',
        courseCode,
        crn,
        reason: 'graduating-senior',
      },
      context.currentUser
    );

    // 3. Level 3 Integration: Trigger Screen S4 override petition modal
    if (context.onOpenOverrideModal) {
      context.onOpenOverrideModal(
        courseCode,
        'Human-Computer Interaction',
        crn
      );
    }

    return {
      success: true,
      intent: 'open_override',
      assistanceLevel: 'INTEGRATION',
      procedureGuide: guide,
      generatedDraft: draft,
      messageEn: `Capacity and prerequisite overrides are decided by the Department Chair. I have prepared your petition draft and opened the official Screen S4 form for you to confirm submission.`,
      messageAr: `يقرر رئيس القسم استثناءات السعة والمتطلبات السابقة. لقد قمت بإعداد صياغة الالتماس الرسمية وفتح نموذج الشاشة S4 لتأكيد الإرسال وحفظ سلتك.`,
      actionExecuted: `Opened Override Petition & Prepared Draft for ${courseCode}`,
      actionBadge: { label: `S4 Override: ${courseCode}`, icon: 'enroll' },
      suggestedPrompts: [
        `Confirm override for ${courseCode}`,
        `Email Dr. Othman Soufan`,
        `Check my academic standing`,
      ],
    };
  }

  public handleUniversityProcedureGuide(
    intent: ParsedVoiceIntent,
    _context: VoiceAgentAppContext
  ): VoiceActionResult {
    const guideId = intent.guideId || 'academic-exception';
    const guide =
      universityAssistanceService.getProcedureById(guideId) ||
      universityAssistanceService.getAllProcedures()[0];

    return {
      success: true,
      intent: 'university_procedure_guide',
      assistanceLevel: 'GUIDANCE',
      procedureGuide: guide,
      portalUrl: guide.officialPortalUrl,
      messageEn: `[UPM Policy Guidance: ${guide.titleEn}] ${guide.officialPolicyEn} Recommended next step: ${guide.stepsEn[0]}`,
      messageAr: `[دليل جامعة الأمير مقرن: ${guide.titleAr}] ${guide.officialPolicyAr} الخطوة التالية الموصى بها: ${guide.stepsAr[0]}`,
      actionExecuted: `Guided on ${guide.titleEn}`,
      actionBadge: { label: guide.category, icon: 'info' },
      suggestedPrompts: [
        `Draft request for ${intent.courseCode || 'AI 418'}`,
        `Open official portal`,
        `How to register courses?`,
      ],
    };
  }

  public handleDraftAcademicRequest(
    intent: ParsedVoiceIntent,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const drafterType = (intent.drafterType as DrafterType) || 'COURSE_OVERRIDE_PETITION';
    const draft = universityAssistanceService.generateCustomDraft(
      {
        type: drafterType,
        courseCode: intent.courseCode || 'AI 418',
        crn: '10842',
        reason: 'graduating-senior',
      },
      context.currentUser
    );

    return {
      success: true,
      intent: 'draft_academic_request',
      assistanceLevel: 'ASSISTANCE',
      generatedDraft: draft,
      portalUrl: draft.officialPortalUrl,
      messageEn: `I have prepared a professional ${draft.titleEn} formatted specifically for Prince Mugrin University. You can review, copy, or submit it through the official channel.`,
      messageAr: `لقد قمت بصياغة ${draft.titleAr} وفق المعايير الأكاديمية لجامعة الأمير مقرن. يمكنك مراجعتها، نسخها، أو إرسالها عبر القناة المعتمدة.`,
      actionExecuted: `Drafted ${draft.titleEn}`,
      actionBadge: { label: 'Draft Prepared', icon: 'check' },
      suggestedPrompts: [
        'Open in mail client',
        'Submit override petition',
        'Contact academic advisor',
      ],
    };
  }

  public handleLookupFaculty(
    intent: ParsedVoiceIntent,
    _context: VoiceAgentAppContext
  ): VoiceActionResult {
    const raw = intent.rawText;
    const results = universityAssistanceService.searchFaculty(raw);
    const faculty = results[0] || universityAssistanceService.searchFaculty('')[0];

    return {
      success: true,
      intent: 'lookup_faculty',
      assistanceLevel: 'INTEGRATION',
      messageEn: `${faculty.nameEn} (${faculty.titleEn}) is in ${faculty.officeLocation}. Office hours: ${faculty.officeHoursEn}. Official email: ${faculty.email}.`,
      messageAr: `${faculty.nameAr} (${faculty.titleAr}) - مقر المكتب: ${faculty.officeLocation}. الساعات المكتبية: ${faculty.officeHoursAr}. البريد الجامعي: ${faculty.email}.`,
      actionExecuted: `Found faculty record for ${faculty.nameEn}`,
      actionBadge: { label: faculty.nameEn.split(' ')[1] || 'Faculty', icon: 'info' },
      suggestedPrompts: [
        `Write email to ${faculty.nameEn}`,
        `Draft exception for ${faculty.coursesTaught[0] || 'AI 418'}`,
      ],
    };
  }

  private handleOpenPortal(
    intent: ParsedVoiceIntent,
    _context: VoiceAgentAppContext
  ): VoiceActionResult {
    const lower = intent.rawText.toLowerCase();
    let endpoint = universityAssistanceService.getEndpointById('upm-d2l-lms');

    if (/sis|banner|بانر|تسجيل/i.test(lower)) {
      endpoint = universityAssistanceService.getEndpointById('upm-sis-banner');
    } else if (/email|outlook|بريد/i.test(lower)) {
      endpoint = universityAssistanceService.getEndpointById('upm-student-email');
    } else if (/registrar|قبول|تسجيل/i.test(lower)) {
      endpoint = universityAssistanceService.getEndpointById('upm-registrar-portal');
    }

    if (typeof window !== 'undefined' && endpoint?.url) {
      window.open(endpoint.url, '_blank', 'noopener,noreferrer');
    }

    return {
      success: true,
      intent: 'open_portal',
      assistanceLevel: 'INTEGRATION',
      portalUrl: endpoint?.url,
      messageEn: `Opened ${endpoint?.nameEn} (${endpoint?.url}). Log in with your UPM credentials (@upm.edu.sa) to proceed.`,
      messageAr: `تم فتح ${endpoint?.nameAr} (${endpoint?.url}). يمكنك تسجيل الدخول بحسابك الجامعي (@upm.edu.sa).`,
      actionExecuted: `Opened ${endpoint?.nameEn}`,
      actionBadge: { label: endpoint?.serviceCategory || 'Portal', icon: 'navigate' },
    };
  }

  public handleGreeting(context: VoiceAgentAppContext): VoiceActionResult {
    const studentName = context.currentUser?.name || 'يا بطل';
    return {
      success: true,
      intent: 'greeting',
      messageAr: `أهلاً بك ${studentName}! أنا زياد، المساعد الذكي لجامعة الأمير مقرن. يسعدني جداً التحدث معك ومساعدتك في تسجيل المقررات، إرشادك في اللوائح والأنظمة، أو تحميل المناهج. كيف يمكنني خدمتك اليوم؟`,
      messageEn: `Hello ${context.currentUser?.name || 'there'}! I am Ziyad, your academic assistant for Prince Mugrin University. I am happy to help you with course registration, university procedures, or downloading materials. How can I assist you today?`,
      actionExecuted: 'Greeted student',
      actionBadge: { label: 'تحية ترحيبية • Greeting', icon: 'info' },
      suggestedPrompts: [
        'كيف أطلب استثناء سعة شعبة؟',
        'تحميل توصيف مقرر AI 418',
        'صيغ لي طلب استثناء لمقرر AI 418',
        'كم عدد ساعاتي ومعدلي؟',
      ],
    };
  }

  public handleIdentityInfo(_context: VoiceAgentAppContext): VoiceActionResult {
    return {
      success: true,
      intent: 'identity_info',
      messageAr: `أنا "زياد"، المساعد الأكاديمي لطلاب جامعة الأمير مقرن (UPM). أتحدث العربية والإنجليزية والأردية والإندونيسية والتركية والبنغالية والفارسية والفرنسية واليابانية والكورية والإسبانية والروسية والصينية والهندية، وأساعدك عبر 3 مستويات:
1. مستوى الإرشاد (Guidance): شرح كافة اللوائح والإجراءات الأكاديمية خطوة بخطوة.
2. مستوى المساعدة (Assistance): صياغة خطابات التماس ونماذج بريد رسمية موجهة لعمادة الكلية ورؤساء الأقسام.
3. مستوى الربط بالأنظمة (Integration): التحقق المباشر من السجل الأكاديمي ومعدلك وساعاتك، وتحميل المناهج الدراسية لأكثر من 40 مقرراً.`,
      messageEn: `I am "Ziyad", the academic assistant for Prince Mugrin University (UPM) students. I speak Arabic, English, Urdu, Indonesian, Turkish, Bengali, Persian, French, Japanese, Korean, Spanish, Russian, Chinese and Hindi, and I help on 3 levels:
1. Guidance: Step-by-step procedures for university bylaws and requests.
2. Assistance: Preparing official petition drafts and faculty emails.
3. Integration: Real-time academic transcript checks, credit analysis, and syllabus downloads for over 40 courses.`,
      actionExecuted: 'Provided identity details',
      actionBadge: { label: 'نبذة عن زياد • About Ziyad', icon: 'info' },
      suggestedPrompts: [
        'خدمات ولوائح الجامعة',
        'تحميل الخطة الدراسية',
        'التحقق من المعدل والساعات',
      ],
    };
  }

  public handleGratitude(_context: VoiceAgentAppContext): VoiceActionResult {
    return {
      success: true,
      intent: 'gratitude',
      messageAr: 'على الرحب والسعة دائماً! أنا في خدمتك دائماً، وأتمنى لك فصلاً دراسياً حافلاً بالتميز والدرجات العالية في جامعة الأمير مقرن.',
      messageEn: 'You are most welcome! I am always at your service, wishing you an outstanding semester with top grades at Prince Mugrin University.',
      actionExecuted: 'Acknowledged gratitude',
      actionBadge: { label: 'العفو • Welcome', icon: 'info' },
    };
  }

  public handleFarewell(_context: VoiceAgentAppContext): VoiceActionResult {
    return {
      success: true,
      intent: 'farewell',
      messageAr: 'في أمان الله وحفظه! أتمنى لك يوماً دراسياً موفقاً وإنجازات رائعة. يمكنك استدعائي في أي لحظة بالضغط على زر زياد أو الاختصار Alt+V.',
      messageEn: 'Goodbye and take care! Wishing you great success in your studies. You can call me anytime by clicking my button or pressing Alt+V.',
      actionExecuted: 'Said farewell',
      actionBadge: { label: 'مع السلامة • Goodbye', icon: 'info' },
    };
  }

  public handleHelp(_context: VoiceAgentAppContext): VoiceActionResult {
    return {
      success: true,
      intent: 'help',
      messageEn:
        'I am your AI Academic Agent. You can say: "Download AI 418 syllabus", "Download AI 305 lectures", "Show weekly schedule", "Add course AI 305", "Check credits", "Switch to dark mode", or "List all subjects".',
      messageAr:
        'أنا مرشدك الأكاديمي الذكي. يمكنك القول: "تحميل توصيف AI 418"، "تحميل محاضرات AI 305"، "عرض الجدول"، "إضافة مادة AI 305"، "كم عدد ساعاتي"، أو "تفعيل الوضع الداكن".',
      suggestedPrompts: [
        'Download AI 418 syllabus',
        'Download AI 305 lectures',
        'Download Math 303 materials',
        'Show weekly schedule',
        'Add AI 305',
        'Check credits',
        'Toggle dark mode',
      ],
    };
  }

  public async handleFuzzyFallback(
    raw: string,
    _context: VoiceAgentAppContext
  ): Promise<VoiceActionResult> {
    // Check if user is searching for materials
    const matches = academicMaterialsService.searchMaterials(raw);
    if (matches.length > 0) {
      const top = matches[0];
      await academicMaterialsService.downloadMaterial(top);
      return {
        success: true,
        intent: 'find_materials',
        messageEn: `I found and downloaded "${top.title}".`,
        messageAr: `تم العثور على "${top.titleAr || top.title}" وتحميله.`,
        actionExecuted: `Downloaded ${top.fileName}`,
        actionBadge: { label: top.fileName, icon: 'download' },
        downloadedMaterial: top,
        matchedMaterials: matches,
      };
    }

    const isArabicInput = voiceService.detectLanguage(raw) === 'ar';
    return {
      success: false,
      intent: 'unknown',
      messageEn: `I understand you are asking about "${raw}". You can ask me to register courses, download syllabi, explain university procedures, or draft official petitions. Say "Help" for options.`,
      messageAr: `فهمت استفسارك حول "${raw}". بصفتي رفيقك الأكاديمي في جامعة الأمير مقرن، يمكنك سؤالي عن: تسجيل المقررات، إرشادك في اللوائح الجامعية، صياغة خطابات استثناء، تحميل توصيفات المواد، أو فحص سجلك ومعدلك. قل "مساعدة" لعرض القائمة الكاملة.`,
      suggestedPrompts: isArabicInput ? [
        'كيف أطلب استثناء سعة شعبة؟',
        'تحميل توصيف مقرر AI 418',
        'أين مكتب دكتور عثمان صوفان؟',
        'كم عدد ساعاتي ومعدلي؟',
      ] : [
        'Download AI 418 syllabus',
        'Show weekly schedule',
        'Show study plan',
        'Check credits',
      ],
    };
  }
}

export const voiceAgentEngine = new VoiceAgentEngine();
