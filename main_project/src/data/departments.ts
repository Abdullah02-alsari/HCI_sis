export interface DepartmentOption {
  code: string;
  name: string;
  label: string;
}

export const CORE_GEN_ED_CODES = new Set(['HAL', 'SOC', 'GED', 'ISLM']);

export const GENERAL_EDUCATION_SUBJECTS: DepartmentOption[] = [
  { code: 'HAL', name: 'Humanities Arts and Languages', label: 'HAL - Humanities Arts and Languages' },
  { code: 'SOC', name: 'General Education - Social Sc', label: 'SOC - General Education - Social Sc' },
  { code: 'GED', name: 'General Education - Diversity', label: 'GED - General Education - Diversity' },
  { code: 'ISLM', name: 'General Education - Islamic', label: 'ISLM - General Education - Islamic' },
];

export const KNOWN_DEPARTMENT_NAMES: Record<string, string> = {
  ACCT: 'Accounting',
  ARE: 'Architectural Engineering',
  AE: 'Architectural Engineering (study plan)',
  INTD: 'Interior Design Engineering',
  ENGL: 'English',
  ENGG: 'Engineering',
  GEO: 'Geology',
  GIAS: 'Islamic and Arabic Studies',
  GHAL: 'Humanities, Arts and Languages',
  IHM: 'International Hospitality Management',
  BSA: 'Business Analytics',
  ENT: 'Entrepreneurship',
  BUS: 'Business',
  AI: 'Artificial Intelligence',
  CHEM: 'Chemistry',
  CE: 'Civil Engineering',
  CS: 'Computer Science',
  ECON: 'Economics',
  EE: 'Electrical Engineering',
  ENG: 'English',
  ENTR: 'Entrepreneurship',
  FIN: 'Finance',
  FC: 'Forensic Computing & Cyber Se',
  GED: 'General Education - Diversity',
  ISLM: 'General Education - Islamic',
  SOC: 'General Education - Social Sc',
  GE: 'General Engineering',
  GEOL: 'Geology',
  HMGT: 'HMGT',
  HOSP: 'Hospitality Management',
  HAL: 'Humanities Arts and Languages',
  IDES: 'Interior Design',
  PHSC: 'Intro. to Physical Science',
  MIS: 'Management Info System',
  MGT: 'Management',
  MKT: 'Marketing',
  MATH: 'Mathematics',
  ME: 'Mechanical Engineering',
  PHYS: 'Physics',
  PCOM: 'Preparatory Computer Skills',
  SE: 'Software Engineering',
  STAT: 'Statistics',
  IS: 'Information Systems',
};

export const ENGINEERING_SUBJECTS: DepartmentOption[] = [
  { code: 'EE', name: 'Electrical Engineering', label: 'EE - Electrical Engineering' },
  { code: 'ME', name: 'Mechanical Engineering', label: 'ME - Mechanical Engineering' },
  { code: 'CE', name: 'Civil Engineering', label: 'CE - Civil Engineering' },
  { code: 'ARE', name: 'Architectural Engineering', label: 'ARE - Architectural Engineering' },
  { code: 'GE', name: 'General Engineering', label: 'GE - General Engineering' },
  { code: 'AE', name: 'Architectural Engineering (study plan)', label: 'AE - Architectural Engineering (study plan)' },
  { code: 'INTD', name: 'Interior Design Engineering', label: 'INTD - Interior Design Engineering' },
  { code: 'ENGG', name: 'Engineering', label: 'ENGG - Engineering' },
];

export const ENGINEERING_CODES = new Set(ENGINEERING_SUBJECTS.map(subject => subject.code));

export const COMPUTING_SUBJECTS: DepartmentOption[] = [
  { code: 'SE', name: 'Software Engineering', label: 'SE - Software Engineering' },
  { code: 'CS', name: 'Computer Science', label: 'CS - Computer Science' },
  { code: 'AI', name: 'Artificial Intelligence', label: 'AI - Artificial Intelligence' },
  { code: 'FC', name: 'Forensic Computing & Cyber Se', label: 'FC - Forensic Computing & Cyber Se' },
  { code: 'IS', name: 'Information Systems', label: 'IS - Information Systems' },
];

export const COMPUTING_CODES = new Set(['SE', 'CS', 'AI', 'FC', 'IS']);

export const SCIENCE_PREP_SUBJECTS: DepartmentOption[] = [
  { code: 'MATH', name: 'Mathematics', label: 'MATH - Mathematics' },
  { code: 'PHYS', name: 'Physics', label: 'PHYS - Physics' },
  { code: 'STAT', name: 'Statistics', label: 'STAT - Statistics' },
  { code: 'CHEM', name: 'Chemistry', label: 'CHEM - Chemistry' },
  { code: 'PCOM', name: 'Preparatory Computer Skills', label: 'PCOM - Preparatory Computer Skills' },
];

export const SCIENCE_PREP_CODES = new Set(['MATH', 'PHYS', 'STAT', 'CHEM', 'PCOM']);

export const BASE_DEPARTMENT_OPTIONS: DepartmentOption[] = [
  ...ENGINEERING_SUBJECTS,
  ...COMPUTING_SUBJECTS,
  ...SCIENCE_PREP_SUBJECTS,
  ...GENERAL_EDUCATION_SUBJECTS,
];

export const DEPARTMENT_OPTIONS: DepartmentOption[] = BASE_DEPARTMENT_OPTIONS;
