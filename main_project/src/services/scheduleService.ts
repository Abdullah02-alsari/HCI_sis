import type { StudentScheduleRecord } from '../types/auth';
import type { Course, EnrolledSection } from '../types/course';

const SCHEDULE_STORAGE_PREFIX = 'upm_schedule_';

/**
 * Default initial schedules by student ID for demonstration:
 */
const DEFAULT_STUDENT_SCHEDULES: Record<string, string[]> = {
  // Abdulrahman Al-Ghamdi (AI Major): AI 305 (L01, LB01) + SE 311 (L01)
  '441019283': ['1823', '2226', '2197'],
  // Sara Al-Otaibi (SE Major): SE 311 (L01) + SE 323 (L01, LB01)
  '442005511': ['2197', '2199', '2201'],
  // Faisal Al-Harbi (CS Major): AI 305 (L01)
  '443007890': ['1823'],
};

/**
 * Schedule Persistence Service Abstraction.
 * Designed to be 1:1 swappable with Supabase (supabase.from('schedules')),
 * Firebase Firestore, or AWS DynamoDB/REST API endpoints.
 */
export const scheduleService = {
  /**
   * Retrieves the saved CRN list for a student in a specific semester.
   */
  async getStudentSchedule(userId: string, semester = '2026-Fall', demo = false): Promise<string[]> {
    return new Promise((resolve) => {
      try {
        const key = `${SCHEDULE_STORAGE_PREFIX}${demo ? 'demo_' : ''}${userId}_${semester}`;
        const stored = localStorage.getItem(key);
        if (stored) {
          const record = JSON.parse(stored) as StudentScheduleRecord;
          resolve(record.userId === userId && record.semester === semester && Array.isArray(record.crnList) ? record.crnList.filter((crn): crn is string => typeof crn === 'string') : []);
          return;
        }

        // Return default preset for known demo student if not yet persisted
        const defaultCrns = demo ? DEFAULT_STUDENT_SCHEDULES[userId] || [] : [];
        resolve(defaultCrns);
      } catch (e) {
        console.error('Failed to load schedule from localStorage:', e);
        resolve([]);
      }
    });
  },

  /**
   * Persists a student's enrolled CRNs.
   */
  async saveStudentSchedule(
    userId: string,
    semester: string,
    crnList: string[],
    demo = false
  ): Promise<StudentScheduleRecord> {
      const record: StudentScheduleRecord = {
        userId,
        semester,
        crnList,
        updatedAt: new Date().toISOString(),
      };

      const key = `${SCHEDULE_STORAGE_PREFIX}${demo ? 'demo_' : ''}${userId}_${semester}`;
      localStorage.setItem(key, JSON.stringify(record));
      return record;
  },

  /**
   * Clears a student's enrolled schedule.
   */
  async clearStudentSchedule(userId: string, semester = '2026-Fall', demo = false): Promise<void> {
    // An empty saved schedule is distinct from a first visit with a demo preset.
    await this.saveStudentSchedule(userId, semester, [], demo);
  },

  /**
   * Helper utility to rehydrate full EnrolledSection objects from a list of CRNs
   * by cross-referencing the catalog courses data.
   */
  rehydrateSectionsFromCrns(crnList: string[], allCourses: Course[]): EnrolledSection[] {
    const enrolled: EnrolledSection[] = [];
    const crnSet = new Set(crnList);

    for (const course of allCourses) {
      for (const sec of course.sections) {
        if (crnSet.has(sec.crn)) {
          enrolled.push({
            ...sec,
            courseCode: course.courseCode,
            courseName: course.courseName,
            credits: course.credits,
            department: course.department,
            enrolledAt: Date.now(),
          });
        }
      }
    }

    return enrolled;
  },
};
