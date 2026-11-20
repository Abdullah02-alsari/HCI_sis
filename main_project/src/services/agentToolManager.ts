import type { Course, CourseSection } from '../types/course';
import type { VoiceActionResult } from '../types/voiceAgent';
import type { VoiceAgentAppContext } from './voiceAgentEngine';
import { getAllCourses } from '../data/coursesData';
import { checkCoupledSectionConflict } from '../utils/conflictDetector';
import { creditLimitIssue } from '../utils/creditPolicy';
import { normalizeCourseCode } from '../utils/studyPlan';
import { academicRagKnowledge } from './academicRagKnowledge';

export type ToolCategory = 'read_only' | 'reversible_preference' | 'academic_mutation';

export interface ToolDefinition {
  name: string;
  category: ToolCategory;
  descriptionEn: string;
  descriptionAr: string;
  requiresConfirmation: boolean;
  parameters: Array<{
    name: string;
    type: 'string' | 'number' | 'boolean';
    required: boolean;
    description: string;
  }>;
}

export interface PendingMutation {
  id: string;
  type: 'add_course' | 'drop_course' | 'clear_schedule';
  courseCode?: string;
  sectionCrn?: string;
  section?: CourseSection;
  course?: Course;
  credits?: number;
  createdAt: number;
}

export class AgentToolManager {
  private tools: Map<string, ToolDefinition> = new Map();
  private activePendingMutation: PendingMutation | null = null;

  constructor() {
    this.registerCoreTools();
  }

  private registerCoreTools() {
    const list: ToolDefinition[] = [
      {
        name: 'navigate_tab',
        category: 'read_only',
        descriptionEn: 'Switch application view between schedule, plan, transcript, or advisor',
        descriptionAr: 'الانتقال بين واجهات الجدول، الخطة، السجل الأكاديمي، أو المرشد',
        requiresConfirmation: false,
        parameters: [{ name: 'tab', type: 'string', required: true, description: 'Target tab name' }],
      },
      {
        name: 'search_catalog',
        category: 'read_only',
        descriptionEn: 'Search course catalog by course code, keyword, or title',
        descriptionAr: 'البحث في دليل المقررات بالرمز أو الكلمة المفتاحية',
        requiresConfirmation: false,
        parameters: [{ name: 'query', type: 'string', required: true, description: 'Search keywords' }],
      },
      {
        name: 'filter_department',
        category: 'read_only',
        descriptionEn: 'Filter active courses by university department',
        descriptionAr: 'تصفية المقررات المعروضة حسب القسم الأكاديمي',
        requiresConfirmation: false,
        parameters: [{ name: 'department', type: 'string', required: true, description: 'Department code e.g. AI, EE' }],
      },
      {
        name: 'inspect_schedule',
        category: 'read_only',
        descriptionEn: 'Inspect student enrolled sections, total credits, and time schedule',
        descriptionAr: 'استعراض المقررات المسجلة في جدول الطالب وإجمالي الساعات',
        requiresConfirmation: false,
        parameters: [],
      },
      {
        name: 'audit_progress',
        category: 'read_only',
        descriptionEn: 'Audit degree study plan, remaining credits, and bottleneck courses',
        descriptionAr: 'تدقيق الخطة الدراسية وحساب الساعات المتبقية والمقررات المعطلة',
        requiresConfirmation: false,
        parameters: [{ name: 'majorCode', type: 'string', required: false, description: 'Major code e.g. AI' }],
      },
      {
        name: 'calculate_gpa',
        category: 'read_only',
        descriptionEn: 'Calculate What-If GPA projection or required grades for target GPA',
        descriptionAr: 'حساب المعدل التراكمي الافتراضي والدرجات المطلوبة للمعدل المستهدف',
        requiresConfirmation: false,
        parameters: [
          { name: 'targetGrade', type: 'string', required: false, description: 'Hypothetical grade e.g. B+' },
          { name: 'credits', type: 'number', required: false, description: 'Hypothetical credits' },
        ],
      },
      {
        name: 'check_course_fit',
        category: 'read_only',
        descriptionEn: 'Verify whether a course section fits schedule without time conflicts or credit violations',
        descriptionAr: 'التحقق من ملاءمة الشعبة للجدول دون تعارض زمني أو تجاوز للساعات',
        requiresConfirmation: false,
        parameters: [
          { name: 'courseCode', type: 'string', required: true, description: 'Course code e.g. AI 418' },
          { name: 'crn', type: 'string', required: false, description: 'Specific section CRN' },
        ],
      },
      {
        name: 'lookup_faculty',
        category: 'read_only',
        descriptionEn: 'Lookup professor office location, contact, and official verification status',
        descriptionAr: 'الاستعلام عن مكتب عضو هيئة التدريس والتواصل وحالة التوثيق',
        requiresConfirmation: false,
        parameters: [{ name: 'name', type: 'string', required: true, description: 'Faculty name' }],
      },
      {
        name: 'lookup_campus_location',
        category: 'read_only',
        descriptionEn: 'Lookup campus deanship, clinic, or facility building and room',
        descriptionAr: 'الاستعلام عن موقع العمادة أو العيادة أو المرفق في الحرم الجامعي',
        requiresConfirmation: false,
        parameters: [{ name: 'facility', type: 'string', required: true, description: 'Facility name' }],
      },
      {
        name: 'toggle_theme',
        category: 'reversible_preference',
        descriptionEn: 'Toggle between dark and light appearance modes',
        descriptionAr: 'التبديل بين المظهر الداكن والفاتح',
        requiresConfirmation: false,
        parameters: [],
      },
      {
        name: 'change_language',
        category: 'reversible_preference',
        descriptionEn: 'Switch interface language between Arabic and English',
        descriptionAr: 'تغيير لغة الواجهة بين العربية والإنجليزية',
        requiresConfirmation: false,
        parameters: [{ name: 'language', type: 'string', required: true, description: 'ar or en' }],
      },
      {
        name: 'propose_add_course',
        category: 'academic_mutation',
        descriptionEn: 'Propose adding a course to schedule, validating conflicts and staging for confirmation',
        descriptionAr: 'اقتراح تسجيل مقرر في الجدول، مع فحص التعارض وطلب التأكيد',
        requiresConfirmation: true,
        parameters: [{ name: 'courseCode', type: 'string', required: true, description: 'Course code' }],
      },
      {
        name: 'propose_drop_course',
        category: 'academic_mutation',
        descriptionEn: 'Propose dropping an enrolled course from schedule, staging for confirmation',
        descriptionAr: 'اقتراح حذف مقرر مسجل من الجدول مع طلب التأكيد',
        requiresConfirmation: true,
        parameters: [{ name: 'courseCode', type: 'string', required: true, description: 'Course code to drop' }],
      },
      {
        name: 'propose_clear_schedule',
        category: 'academic_mutation',
        descriptionEn: 'Propose clearing all registered sections, staging for explicit confirmation',
        descriptionAr: 'اقتراح مسح جميع المقررات المسجلة مع طلب تأكيد مسبق',
        requiresConfirmation: true,
        parameters: [],
      },
    ];

    for (const t of list) {
      this.tools.set(t.name, t);
    }
  }

  public getTool(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  public getAllTools(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  public getPendingMutation(): PendingMutation | null {
    return this.activePendingMutation;
  }

  public setPendingMutation(mutation: PendingMutation | null): void {
    this.activePendingMutation = mutation;
  }

  public cancelPendingMutation(): { success: boolean; messageEn: string; messageAr: string } {
    if (!this.activePendingMutation) {
      return {
        success: true,
        messageEn: 'No pending action was staged.',
        messageAr: 'لا توجد عملية معلقة لإلغائها.',
      };
    }
    const mutation = this.activePendingMutation;
    this.activePendingMutation = null;
    return {
      success: true,
      messageEn: `Cancelled pending action for ${mutation.courseCode || 'schedule mutation'}.`,
      messageAr: `تم إلغاء العملية المعلقة لـ ${mutation.courseCode || 'تعديل الجدول'}.`,
    };
  }

  /**
   * Stages a proposed course registration, validating conflicts & prerequisites,
   * and generating explicit confirmation prompt before mutating state.
   */
  public proposeAddCourse(
    courseCode: string,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const cleanCode = normalizeCourseCode(courseCode);
    const allCourses = getAllCourses();
    const course = allCourses.find((c) => normalizeCourseCode(c.courseCode) === cleanCode);

    if (!course) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `Course ${courseCode} was not found in the course catalog.`,
        messageAr: `لم يتم العثور على المقرر ${courseCode} في دليل المقررات.`,
        provenance: 'verified_sis',
      };
    }

    // Check if already registered
    const existing = context.enrolledSections.find((s) => normalizeCourseCode(s.courseCode) === cleanCode);
    if (existing) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `You are already registered in ${course.courseCode} (Section ${existing.section}, CRN ${existing.crn}).`,
        messageAr: `أنت مسجل بالفعل في مقرر ${course.courseCode} (شعبة ${existing.section}، رقم ${existing.crn}).`,
        provenance: 'verified_sis',
      };
    }

    // Prerequisite check against student transcript
    const prereqData = academicRagKnowledge.getPrerequisites(cleanCode, context.currentUser?.department);
    if (prereqData && prereqData.prerequisites && prereqData.prerequisites.length > 0) {
      const passedCodes = new Set<string>();
      if (context.transcript && Array.isArray(context.transcript.terms)) {
        for (const term of context.transcript.terms) {
          for (const c of term.courses) {
            const g = (c.grade || '').trim().toUpperCase();
            if (c.status === 'Passed' || (g && g !== 'F' && g !== 'DN' && g !== 'IP' && g !== 'W')) {
              passedCodes.add(normalizeCourseCode(c.courseCode));
            }
          }
        }
      }
      const unfulfilled = prereqData.prerequisites.filter((p) => !passedCodes.has(normalizeCourseCode(p)));
      if (unfulfilled.length > 0) {
        return {
          success: false,
          intent: 'add_course',
          messageEn: `Cannot register ${course.courseCode}: You have not satisfied the mandatory prerequisite(s): ${unfulfilled.join(', ')}.`,
          messageAr: `تعذر تسجيل مقرر ${course.courseCode}: لم تجتز المتطلب(ات) السابق(ة) الإجباري(ة): ${unfulfilled.join('، ')}.`,
          provenance: 'official_bylaw',
        };
      }
    }

    // Candidate open section
    const candidateSection = course.sections.find((s) => s.type === 'Lecture' || s.section.startsWith('L')) || course.sections[0];
    if (!candidateSection) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `There are currently no sections offered for ${course.courseCode}.`,
        messageAr: `لا توجد شعب مطروحة حالياً لمقرر ${course.courseCode}.`,
        provenance: 'verified_sis',
      };
    }

    // Conflict check
    const conflict = checkCoupledSectionConflict(candidateSection, course, context.enrolledSections);
    if (conflict.hasConflict) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `Cannot register ${course.courseCode}: ${conflict.conflictReason}`,
        messageAr: `تعذر تسجيل ${course.courseCode}: ${conflict.conflictReason}`,
        provenance: 'verified_sis',
      };
    }

    // Credit limit check
    const prospectiveCredits = context.totalCredits + course.credits;
    const creditIssue = creditLimitIssue(prospectiveCredits, context.transcript, context.language);
    if (creditIssue) {
      return {
        success: false,
        intent: 'add_course',
        messageEn: `Registration blocked by credit limit: ${creditIssue}`,
        messageAr: `تجاوز الحد المسموح به للساعات: ${creditIssue}`,
        provenance: 'official_bylaw',
      };
    }

    // Stage pending mutation
    const mutationId = `mut-${Date.now()}`;
    this.activePendingMutation = {
      id: mutationId,
      type: 'add_course',
      courseCode: course.courseCode,
      sectionCrn: candidateSection.crn,
      section: candidateSection,
      course,
      credits: course.credits,
      createdAt: Date.now(),
    };

    const daysText = candidateSection.days.join('/');
    const timeText = `${candidateSection.startTime}-${candidateSection.endTime}`;

    return {
      success: true,
      intent: 'add_course',
      requiresConfirmation: true,
      pendingActionId: mutationId,
      provenance: 'verified_sis',
      messageEn: `I checked ${course.courseCode} (Section ${candidateSection.section}, CRN ${candidateSection.crn}, ${daysText} ${timeText}). It has NO schedule conflicts and brings your total to ${prospectiveCredits} credits. Do you confirm registering this course? Reply "Confirm" to finalize.`,
      messageAr: `تحققت من مقرر ${course.courseCode} (شعبة ${candidateSection.section}، رقم ${candidateSection.crn}، أيام ${daysText} ${timeText}). لا يوجد أي تعارض في جدولك وسيرتفع مجموع ساعاتك إلى ${prospectiveCredits} ساعة. هل تؤكد التسجيل؟ (قل "أكد" أو "نعم" لإتمام التسجيل).`,
      actionBadge: {
        label: `Confirm Add: ${course.courseCode}`,
        icon: 'confirm',
      },
      suggestedPrompts: [
        'Confirm registration',
        'أكد التسجيل',
        'Cancel',
        'إلغاء',
      ],
    };
  }

  /**
   * Stages a proposed course drop, requiring explicit confirmation.
   */
  public proposeDropCourse(
    courseCode: string,
    context: VoiceAgentAppContext
  ): VoiceActionResult {
    const cleanCode = normalizeCourseCode(courseCode);
    const enrolled = context.enrolledSections.find((s) => normalizeCourseCode(s.courseCode) === cleanCode);

    if (!enrolled) {
      return {
        success: false,
        intent: 'drop_course',
        messageEn: `You are not currently enrolled in ${courseCode}.`,
        messageAr: `أنت غير مسجل حالياً في مقرر ${courseCode}.`,
        provenance: 'verified_sis',
      };
    }

    const mutationId = `mut-drop-${Date.now()}`;
    this.activePendingMutation = {
      id: mutationId,
      type: 'drop_course',
      courseCode: enrolled.courseCode,
      sectionCrn: enrolled.crn,
      credits: enrolled.credits,
      createdAt: Date.now(),
    };

    return {
      success: true,
      intent: 'drop_course',
      requiresConfirmation: true,
      pendingActionId: mutationId,
      provenance: 'verified_sis',
      messageEn: `Are you sure you want to drop ${enrolled.courseCode} (${enrolled.courseName}, ${enrolled.credits} Cr, Section ${enrolled.section})? This will reduce your schedule to ${context.totalCredits - enrolled.credits} credits. Reply "Confirm" to proceed.`,
      messageAr: `هل أنت متأكد من رغبتك في حذف مقرر ${enrolled.courseCode} (${enrolled.courseName}، ${enrolled.credits} ساعات، شعبة ${enrolled.section})؟ سينخفض مجموع ساعاتك إلى ${context.totalCredits - enrolled.credits} ساعة. (قل "أكد" أو "نعم" لإتمام الحذف).`,
      actionBadge: {
        label: `Confirm Drop: ${enrolled.courseCode}`,
        icon: 'alert',
      },
      suggestedPrompts: [
        'Confirm drop',
        'أكد الحذف',
        'Cancel',
        'إلغاء',
      ],
    };
  }

  /**
   * Stages a proposed clear schedule operation, requiring explicit confirmation.
   */
  public proposeClearSchedule(context: VoiceAgentAppContext): VoiceActionResult {
    if (context.enrolledSections.length === 0) {
      return {
        success: true,
        intent: 'clear_schedule',
        messageEn: 'Your weekly schedule is already empty.',
        messageAr: 'جدولك الدراسي فارغ بالفعل.',
        provenance: 'verified_sis',
      };
    }

    const mutationId = `mut-clear-${Date.now()}`;
    this.activePendingMutation = {
      id: mutationId,
      type: 'clear_schedule',
      credits: context.totalCredits,
      createdAt: Date.now(),
    };

    return {
      success: true,
      intent: 'clear_schedule',
      requiresConfirmation: true,
      pendingActionId: mutationId,
      provenance: 'verified_sis',
      messageEn: `Are you sure you want to clear all ${context.enrolledSections.length} registered courses (${context.totalCredits} credits)? Reply "Confirm" to clear your schedule.`,
      messageAr: `هل أنت متأكد من رغبتك في مسح جميع المقررات المسجلة (${context.enrolledSections.length} مقررات، ${context.totalCredits} ساعة)؟ (قل "أكد" لمسح الجدول).`,
      actionBadge: {
        label: `Confirm Clear All (${context.totalCredits} Cr)`,
        icon: 'alert',
      },
    };
  }

  /**
   * Confirms and executes the currently staged mutation.
   */
  public confirmPendingMutation(context: VoiceAgentAppContext): VoiceActionResult {
    if (!this.activePendingMutation) {
      return {
        success: false,
        intent: 'confirm_action',
        messageEn: 'No pending registration action is awaiting confirmation.',
        messageAr: 'لا توجد عملية تسجيل معلقة بانتظار التأكيد.',
      };
    }

    const mutation = this.activePendingMutation;
    this.activePendingMutation = null;

    if (mutation.type === 'add_course' && mutation.section && mutation.course) {
      context.onSelectSection(mutation.section, mutation.course);
      context.showToast(`Enrolled in ${mutation.course.courseCode}`, 'success');
      return {
        success: true,
        intent: 'add_course',
        provenance: 'verified_sis',
        messageEn: `Confirmed! Successfully registered ${mutation.course.courseCode} (Section ${mutation.section.section}, CRN ${mutation.section.crn}) into your official schedule.`,
        messageAr: `تم التأكيد بنجاح! تم تسجيل مقرر ${mutation.course.courseCode} (شعبة ${mutation.section.section}، رقم ${mutation.section.crn}) في جدولك الدراسي.`,
        actionExecuted: `Enrolled ${mutation.course.courseCode}`,
        actionBadge: {
          label: `Registered ${mutation.course.courseCode}`,
          icon: 'enroll',
        },
      };
    }

    if (mutation.type === 'drop_course' && mutation.sectionCrn) {
      context.onDropSection(mutation.sectionCrn);
      context.showToast(`Dropped ${mutation.courseCode || mutation.sectionCrn}`, 'info');
      return {
        success: true,
        intent: 'drop_course',
        provenance: 'verified_sis',
        messageEn: `Confirmed! Removed ${mutation.courseCode || 'course'} (CRN ${mutation.sectionCrn}) from your schedule.`,
        messageAr: `تم التأكيد بنجاح! تم حذف مقرر ${mutation.courseCode || ''} (رقم ${mutation.sectionCrn}) من جدولك الدراسي.`,
        actionExecuted: `Dropped ${mutation.courseCode}`,
        actionBadge: {
          label: `Dropped ${mutation.courseCode}`,
          icon: 'check',
        },
      };
    }

    if (mutation.type === 'clear_schedule') {
      context.onClearSchedule();
      return {
        success: true,
        intent: 'clear_schedule',
        provenance: 'verified_sis',
        messageEn: 'Confirmed! Cleared all registered sections from your weekly schedule.',
        messageAr: 'تم التأكيد بنجاح! تم تفريغ جميع المقررات من جدولك الدراسي.',
        actionExecuted: 'Cleared schedule',
        actionBadge: {
          label: 'Schedule Cleared',
          icon: 'check',
        },
      };
    }

    return {
      success: false,
      intent: 'confirm_action',
      messageEn: 'Pending action could not be completed.',
      messageAr: 'تعذر إتمام العملية المعلقة.',
    };
  }
}

export const agentToolManager = new AgentToolManager();
