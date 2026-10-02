export type CourseOutcome = 'passed' | 'failed' | 'in-progress' | 'withdrawn' | 'unknown';
export interface TranscriptEntry { courseCode: string; title: string; grade: string; credits: number | null; outcome: CourseOutcome }
export interface Transcript { entries: TranscriptEntry[]; sourceName: string; confirmed: boolean }
export interface Eligibility { state: 'completed' | 'eligible' | 'blocked' | 'review'; reason: string }
