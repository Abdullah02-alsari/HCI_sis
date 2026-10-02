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
    const gradeIndex = tokens.findLastIndex(token => /^(?:[ABCD]\+?|F|P|S|CR|NP|U|NC|W|WP|WF|IP|I|IC|PASS|PASSED|FAIL|FAILED|WITHDRAWN)$/i.test(token));
    const grade = gradeIndex >= 0 ? tokens[gradeIndex].toUpperCase() : '';
    // Structured CSV/TSV and common PDF layout: code, title, credits, grade, points.
    const creditIndex = gradeIndex > 0 && /^\d(?:\.\d+)?$/.test(tokens[gradeIndex - 1]) ? gradeIndex - 1 : -1;
    const titleEnd = creditIndex >= 0 ? creditIndex : gradeIndex >= 0 ? gradeIndex : tokens.length;
    entries.push({ courseCode: `${match[1].toUpperCase()} ${match[2].toUpperCase()}`, title: tokens.slice(0, titleEnd).join(' '), grade,
      credits: creditIndex >= 0 ? Number(tokens[creditIndex]) : null, outcome: outcomeForGrade(grade) });
  }
  return entries;
}

export function passedCourseCodes(transcript: Transcript | null): Set<string> {
  return new Set(transcript?.confirmed ? transcript.entries.filter(entry => entry.outcome === 'passed').map(entry => entry.courseCode) : []);
}

export function completedCredits(transcript: Transcript | null): number {
  const unique = new Map<string, number>();
  if (transcript?.confirmed) for (const entry of transcript.entries) if (entry.outcome === 'passed') unique.set(entry.courseCode, Math.max(unique.get(entry.courseCode) ?? 0, entry.credits ?? 0));
  return [...unique.values()].reduce((sum, credits) => sum + credits, 0);
}
