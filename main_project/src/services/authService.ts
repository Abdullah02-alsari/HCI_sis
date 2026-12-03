import type { StudentUser, LoginCredentials } from '../types/auth';
import { DEMO_PASSWORD, DEMO_STUDENTS, DEPT_PROGRAM_MAP, findDemoStudent, normalizeLoginId } from '../data/demoAccounts';
import { transcriptService } from './transcriptService';

export { DEMO_PASSWORD, DEMO_STUDENTS, DEPT_PROGRAM_MAP };

const AUTH_STORAGE_KEY = 'upm_auth_user';

const INVALID_CREDENTIALS_AR = 'اسم المستخدم أو كلمة المرور غير صحيحة';

/**
 * Reads a successful /api/sis-login response. Accepts both shapes the servers send:
 * `{ user: { id, name, ... } }` (src/server/apiHandlers.ts) and the flat
 * `{ student_id, student_name, department, ... }` (server/sis_backend.py).
 * Returns null when the payload does not identify a student.
 */
export function parseLoginResponse(data: unknown): StudentUser | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  const nested = record.user && typeof record.user === 'object' ? (record.user as Record<string, unknown>) : {};
  const text = (...values: unknown[]) => {
    for (const value of values) if (typeof value === 'string' && value.trim()) return value.trim();
    return undefined;
  };
  const id = text(nested.id, record.student_id, record.id);
  if (!id) return null;
  const department = (text(nested.department, record.department) || 'AI').toUpperCase();
  return {
    id,
    email: text(nested.email, record.email) || `s${id}@upm.edu.sa`,
    name: text(nested.name, record.student_name, record.name) || `Student ${id}`,
    program: text(nested.program, record.program) || DEPT_PROGRAM_MAP[department] || `B.S. in ${department}`,
    department,
    standing: text(nested.standing, record.academic_standing) || 'Good Standing',
    enrolledSemester: 'Fall 2026-2027',
    profileMode: findDemoStudent(id) ? 'demo' : 'verified',
  };
}

function remember(user: StudentUser): StudentUser {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  } catch (error) {
    console.error('Failed to save signed-in student to localStorage:', error);
    throw new Error('Unable to save your sign-in in this browser. Check that browser storage is enabled.');
  }
  return user;
}

/** Thrown for answers from the sign-in server that must not fall back to offline sign-in. */
class LoginRejectedError extends Error {}

/**
 * Asks /api/sis-login to verify the account.
 * Returns the student on success, throws LoginRejectedError on a definite rejection
 * (wrong password, rate limit), and returns null when the server cannot verify this account
 * or is unreachable, so the caller can fall back to offline sign-in.
 */
async function verifyWithServer(username: string, password: string): Promise<StudentUser | null> {
  let response: Response;
  try {
    response = await fetch('/api/sis-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: AbortSignal.timeout(12000),
    });
  } catch (error) {
    console.info('Sign-in server unreachable; using offline sign-in:', error instanceof Error ? error.message : error);
    return null;
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const body = isJson ? await response.json().catch(() => null) : null;
  const detail = body && typeof body.detail === 'string' ? body.detail : '';

  if (response.ok && isJson) {
    const user = parseLoginResponse(body);
    if (user) return user;
    console.warn('Sign-in server returned an unrecognized response; using offline sign-in.');
    return null;
  }
  if (response.status === 401) {
    throw new LoginRejectedError(detail || `${INVALID_CREDENTIALS_AR} (Invalid student ID or password)`);
  }
  if (response.status === 429 || response.status === 400) {
    throw new LoginRejectedError(detail || 'Sign in failed. Please try again.');
  }
  // 404 ACCOUNT_NOT_VERIFIABLE, 5xx, or a static host without an API (HTML page): offline sign-in.
  return null;
}

/**
 * Authentication service.
 * 1. /api/sis-login verifies the demo accounts (and, when SIS_BACKEND_URL is configured,
 *    other accounts through server/sis_backend.py).
 * 2. When no server can verify the account, offline sign-in allows only:
 *    - a demo account with the demo password, or
 *    - a local profile for a student ID whose transcript was uploaded in this browser.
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
        if (user.id === '4310001' && (user.name.startsWith('Student ') || user.department !== 'EE')) {
          user.name = 'Tariq Al-Mansoor';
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
   * Signs a student in by student ID or university email and password.
   */
  async login(credentials: LoginCredentials): Promise<StudentUser> {
    const query = credentials.emailOrId.trim();
    const isEnglish = credentials.language === 'en';
    if (!query) {
      throw new Error(isEnglish ? 'Please enter your Student ID or University Email.' : 'يرجى إدخال الرقم الجامعي أو البريد الجامعي.');
    }
    const password = credentials.password ?? '';
    const chosenDept = credentials.department?.toUpperCase();

    // 1. Server verification.
    let verified: StudentUser | null;
    try {
      verified = await verifyWithServer(query, password);
    } catch (error) {
      if (error instanceof LoginRejectedError) throw new Error(error.message);
      throw error;
    }
    if (verified) {
      // A demo account may be explored under another major (the sign-in page lets the student pick it).
      const user = verified.profileMode === 'demo' && chosenDept && chosenDept !== verified.department
        ? { ...verified, department: chosenDept, program: DEPT_PROGRAM_MAP[chosenDept] || `B.S. in ${chosenDept}` }
        : verified;
      return remember(user);
    }

    // 2. Offline: demo accounts need the demo password.
    const demo = findDemoStudent(query);
    if (demo) {
      if (password !== DEMO_PASSWORD) {
        throw new Error(isEnglish
          ? `Invalid password for demo account ${demo.id}. Demo accounts use the password ${DEMO_PASSWORD}.`
          : `كلمة المرور غير صحيحة للحساب التجريبي ${demo.id}. كلمة مرور الحسابات التجريبية: ${DEMO_PASSWORD}`);
      }
      const user = chosenDept && chosenDept !== demo.department
        ? { ...demo, department: chosenDept, program: DEPT_PROGRAM_MAP[chosenDept] || `B.S. in ${chosenDept}` }
        : demo;
      return remember(user);
    }

    // 3. Offline: a local profile only for a student whose own transcript was uploaded in this browser.
    const cleanId = normalizeLoginId(query);
    const uploaded = transcriptService.findUploadedTranscript(cleanId);
    if (uploaded) {
      const department = (uploaded.department || chosenDept || 'AI').toUpperCase();
      return remember({
        id: cleanId,
        email: query.includes('@') ? query.toLowerCase() : `s${cleanId}@upm.edu.sa`,
        name: uploaded.studentName || `Student ${cleanId}`,
        program: DEPT_PROGRAM_MAP[department] || `B.S. in ${department}`,
        department,
        standing: uploaded.academicStanding || 'Good Standing',
        enrolledSemester: 'Fall 2026-2027',
        profileMode: 'local',
      });
    }

    throw new Error(isEnglish
      ? `This account cannot be verified here. Use a demo account (e.g. 441019283, password ${DEMO_PASSWORD}) or upload your UPM transcript above, then sign in with the student ID on it.`
      : `لا يمكن التحقق من هذا الحساب هنا. استخدم حساباً تجريبياً (مثل 441019283، كلمة المرور ${DEMO_PASSWORD}) أو ارفع ملف سجلك الأكاديمي أعلاه ثم سجّل الدخول برقمك الجامعي الموجود فيه.`);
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
