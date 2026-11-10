import type { StudentUser } from './_auth';
export const DEMO_STUDENTS: StudentUser[] = [
  {
    id: '441019283',
    email: 's441019283@upm.edu.sa',
    name: 'Sarah Al-Harbi',
    program: 'B.S. in Artificial Intelligence',
    department: 'AI',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
  {
    id: '442005511',
    email: 's442005511@upm.edu.sa',
    name: 'Sara Al-Otaibi',
    program: 'B.S. in Software Engineering',
    department: 'SE',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
  {
    id: '443007890',
    email: 's443007890@upm.edu.sa',
    name: 'Faisal Al-Harbi',
    program: 'B.S. in Cyber Security & Forensic Computing',
    department: 'FC',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
];


export const authService = { async login(credentials: {emailOrId:string;password?:string;department?:string}) { return DEMO_STUDENTS.find(s=>s.id===credentials.emailOrId) ?? DEMO_STUDENTS[0]; } };
