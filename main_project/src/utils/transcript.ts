import type { CourseOutcome, Transcript, TranscriptEntry } from '../types/transcript';

export function outcomeForGrade(grade: string): CourseOutcome {
  const clean = grade.trim().toUpperCase();
  if (/^(A\+?|B\+?|C\+?|D\+?|P|PASS|PASSED|S|CR)$/.test(clean)) return 'passed';
  if (/^(F|FAIL|FAILED|NP|U|NC)$/.test(clean)) return 'failed';
  if (/^(W|WP|WF|WITHDRAWN)$/.test(clean)) return 'withdrawn';
  if (/^(IP|I|IC|IN PROGRESS|INCOMPLETE)$/.test(clean)) return 'in-progress';
  return 'unknown';
}

/** Conservative line parser: unrecognized grades stay unknown until the student reviews them. */
export function parseTranscriptText(text: string): TranscriptEntry[] {
  const entries: TranscriptEntry[] = [];
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const match = /\b([A-Z]{2,6})\s*[- ]?\s*(\d{3}[A-Z]?)\b/i.exec(line);
    if (!match) continue;
    const rest = line.slice(match.index + match[0].length).replace(/^[\s,;|\t]+/, '').trim();
    const tokens = rest.split(/[\s,;|\t]+/);
    const gradeIndex = tokens.findLastIndex((token, index) => index > 0 && /^\d{1,2}(?:\.\d+)?$/.test(tokens[index - 1]) && /^(?:[ABCD]\+?|F|P|S|CR|NP|U|NC|W|WP|WF|IP|I|IC|PASS|PASSED|FAIL|FAILED|WITHDRAWN)$/i.test(token));
    const grade = gradeIndex >= 0 ? tokens[gradeIndex].toUpperCase() : '';
    // Structured CSV/TSV and common PDF layout: code, title, credits, grade, points.
    const creditIndex = gradeIndex > 0 && /^\d{1,2}(?:\.\d+)?$/.test(tokens[gradeIndex - 1]) ? gradeIndex - 1 : -1;
    const titleEnd = creditIndex >= 0 ? creditIndex : gradeIndex >= 0 ? gradeIndex : tokens.length;
    entries.push({ courseCode: `${match[1].toUpperCase()} ${match[2].toUpperCase()}`, title: tokens.slice(0, titleEnd).join(' '), grade,
      credits: creditIndex >= 0 ? Number(tokens[creditIndex]) : null, outcome: outcomeForGrade(grade) });
  }
  return entries;
}

/** Extract explicit cumulative GPA only; never estimate it from partial course rows. */
export function parseTranscriptMetadata(raw: string): Pick<Transcript, 'cumulativeGpa' | 'gpaSource' | 'studentId' | 'studentIdConflict' | 'metadataWarning'> {
  const text = raw.replace(/[٠-٩]/g, value => String(value.charCodeAt(0) - 0x660)).replace(/٫/g, '.');
  const matches = [...text.matchAll(/(?:cumulative\s*(?:G\.?P\.?A\.?|grade point average)|CGPA|المعدل\s*التراكمي)[\s:,=|\t]*([0-9]+(?:\.[0-9]+)?)(?:\s*(?:\/|out of)\s*([45]))?/gi)];
  const values = [...new Set(matches.map(match => Number(match[1])))];
  const valid = values.length === 1 && values[0] >= 0 && values[0] <= 5 && matches.every(match => !match[2] || Number(match[1]) <= Number(match[2]));
  const ids = [...new Set([...text.matchAll(/(?:student\s*(?:id|number)|الرقم\s*(?:الجامعي|الأكاديمي))[\s:#,=|\t]*([0-9]{7,10})(?![0-9])/gi)].map(match => match[1]))];
  return {
    ...(valid ? { cumulativeGpa: values[0], gpaSource: 'transcript' as const } : {}),
    ...(ids.length === 1 ? { studentId: ids[0] } : {}),
    ...(ids.length > 1 ? { studentIdConflict: true } : {}),
    ...((matches.length && !valid) || ids.length > 1 ? { metadataWarning: 'Transcript identity or cumulative GPA is ambiguous. Check the original document.' } : {}),
  };
}

export function isUsableTranscript(value: unknown): value is Transcript {
  if (!value || typeof value !== 'object') return false;
  const data = value as Transcript;
  return data.confirmed === true && typeof data.sourceName === 'string' && Array.isArray(data.entries)
    && data.entries.every(entry => entry && typeof entry.courseCode === 'string' && /^[A-Z]{2,6} \d{3}[A-Z]?$/.test(entry.courseCode)
      && typeof entry.title === 'string' && typeof entry.grade === 'string'
      && ['passed', 'failed', 'in-progress', 'withdrawn', 'unknown'].includes(entry.outcome)
      && (entry.credits === null || (Number.isFinite(entry.credits) && entry.credits >= 0)));
}

export function passedCourseCodes(transcript: Transcript | null): Set<string> {
  return new Set(transcript?.confirmed ? transcript.entries.filter(entry => entry.outcome === 'passed').map(entry => entry.courseCode) : []);
}

export function completedCredits(transcript: Transcript | null): number {
  const unique = new Map<string, number>();
  if (transcript?.confirmed) for (const entry of transcript.entries) if (entry.outcome === 'passed') unique.set(entry.courseCode, Math.max(unique.get(entry.courseCode) ?? 0, entry.credits ?? 0));
  return [...unique.values()].reduce((sum, credits) => sum + credits, 0);
}
