import type {
  UpmProcedureGuide,
  GeneratedDraft,
  AssistanceLevel,
} from './universityServices';

export type MaterialType =
  | 'syllabus'
  | 'lecture'
  | 'lab'
  | 'exam_guide'
  | 'handbook'
  | 'study_plan'
  | 'notes'
  | 'slides';

export type MaterialFormat = 'pdf' | 'pptx' | 'ipynb' | 'docx' | 'txt' | 'zip' | 'generated';

export interface AcademicMaterial {
  id: string;
  title: string;
  titleAr?: string;
  subjectCode: string;
  courseCode?: string;
  type: MaterialType;
  fileName: string;
  fileUrl?: string;
  fileSize?: string;
  fileType: MaterialFormat;
  description?: string;
  descriptionAr?: string;
  contentGenerator?: () => string; // For dynamically synthesized resources
}

export interface SubjectSummary {
  code: string;
  name: string;
  nameAr?: string;
  category: 'Engineering' | 'Computing' | 'Science & Prep' | 'General Education' | 'Business & Other';
  courseCount: number;
  materialsCount: number;
}

export type VoiceIntentType =
  | 'download_material'
  | 'find_materials'
  | 'navigate_tab'
  | 'filter_department'
  | 'search_catalog'
  | 'add_course'
  | 'drop_course'
  | 'clear_schedule'
  | 'confirm_registration'
  | 'export_schedule'
  | 'check_credits'
  | 'check_gpa'
  | 'recommend_courses'
  | 'check_prerequisites'
  | 'check_sections'
  | 'check_plan_relationship'
  | 'list_subjects'
  | 'toggle_theme'
  | 'change_language'
  | 'open_override'
  | 'university_procedure_guide'
  | 'draft_academic_request'
  | 'lookup_faculty'
  | 'lookup_campus_location'
  | 'open_portal'
  | 'greeting'
  | 'identity_info'
  | 'gratitude'
  | 'farewell'
  | 'help'
  | 'unknown';

export interface ParsedVoiceIntent {
  type: VoiceIntentType;
  rawText: string;
  courseCode?: string;
  department?: string;
  searchQuery?: string;
  tab?: 'schedule' | 'plan' | 'transcript' | 'help';
  materialType?: MaterialType;
  action?: string;
  drafterType?: string;
  guideId?: string;
  targetLanguage?: 'ar' | 'en';
}

export interface VoiceActionResult {
  success: boolean;
  messageEn: string;
  messageAr: string;
  intent: VoiceIntentType;
  detectedLanguage?: 'ar' | 'en';
  assistanceLevel?: AssistanceLevel;
  actionExecuted?: string;
  actionBadge?: {
    label: string;
    icon: 'download' | 'navigate' | 'enroll' | 'check' | 'theme' | 'info';
  };
  downloadedMaterial?: AcademicMaterial;
  matchedMaterials?: AcademicMaterial[];
  procedureGuide?: UpmProcedureGuide;
  generatedDraft?: GeneratedDraft;
  portalUrl?: string;
  suggestedPrompts?: string[];
}
