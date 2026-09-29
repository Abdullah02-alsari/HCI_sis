import type { EnrolledSection } from '../types/course';

const DAY_MAP: Record<string, { code: string; offsetDays: number }> = {
  Sunday: { code: 'SU', offsetDays: 0 },
  Monday: { code: 'MO', offsetDays: 1 },
  Tuesday: { code: 'TU', offsetDays: 2 },
  Wednesday: { code: 'WE', offsetDays: 3 },
  Thursday: { code: 'TH', offsetDays: 4 },
};

/**
 * Formats date and time into iCalendar UTC/local timestamp format (YYYYMMDDTHHMMSS)
 */
function formatIcsDateTime(year: number, month: number, day: number, timeStr: string): string {
  const [h, m] = timeStr.split(':').map(Number);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${year}${pad(month)}${pad(day)}T${pad(h)}${pad(m)}00`;
}

/**
 * Generates an RFC 5545 .ics calendar string from enrolled sections
 * for Fall Semester 2026-2027 (Starting Sunday Sept 13, 2026 to Thursday Jan 14, 2027).
 */
export function generateIcsCalendar(enrolledSections: EnrolledSection[]): string {
  const semesterStartYear = 2026;
  const semesterStartMonth = 9; // September
  const semesterStartSunday = 13; // 2026-09-13 is Sunday

  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  const icsLines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Smart SIS Portal//Course Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:University Schedule Fall 2026-2027',
    'X-WR-TIMEZONE:Asia/Riyadh',
  ];

  enrolledSections.forEach((sec, idx) => {
    if (!sec.startTime || sec.startTime === 'TBA' || !sec.endTime || sec.endTime === 'TBA') {
      return;
    }

    if (!sec.days || sec.days.length === 0) {
      return;
    }

    // Determine first meeting day offset
    const validDays = sec.days.map(d => DAY_MAP[d]).filter(Boolean);
    if (validDays.length === 0) return;

    // Sort by day offset
    validDays.sort((a, b) => a.offsetDays - b.offsetDays);
    const firstDay = validDays[0];
    const byDayStr = validDays.map(d => d.code).join(',');

    const startDay = semesterStartSunday + firstDay.offsetDays;
    const dtStart = formatIcsDateTime(semesterStartYear, semesterStartMonth, startDay, sec.startTime);
    const dtEnd = formatIcsDateTime(semesterStartYear, semesterStartMonth, startDay, sec.endTime);

    icsLines.push(
      'BEGIN:VEVENT',
      `UID:sis-class-${sec.crn}-${idx}-${semesterStartYear}@smartsistouch.edu`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${byDayStr};UNTIL=20270115T235959Z`,
      `SUMMARY:${sec.courseCode} - ${sec.section} (${sec.type})`,
      `LOCATION:${sec.room || 'Campus'}`,
      `DESCRIPTION:${sec.courseName}\\nInstructor: ${sec.instructor}\\nCRN: ${sec.crn}\\nCredits: ${sec.credits} Cr`,
      'STATUS:CONFIRMED',
      'END:VEVENT'
    );
  });

  icsLines.push('END:VCALENDAR');
  return icsLines.join('\r\n');
}

/**
 * Triggers a browser download of the .ics calendar file
 */
export function downloadIcsFile(enrolledSections: EnrolledSection[], filename = 'schedule_fall2026.ics'): void {
  const icsData = generateIcsCalendar(enrolledSections);
  const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
