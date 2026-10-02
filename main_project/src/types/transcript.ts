export type TranscriptGrade = 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D+' | 'D' | 'F' | 'IP';

export interface TranscriptCourse {
  courseCode: string; // e.g. "MATH 101"
  courseTitle: string; // e.g. "Calculus I"
  credits: number;
  grade: TranscriptGrade;
  points: number; // e.g. 4.0
  term: string; // e.g. "Fall 2024-2025"
  status: 'Passed' | 'Failed' | 'In Progress';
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
}

export type CoursePlanStatus = 'completed' | 'enrolled' | 'available' | 'not-offered';
