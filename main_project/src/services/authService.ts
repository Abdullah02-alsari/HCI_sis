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

function validUser(value: unknown): value is StudentUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as StudentUser;
  return typeof user.id === 'string' && /^\d{7,10}$/.test(user.id) && typeof user.name === 'string' && !!user.name.trim()
    && typeof user.department === 'string' && !!user.department && typeof user.program === 'string' && !!user.program;
}
function profiles(): Record<string, StudentUser> {
  try { const value = JSON.parse(localStorage.getItem('upm_planning_profiles') ?? '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }
  catch { return {}; }
}

/** Local planning profiles only. This service does not authenticate university accounts. */
export const authService = {
  getCurrentUser(): StudentUser | null {
    try { const user = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null'); return validUser(user) ? user : null; }
    catch { return null; }
  },
  createPlanningProfile(user: StudentUser): StudentUser {
    if (!validUser(user)) throw new Error('Invalid planning profile. Enter your student ID and select your actual major.');
    const profile = { ...user, profileMode: 'local' as const };
    localStorage.setItem('upm_planning_profiles', JSON.stringify({ ...profiles(), [profile.id]: profile }));
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
    return profile;
  },
  async login(credentials: LoginCredentials): Promise<StudentUser> {
    const query = credentials.emailOrId.trim();
    if (!/^\d{7,10}$/.test(query)) throw new Error('Enter a valid student ID.');
    const profile = profiles()[query];
    if (!validUser(profile) || profile.id !== query) throw new Error('No saved profile for this ID. Sign out and enter your actual major and transcript on the sign-in page.');
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
    return profile;
  },
  async loginDemo(id: string): Promise<StudentUser> {
    const user = DEMO_STUDENTS.find(item => item.id === id);
    if (!user) throw new Error('Unknown demo profile.');
    const demo = { ...user, standing: 'Synthetic demo profile', profileMode: 'demo' as const };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(demo));
    return demo;
  },
  async logout(): Promise<void> { localStorage.removeItem(AUTH_STORAGE_KEY); },
  getDemoStudents(): StudentUser[] { return DEMO_STUDENTS; },
};
