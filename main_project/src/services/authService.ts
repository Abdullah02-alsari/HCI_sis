import type { StudentUser, LoginCredentials } from '../types/auth';

const AUTH_STORAGE_KEY = 'upm_auth_user';

export const DEPT_PROGRAM_MAP: Record<string, string> = {
  AI: 'B.S. in Artificial Intelligence',
  SE: 'B.S. in Software Engineering',
  CS: 'B.S. in Computer Science',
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
    program: 'B.S. in Computer Science',
    department: 'CS',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
];

/**
 * Authentication Service Abstraction Layer.
 */
export const authService = {
  /**
   * Retrieves the currently authenticated student.
   */
  getCurrentUser(): StudentUser | null {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as StudentUser;
      }
      return null;
    } catch (e) {
      console.error('Failed to read auth state from localStorage:', e);
      return null;
    }
  },

  /**
   * Authenticates a student via ID or Email, password, and optional department selection.
   */
  async login(credentials: LoginCredentials): Promise<StudentUser> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const query = credentials.emailOrId.trim().toLowerCase();
        if (!query) {
          reject(new Error('Please enter your Student ID or University Email.'));
          return;
        }

        const chosenDept = (credentials.department || 'AI').toUpperCase();
        const programTitle = DEPT_PROGRAM_MAP[chosenDept] || `B.S. in ${chosenDept}`;

        // Look for existing demo student
        const matched = DEMO_STUDENTS.find(
          s => s.id.toLowerCase() === query || s.email.toLowerCase() === query
        );

        if (matched) {
          const updatedUser: StudentUser = credentials.department
            ? { ...matched, department: chosenDept, program: programTitle }
            : matched;

          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser));
          } catch (e) {
            console.error('Failed to write auth state to localStorage:', e);
          }
          resolve(updatedUser);
          return;
        }

        // Allow any valid numeric student ID (e.g. 441xxxxx) or university email
        const isNumericId = /^\d{7,10}$/.test(query);
        const isEmail = query.includes('@');

        if (!isNumericId && !isEmail) {
          reject(new Error('Invalid credentials. Please enter a valid Student ID (e.g. 441019283) or university email.'));
          return;
        }

        const cleanId = isNumericId ? query : query.split('@')[0].replace(/^s/i, '');
        const cleanEmail = isEmail ? query : `s${cleanId}@upm.edu.sa`;

        const newUser: StudentUser = {
          id: cleanId,
          email: cleanEmail,
          name: `Student ${cleanId}`,
          program: programTitle,
          department: chosenDept,
          standing: 'Good Standing',
          enrolledSemester: 'Fall 2026-2027',
        };

        try {
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
        } catch (e) {
          console.error('Failed to write auth state to localStorage:', e);
        }

        resolve(newUser);
      }, 400);
    });
  },

  /**
   * Signs out the current student.
   */
  async logout(): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => {
        try {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        } catch (e) {
          console.error('Failed to clear auth state from localStorage:', e);
        }
        resolve();
      }, 200);
    });
  },

  getDemoStudents(): StudentUser[] {
    return DEMO_STUDENTS;
  },
};
