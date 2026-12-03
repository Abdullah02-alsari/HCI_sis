/**
 * Override petitions (Screen S4).
 *
 * This prototype has no connection to the university's petition workflow, so a petition is
 * saved in this browser and prepared as an email the student sends themselves. Nothing here
 * claims that a request reached the department chair or that seats are being held.
 */
export interface OverridePetition {
  reference: string;
  studentId: string;
  studentName: string;
  department: string;
  courseCode: string;
  courseTitle: string;
  crn: string;
  reason: string;
  statement: string;
  createdAt: string;
  status: 'draft-saved';
}

const STORAGE_PREFIX = 'upm_petitions_';

function storageKey(studentId: string) {
  return `${STORAGE_PREFIX}${studentId}`;
}

export const petitionService = {
  list(studentId: string): OverridePetition[] {
    try {
      const raw = localStorage.getItem(storageKey(studentId));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  /** Saves the petition locally and returns it with a sequential reference (PET-<id>-<n>). */
  save(input: Omit<OverridePetition, 'reference' | 'createdAt' | 'status'>): OverridePetition {
    const existing = this.list(input.studentId);
    const petition: OverridePetition = {
      ...input,
      reference: `PET-${input.studentId}-${String(existing.length + 1).padStart(3, '0')}`,
      createdAt: new Date().toISOString(),
      status: 'draft-saved',
    };
    localStorage.setItem(storageKey(input.studentId), JSON.stringify([...existing, petition]));
    return petition;
  },

  /** A mailto: link with the petition filled in; the student chooses the recipient and sends it. */
  mailtoLink(petition: OverridePetition, reasonLabel: string): string {
    const subject = `Override request: ${petition.courseCode} CRN ${petition.crn} — ${petition.studentName} (${petition.studentId})`;
    const body = [
      `Reference: ${petition.reference}`,
      `Student: ${petition.studentName} (${petition.studentId}), ${petition.department}`,
      `Course: ${petition.courseCode} ${petition.courseTitle}, CRN ${petition.crn}`,
      `Reason: ${reasonLabel}`,
      '',
      petition.statement,
    ].join('\n');
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  },
};
