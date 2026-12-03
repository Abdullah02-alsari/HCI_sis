export type TranscriptGrade = 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D+' | 'D' | 'F' | 'W' | 'IP';

export interface TranscriptCourse {
  courseCode: string; // e.g. "MATH 101"
  courseTitle: string; // e.g. "Calculus I"
  credits: number;
  grade: TranscriptGrade;
  points: number; // e.g. 4.0
  term: string; // e.g. "Fall 2024-2025"
  status: 'Passed' | 'Failed' | 'In Progress' | 'Withdrawn';
}

export interface TranscriptTerm {
  termId: string;
  termName: string; // e.g. "Fall 2024-2025"
  academicYear: string; // e.g. "Year 1"
  level: number; // e.g. 1
  courses: TranscriptCourse[];
  termGpa: number;
  termCreditsEarned: number;
}

export interface StudentTranscript {
  studentId: string;
  studentName: string;
  major: string;
  department: string;
  college: string;
  degree: string;
  admitTerm: string;
  academicStanding: string;
  cumulativeGpa: number;
  totalCreditsEarned: number;
  terms: TranscriptTerm[];
  /** Where the record came from: the student's uploaded file, a built-in demo, or generated sample data. */
  source?: 'upload' | 'demo' | 'synthetic';
}

export type CoursePlanStatus = 'completed' | 'enrolled' | 'available' | 'not-offered';

export type CourseOutcome = 'passed' | 'failed' | 'in-progress' | 'withdrawn' | 'unknown';
export interface TranscriptEntry {
  courseCode: string;
  title: string;
  grade: string;
  credits: number | null;
  outcome: CourseOutcome;
  term?: string;
}

export interface Transcript {
  entries: TranscriptEntry[];
  sourceName: string;
  confirmed: boolean;
  studentName?: string;
  cumulativeGpa?: number;
  totalEarnedCredits?: number;
  gpaSource?: 'transcript' | 'student';
  studentId?: string;
  studentIdConflict?: boolean;
  metadataWarning?: string;
  programName?: string;
  majorCode?: string;
  majorConflict?: boolean;
  importWarnings?: string[];
  parserVersion?: number;
}

export interface Eligibility {
  state: 'completed' | 'eligible' | 'blocked' | 'review';
  reason: string;
}
