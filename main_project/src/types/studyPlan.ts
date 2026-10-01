export interface PlanRequirement {
  id: string;
  code: string | null;
  title: string;
  credits: number;
  kind: 'course' | 'choice' | 'elective' | 'elective-option';
  alternatives?: string[];
  blockedCodes?: string[];
  matchingNote?: string;
  prerequisites: string;
  corequisites: string;
  counted?: boolean;
}

export interface PlanPeriod {
  id: string;
  label: string;
  level: number | null;
  requirements: PlanRequirement[];
}

export interface StudyPlan {
  id: string;
  majorCode: string;
  majorName: string;
  college: string;
  version: string;
  source: string;
  sourceLocation?: string;
  statedCredits: number | null;
  periods: PlanPeriod[];
  notes: string[];
  milestones?: string[];
  coop?: {
    code: string;
    title: string;
    credits: number;
    replaces: { periodId: string; indexes: number[] }[];
  };
}
