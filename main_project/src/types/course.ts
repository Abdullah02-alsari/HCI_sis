import type { AcademicTerm } from './academicTerm';

export type DepartmentCode =
  | 'MATH'
  | 'AI'
  | 'SE'
  | 'FC'
  | 'CS'
  | 'EE'
  | 'ME'
  | 'CE'
  | 'ARE'
  | 'GE'
  | 'STAT'
  | 'PHYS'
  | 'CHEM'
  | 'PCOM'
  | 'HAL'
  | 'SOC'
  | 'GED'
  | 'ISLM'
  | string;

export type SectionStatus = 'open' | 'closed' | 'waitlist';
export type PrerequisiteKind = 'explicit-prerequisite' | 'unclassified-enrollment';

export interface CourseSection {
  crn: string;
  section: string;
  type: string; // "Lecture" | "Lab" | "Tutorial" | "Project" | "Field" | string
  status: SectionStatus | string;
  days: string[]; // e.g. ["Monday", "Wednesday"]
  startTime: string; // e.g. "08:00" or "TBA"
  endTime: string; // e.g. "09:15" or "TBA"
  room: string;
  instructor: string;
  notes?: string;
  maxSeats?: number | null;
  availableSeats?: number | null;
  campus?: string;
  campusCode?: string;
  enrollmentRequirements?: string;
  prerequisites?: string;
  prerequisiteKind?: PrerequisiteKind;
  classComponents?: string;
  description?: string;
  dates?: string;
  meetings?: { days: string[]; startTime: string; endTime: string; room: string; instructor: string; dates?: string }[];
}

export interface Course {
  academicTerm?: AcademicTerm | null;
  department: DepartmentCode | string;
  courseCode: string; // e.g. "AI 305"
  courseName: string;
  credits: number;
  sections: CourseSection[];
  prerequisites?: string;
  prerequisiteKind?: PrerequisiteKind;
  enrollmentRequirements?: string;
  corequisites?: string;
}

export interface EnrolledSection extends CourseSection {
  courseCode: string;
  courseName: string;
  credits: number;
  department: string;
  enrolledAt?: number;
}

export interface ConflictResult {
  hasConflict: boolean;
  conflictingCourse?: string;
  conflictingSection?: string;
  conflictReason?: string;
  conflictType?: 'time' | 'duplicate_section' | 'credit_limit' | 'unavailable_section';
}

export interface SectionPreviewState {
  section: CourseSection;
  course: Course;
}

export interface CalendarPreviewState {
  section: CourseSection;
  course: Course;
  conflict: ConflictResult;
  paired?: {
    section: CourseSection;
    conflict: ConflictResult;
  };
}

