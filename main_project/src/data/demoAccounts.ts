import type { StudentUser } from '../types/auth';

/**
 * Synthetic demo accounts shared by the browser app and the API handlers.
 * They are not real students. All of them use DEMO_PASSWORD.
 */
export const DEMO_PASSWORD = 'Demo@2026';

export const DEPT_PROGRAM_MAP: Record<string, string> = {
  AI: 'B.S. in Artificial Intelligence',
  SE: 'B.S. in Software Engineering',
  FC: 'B.S. in Cyber Security & Forensic Computing',
  CE: 'B.S. in Civil Engineering',
  EE: 'B.S. in Electrical Engineering',
  AE: 'B.S. in Architectural Engineering',
  BSA: 'B.S. in Business Analytics',
  IHM: 'B.S. in International Hospitality Management',
  INTD: 'B.S. in Interior Design Engineering',
};

export const DEMO_STUDENTS: StudentUser[] = [
  {
    id: '4310001',
    email: 's4310001@upm.edu.sa',
    name: 'Tariq Al-Mansoor',
    program: 'B.S. in Electrical Engineering',
    department: 'EE',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
    profileMode: 'demo',
  },
  {
    id: '441019283',
    email: 's441019283@upm.edu.sa',
    name: 'Sarah Al-Harbi',
    program: 'B.S. in Artificial Intelligence',
    department: 'AI',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
    profileMode: 'demo',
  },
  {
    id: '442005511',
    email: 's442005511@upm.edu.sa',
    name: 'Sara Al-Otaibi',
    program: 'B.S. in Software Engineering',
    department: 'SE',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
    profileMode: 'demo',
  },
  {
    id: '443007890',
    email: 's443007890@upm.edu.sa',
    name: 'Faisal Al-Harbi',
    program: 'B.S. in Cyber Security & Forensic Computing',
    department: 'FC',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
    profileMode: 'demo',
  },
];

/** "s4310001@upm.edu.sa", "S4310001" and "4310001" all become "4310001". */
export function normalizeLoginId(value: string): string {
  return value.trim().toLowerCase().replace(/@.*$/, '').replace(/^s(?=\d)/, '');
}

export function findDemoStudent(loginId: string): StudentUser | undefined {
  const id = normalizeLoginId(loginId);
  return DEMO_STUDENTS.find(student => student.id === id);
}
