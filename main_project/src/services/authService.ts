import type { StudentUser, LoginCredentials } from '../types/auth';

const AUTH_STORAGE_KEY = 'upm_auth_user';

export const DEMO_STUDENTS: StudentUser[] = [
  {
    id: '441019283',
    email: 's441019283@upm.edu.sa',
    name: 'Abdulrahman Al-Ghamdi',
    program: 'B.S. Artificial Intelligence & CS',
    department: 'AI',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
  {
    id: '442005511',
    email: 's442005511@upm.edu.sa',
    name: 'Sara Al-Otaibi',
    program: 'B.S. Software Engineering',
    department: 'SE',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
  {
    id: '443007890',
    email: 's443007890@upm.edu.sa',
    name: 'Faisal Al-Harbi',
    program: 'B.S. Computer Science',
    department: 'CS',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
];

/**
 * Authentication Service Abstraction Layer.
 * Currently uses browser localStorage with asynchronous Promise signatures.
 * Can be swapped immediately with Supabase (supabase.auth) or AWS Cognito / Firebase.
 */
export const authService = {
  /**
   * Retrieves the currently authenticated student, or the default demo student on initial visit.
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
   * Authenticates a student via ID or Email and optional password.
   * Simulates network latency for realistic UX feedback.
   */
  async login(credentials: LoginCredentials): Promise<StudentUser> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const query = credentials.emailOrId.trim().toLowerCase();
        if (!query) {
          reject(new Error('Please enter your Student ID or University Email.'));
          return;
        }

        // Look for existing demo student
        const matched = DEMO_STUDENTS.find(
          s => s.id.toLowerCase() === query || s.email.toLowerCase() === query
        );

        if (matched) {
          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(matched));
          } catch (e) {
            console.error('Failed to write auth state to localStorage:', e);
          }
          resolve(matched);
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
          program: 'B.S. Artificial Intelligence & CS',
          department: 'AI',
          standing: 'Good Standing',
          enrolledSemester: 'Fall 2026-2027',
        };

        try {
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
        } catch (e) {
          console.error('Failed to write auth state to localStorage:', e);
        }

        resolve(newUser);
      }, 500);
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
      }, 250);
    });
  },

  /**
   * Returns predefined demo students for 1-click quick-fill.
   */
  getDemoStudents(): StudentUser[] {
    return DEMO_STUDENTS;
  },
};