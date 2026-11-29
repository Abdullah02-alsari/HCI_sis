import { normalizeTranscriptText, parseTranscriptRows } from './transcriptRows';
import type { CourseOutcome, Transcript, TranscriptEntry } from '../types/transcript';

export function outcomeForGrade(grade: string): CourseOutcome {
  const clean = grade.trim().toUpperCase();
  if (/^(A\+?|B\+?|C\+?|D\+?|P|PASS|PASSED|S|CR)$/.test(clean)) return 'passed';
  if (/^(F|FAIL|FAILED|NP|U|NC)$/.test(clean)) return 'failed';
  if (/^(W|WP|WF|WITHDRAWN)$/.test(clean)) return 'withdrawn';
  if (/^(IP|I|IC|IN PROGRESS|INCOMPLETE)$/.test(clean)) return 'in-progress';
  return 'unknown';
}

/** Parse only actual course rows; never infer a student's major from their course prefixes. */
export function parseTranscriptText(text: string): TranscriptEntry[] { return parseTranscriptRows(text).entries; }

const programAliases: Record<string, string[]> = {
  AI: ['artificial intelligence', 'الذكاء الاصطناعي'], CS: ['computer science', 'computer sciences', 'علوم الحاسب', 'علوم الحاسب الآلي'], SE: ['software engineering', 'هندسة البرمجيات'],
  CE: ['civil engineering', 'الهندسة المدنية'], AE: ['architectural engineering', 'architecture engineering', 'الهندسة المعمارية'], EE: ['electrical engineering', 'الهندسة الكهربائية'],
  INTD: ['interior design engineering', 'interior design'], FC: ['forensic computing', 'digital forensics and cyber security', 'cyber security and digital forensics'],
  IHM: ['international hospitality management', 'hospitality management', 'إدارة الضيافة الدولية'], BSA: ['business analytics', 'تحليلات الأعمال'], ACCT: ['accounting', 'المحاسبة'], MGT: ['management', 'business management', 'الإدارة', 'إدارة الأعمال'],
};
export function resolveTranscriptMajor(value: string): string | undefined {
  const normalize = (text: string) => text.toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
  const text = normalize(value).replace(/^(?:bachelor(?:'s)?(?: of (?:science|engineering|business administration))?|b s c|b s|bsc|bs|beng)\s+(?:in\s+)?/, '').replace(/^بكالوريوس\s+(?:في\s+)?/, '').trim();
  if (Object.hasOwn(programAliases, text.toUpperCase())) return text.toUpperCase();
  const compact = text.replace(/\s/g, '').replace(/^(?:bachelorofsciencein|bachelorofscience|bachelorofengineeringin|bachelorofengineering|bscin|bsin|bsc|bs|بكالوريوسفي|بكالوريوس)/, '');
  const matches = Object.entries(programAliases).filter(([, aliases]) => aliases.some(alias => normalize(alias).replace(/\s/g, '') === compact));
  return matches.length === 1 ? matches[0][0] : undefined;
}

/** Extract explicit cumulative GPA and metadata; never estimate it from partial course rows. */
export function parseTranscriptMetadata(raw: string): Pick<Transcript, 'cumulativeGpa' | 'gpaSource' | 'studentId' | 'studentIdConflict' | 'metadataWarning' | 'programName' | 'majorCode' | 'majorConflict' | 'studentName' | 'totalEarnedCredits'> {
  const text = normalizeTranscriptText(raw);

  // Extract student name cleanly (stop before tab gaps or institutional headers)
  const nameMatch = /(?:^|\n|\t)\s*(?:Name|اسم الطالب)\s*[:=,|\t]+\s*([A-Za-z ,.'-]+?|\b[\u0621-\u064A ]+?)(?=\s*(?:\t|University|جامعة|Admission|Student|Date|FPH5|$|\n))/i.exec(text);
  let studentName: string | undefined;
  if (nameMatch && nameMatch[1].trim()) {
    const cleanNameRaw = nameMatch[1].trim().replace(/\s+/g, ' ');
    if (cleanNameRaw.includes(',')) {
      const parts = cleanNameRaw.split(',').map(p => p.trim()).filter(Boolean);
      if (parts.length === 2) {
        studentName = `${parts[1]} ${parts[0]}`.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
      } else {
        studentName = cleanNameRaw.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
      }
    } else {
      studentName = cleanNameRaw.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    }
  }

  // Extract cumulative GPA (in multi-tier transcripts like Prep + Undergrad, select the undergraduate / final CGPA)
  const matches = [...text.matchAll(/(?:cumulative\s*(?:G\.?P\.?A\.?|grade point average)|CGPA|المعدل\s*التراكمي)[\s:,=|\t]*([0-9]+(?:\.[0-9]+)?)(?:\s*(?:\/|out of)\s*([45]))?/gi)];
  const rawValues = matches.map(match => Number(match[1])).filter(v => v >= 0 && v <= 5);
  const gpaValue = rawValues.length > 0 ? rawValues[rawValues.length - 1] : undefined;
  const valid = gpaValue !== undefined;

  // Extract total earned credits if explicitly labeled in transcript header/summary
  const earnedMatches = [...text.matchAll(/(?:Total Earned|الساعات المكتسبة)[\s:,=|\t]*([0-9]+)/gi)];
  const totalEarnedCredits = earnedMatches.length > 0 ? Number(earnedMatches[earnedMatches.length - 1][1]) : undefined;

  const ids = [...new Set([...text.matchAll(/(?:student\s*(?:id|number)|الرقم\s*(?:الجامعي|الأكاديمي))[\s:#,=|\t]*([0-9]{7,10})(?![0-9])/gi)].map(match => match[1]))];
  const majorLabels = [...text.matchAll(/^(major|program(?: of study)?|academic program|degree program|التخصص|البرنامج(?: الأكاديمي)?)[ \t]*[:,=|\t]+[ \t]*(.+)$/gmi)];
  const explicitMajors = majorLabels.filter(match => /^(major|التخصص)$/i.test(match[1]));
  const names = [...new Set((explicitMajors.length ? explicitMajors : majorLabels).map(match => match[2].split('\t')[0].replace(/^"|"$/g, '').trim()))];
  const majors = [...new Set(names.map(resolveTranscriptMajor).filter(Boolean))];
  const majorCode = names.length > 0 && majors.length === 1 && names.every(name => resolveTranscriptMajor(name) === majors[0]) ? majors[0] : undefined;
  return {
    ...(studentName ? { studentName } : {}),
    ...(names.length ? { programName: names.join(' / ') } : {}),
    ...(majorCode ? { majorCode } : {}),
    ...(names.length > 1 && !majorCode ? { majorConflict: true } : {}),
    ...(valid ? { cumulativeGpa: gpaValue, gpaSource: 'transcript' as const } : {}),
    ...(totalEarnedCredits ? { totalEarnedCredits } : {}),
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
