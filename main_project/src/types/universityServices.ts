export type AssistanceLevel = 'GUIDANCE' | 'ASSISTANCE' | 'INTEGRATION';

export type ActionExecutionStatus =
  | 'COMPLETED'                // Real action performed directly in system
  | 'PREPARED'                 // Custom document/email drafted with student details
  | 'CONFIRMATION_REQUIRED'    // Safety confirmation needed before execution
  | 'EXTERNAL_PORTAL';         // Opens official university system with guided steps

export interface UpmProcedureGuide {
  id: string;
  category: 'REGISTRATION' | 'EXCEPTIONS' | 'GRADES' | 'RECORDS' | 'COMMUNICATION' | 'GRIEVANCES' | 'PLATFORMS';
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  officialPolicyEn: string;
  officialPolicyAr: string;
  stepsEn: string[];
  stepsAr: string[];
  deadlineNoteEn?: string;
  deadlineNoteAr?: string;
  responsibleEntityEn: string;
  responsibleEntityAr: string;
  officialPortalUrl?: string;
  relatedCourseCodes?: string[];
}

export type DrafterType =
  | 'COURSE_OVERRIDE_PETITION'
  | 'PROFESSOR_EMAIL'
  | 'ADVISOR_MESSAGE'
  | 'GRADE_APPEAL'
  | 'ABSENCE_EXCUSE'
  | 'REGISTRATION_CONFLICT_NOTE'
  | 'CREDIT_OVERLOAD_REQUEST';

export interface DraftRequestParams {
  type: DrafterType;
  courseCode?: string;
  courseTitle?: string;
  crn?: string;
  professorName?: string;
  professorEmail?: string;
  department?: string;
  reason?: string;
  specificDetails?: string;
  datesMissed?: string;
  currentGpa?: number;
  completedCredits?: number;
}

export interface GeneratedDraft {
  id: string;
  type: DrafterType;
  titleEn: string;
  titleAr: string;
  recipientEn: string;
  recipientAr: string;
  recipientEmail?: string;
  subjectEn: string;
  subjectAr: string;
  bodyEn: string;
  bodyAr: string;
  submissionChannelEn: string;
  submissionChannelAr: string;
  officialPortalUrl?: string;
  canDirectSubmit: boolean;
  actionRequiredEn?: string;
  actionRequiredAr?: string;
}

export interface UpmFacultyMember {
  id: string;
  nameEn: string;
  nameAr: string;
  department: string;
  titleEn: string;
  titleAr: string;
  email: string;
  officeLocation: string;
  officeHoursEn: string;
  officeHoursAr: string;
  coursesTaught: string[];
  isIdentityVerified?: boolean;
  isOfficeVerified?: boolean;
  building?: string;
  roomNumber?: string;
}

export interface UpmCampusLocation {
  id: string;
  nameEn: string;
  nameAr: string;
  building: string;
  floor: string;
  roomNumber?: string;
  descriptionEn: string;
  descriptionAr: string;
  category: 'DEANSHIP' | 'DEPARTMENT' | 'FACILITY' | 'LAB';
  hoursEn?: string;
  hoursAr?: string;
}

export interface UniversitySystemEndpoint {
  id: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  url: string;
  serviceCategory: 'SIS' | 'LMS' | 'EMAIL' | 'REGISTRAR' | 'STUDENT_AFFAIRS';
  authType: 'SSO_OFFICE365' | 'BANNER_SSO' | 'PUBLIC';
  integrationStatus: 'ACTIVE_EMBEDDED' | 'DIRECT_SSO_PORTAL';
}

export interface UniversityActionResult {
  success: boolean;
  level: AssistanceLevel;
  status: ActionExecutionStatus;
  messageEn: string;
  messageAr: string;
  guidance?: UpmProcedureGuide;
  draft?: GeneratedDraft;
  portalUrl?: string;
  systemActionType?: string;
  confirmationDetails?: {
    actionNameEn: string;
    actionNameAr: string;
    warningEn?: string;
    warningAr?: string;
    executePayload: any;
  };
}
