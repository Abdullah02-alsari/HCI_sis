export interface StudentUser {
  id: string; // e.g. "441019283"
  email: string; // e.g. "s441019283@upm.edu.sa"
  name: string; // e.g. "Abdulrahman Al-Ghamdi"
  program: string; // e.g. "B.S. Artificial Intelligence & CS"
  department: string; // e.g. "AI"
  standing: 'Good Standing' | 'Academic Probation' | string;
  profileMode?: 'local' | 'demo';
  avatarUrl?: string;
  enrolledSemester?: string;
}

export interface LoginCredentials {
  emailOrId: string;
  password?: string;
}

/**
 * Database representation for schedule persistence.
 * Structured to be 1:1 compatible with Supabase, Firebase, or AWS RDS tables.
 */
export interface StudentScheduleRecord {
  userId: string;
  semester: string; // e.g. "2026-Fall"
  crnList: string[]; // array of enrolled CRN strings
  updatedAt: string; // ISO 8601 timestamp
}