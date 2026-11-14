import type { StudentUser, LoginCredentials } from '../types/auth';

const AUTH_STORAGE_KEY = 'upm_auth_user';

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
    id: '4312422',
    email: 's4312422@upm.edu.sa',
    name: 'Hussain Omar Alsari',
    program: 'B.S. in Electrical Engineering',
    department: 'EE',
    standing: 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
  },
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

/**
 * Authentication Service Abstraction Layer.
 * Supports:
 * 1. Live automated authentication via UPM SIS Backend Bridge (sis.upm.edu.sa).
 * 2. Instant offline fallback for demo/testing stability.
 */
export const authService = {
  /**
   * Retrieves the currently authenticated student.
   */
  getCurrentUser(): StudentUser | null {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const user = JSON.parse(stored) as StudentUser;
        if (user.id === '4312422' && (user.name.startsWith('Student ') || user.department !== 'EE')) {
          user.name = 'Hussain Omar Alsari';
          user.department = 'EE';
          user.program = 'B.S. in Electrical Engineering';
          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
          } catch {}
        }
        return user;
      }
      return null;
    } catch (e) {
      console.error('Failed to read auth state from localStorage:', e);
      return null;
    }
  },

  /**
   * Authenticates a student via ID or Email and password.
   * Connects live to sis.upm.edu.sa backend bridge if available.
   */
  async login(credentials: LoginCredentials): Promise<StudentUser> {
    const query = credentials.emailOrId.trim();
    if (!query) {
      throw new Error('Please enter your Student ID or University Email.');
    }

    // Attempt Live Backend Bridge Sync with sis.upm.edu.sa
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const response = await fetch('/api/sis-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: query,
          password: credentials.password,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        const data = await response.json();
        const liveUser: StudentUser = {
          id: data.user.id,
          email: data.user.email,
          name: data.user.name,
          program: data.user.program,
          department: data.user.department,
          standing: 'Good Standing',
          enrolledSemester: 'Fall 2026-2027',
        };

        try {
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(liveUser));
        } catch (err) {
          console.error('Failed to save live user to localStorage:', err);
        }

        return liveUser;
      } else if (response.status === 401) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.detail || 'اسم المستخدم أو كلمة المرور غير صحيحة بموقع الجامعة (Invalid User ID or Password)');
      }
    } catch (e: any) {
      // If server explicitly returned 401 invalid credentials, rethrow to inform user
      if (e.message && e.message.includes('غير صحيحة')) {
        throw e;
      }
      console.info('Live SIS bridge unavailable or offline, proceeding with local student database:', e?.message || e);
    }

    // Local Fallback Authentication
    const queryLower = query.toLowerCase();
    const chosenDept = (credentials.department || 'AI').toUpperCase();
    const programTitle = DEPT_PROGRAM_MAP[chosenDept] || `B.S. in ${chosenDept}`;

    // Look for existing demo student
    const matched = DEMO_STUDENTS.find(
      s => s.id.toLowerCase() === queryLower || s.email.toLowerCase() === queryLower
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
      return updatedUser;
    }

    // Numeric student ID or university email format
    const isNumericId = /^\d{7,10}$/.test(query);
    const isEmail = query.includes('@');

    if (!isNumericId && !isEmail) {
      throw new Error('Invalid credentials. Please enter a valid Student ID (e.g. 441019283) or university email.');
    }

    const cleanId = isNumericId ? query : query.split('@')[0].replace(/^s/i, '');
    const cleanEmail = isEmail ? query : `s${cleanId}@upm.edu.sa`;

    const isHussain = cleanId === '4312422';
    const studentName = isHussain ? 'Hussain Omar Alsari' : `Student ${cleanId}`;
    const userDept = isHussain ? 'EE' : chosenDept;
    const userProgram = isHussain ? 'B.S. in Electrical Engineering' : programTitle;

    const newUser: StudentUser = {
      id: cleanId,
      email: cleanEmail,
      name: studentName,
      program: userProgram,
      department: userDept,
      standing: 'Good Standing',
      enrolledSemester: 'Fall 2026-2027',
    };

    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
    } catch (e) {
      console.error('Failed to write auth state to localStorage:', e);
    }

    return newUser;
  },

  /**
   * Signs out the current student.
   */
  async logout(): Promise<void> {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear auth state from localStorage:', e);
    }
  },

  getDemoStudents(): StudentUser[] {
    return DEMO_STUDENTS;
  },
};
