import type { TranscriptEntry } from '../types/transcript';

export function normalizeTranscriptText(text: string) {
  return text.normalize('NFKC').replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) - (char >= '۰' ? 0x6f0 : 0x660)))
    .replace(/٫/g, '.').replace(/[\ufeff\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\r/g, '');
}

const codePattern = /^([A-Z]{2,6})\s*[- ]?\s*(\d{3}[A-Z]?)$/i;
function courseCode(value: string) {
  const match = codePattern.exec(value.trim());
  return match ? `${match[1].toUpperCase()} ${match[2].toUpperCase()}` : null;
}
const gradePattern = /^(?:[ABCD]\+?|F|P|S|CR|NP|U|NC|W|WP|WF|IP|I|IC|PASS|PASSED|FAIL|FAILED|WITHDRAWN)$/i;
const numeric = /^\d{1,2}(?:\.\d+)?$/;
const cleanHeader = (value: string) => value.toLowerCase().replace(/[^a-z\u0600-\u06ff]/g, '');

function headerRole(value: string): string {
  const header = cleanHeader(value);
  if (['coursecode','courseid','courseno','coursenumber','catalogno','subjectcourse','subjectcatalog','رمزالمقرر','رمزالمادة'].includes(header)) return 'code';
  if (['subject','subjectcode','department','القسم'].includes(header)) return 'subject';
  if (['number','catalognumber','رقمالمقرر'].includes(header)) return 'number';
  if (['coursetitle','coursename','description','coursedescription','title','اسمالمقرر','اسمالمادة'].includes(header)) return 'title';
  if (['grade','lettergrade','officialgrade','grd','التقدير','الدرجةالحرفية'].includes(header)) return 'grade';
  if (['credits','credithours','credit','units','unitstaken','credithrs','hrs','attemptedunits','attemptedcredits','hours','cr','ch','الساعات','الساعاتالمعتمدة','عددالساعات'].includes(header)) return 'credits';
  if (header === 'course') return 'code';
  return '';
}

/** Quote-aware CSV/TSV parsing; a comma in a quoted title is not another column. */
function delimitedRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let field = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"' && (quoted || !field.trim())) quoted = !quoted;
    else if (!quoted && (char === delimiter || char === '\n')) {
      row.push(field.trim()); field = '';
      if (char === '\n') { rows.push(row); row = []; }
    } else field += char;
  }
  row.push(field.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}

function result(grade: string): TranscriptEntry['outcome'] {
  if (/^(A\+?|B\+?|C\+?|D\+?|P|PASS|PASSED|S|CR)$/.test(grade)) return 'passed';
  if (/^(F|FAIL|FAILED|NP|U|NC)$/.test(grade)) return 'failed';
  if (/^(W|WP|WF|WITHDRAWN)$/.test(grade)) return 'withdrawn';
  if (/^(IP|I|IC)$/.test(grade)) return 'in-progress';
  return 'unknown';
}

/** Read known columns in either order. Unsupported rows stay unknown instead of becoming passed. */
export function parseTranscriptRows(raw: string): { entries: TranscriptEntry[]; warnings: string[] } {
  const text = normalizeTranscriptText(raw);
  const rawLines = text.split('\n');

  // Pre-process lines: merge multi-line course rows where course title wrapped into subsequent lines before credits and grade
  const codeStartPattern = /^\s*([A-Z]{2,6}\s*[- ]?\s*\d{3}[A-Z]?)(?=[\s,;|]|$)/i;
  const lines: string[] = [];
  let lineIdx = 0;
  while (lineIdx < rawLines.length) {
    let line = rawLines[lineIdx].trim();
    if (codeStartPattern.test(line)) {
      while (lineIdx + 1 < rawLines.length) {
        const next = rawLines[lineIdx + 1].trim();
        if (
          !next ||
          codeStartPattern.test(next) ||
          /^(?:Sem GPA|Cum GPA|Acad Year|End of|Beginning of|College:|Degree:|Major:|Total Credits|Total Earned|Cumulative GPA)/i.test(next)
        ) {
          break;
        }
        line += ' ' + next;
        lineIdx++;
        const tokens = line.split(/\s+/);
        if (tokens.some(t => gradePattern.test(t))) {
          break;
        }
      }
    }
    lines.push(line);
    lineIdx++;
  }

  const delimiter = ['\t', ',', ';', '|'].find(separator => lines.some(line => {
    const roles = line.split(separator).map(headerRole);
    return roles.includes('grade') && (roles.includes('code') || roles.includes('subject'));
  })) ?? (text.includes('\t') ? '\t' : text.includes(',') ? ',' : null);
  const rows = delimiter ? delimitedRows(lines.join('\n'), delimiter) : lines.map(line => line.trim().split(/\s{2,}/));
  let columns: string[] | null = null;
  const entries: TranscriptEntry[] = []; const warnings: string[] = [];
  for (const cells of rows) {
    const roles = cells.map(headerRole);
    if (roles.includes('subject')) roles.forEach((role, index) => {
      if (role === 'code' && ['coursenumber', 'courseno', 'course', 'catalogno'].includes(cleanHeader(cells[index]))) roles[index] = 'number';
    });
    if (roles.includes('grade') && (roles.includes('code') || (roles.includes('subject') && roles.includes('number')))) { columns = roles; continue; }
    if (!cells.some(Boolean)) continue;
    let structured = false;
    if (columns) {
      const layout = columns;
      const starts = layout.flatMap((role, index) => role === 'code' || role === 'subject' ? [index] : []);
      for (let group = 0; group < starts.length; group++) {
        const start = starts.length === 1 ? 0 : starts[group]; const end = starts[group + 1] ?? layout.length;
        const find = (role: string) => layout.findIndex((value, index) => index >= start && index < end && value === role);
        const value = (role: string) => cells[find(role)] ?? '';
        const code = courseCode(value('code') || `${value('subject')} ${value('number')}`);
        if (!code) continue;
        structured = true;
        const grade = value('grade').trim().toUpperCase(); const credits = value('credits');
        entries.push({ courseCode: code, title: value('title'), grade, outcome: result(grade), credits: numeric.test(credits) && Number(credits) <= 30 ? Number(credits) : null });
      }
    }
    if (structured) continue;
    // In headerless files, only code/title/credits/grade is recognized automatically.
    // A course code must start a row; prerequisite notes are never imported as attempts.
    const line = cells.join('\t').trim();
    const match = /^([A-Z]{2,6}\s*[- ]?\s*\d{3}[A-Z]?)(?=[\s,;|]|$)/i.exec(line);
    if (!match) continue;
    const code = courseCode(match[1]); if (!code) continue;
    const tokens = line.slice(match[0].length).replace(/^[\s,;|]+/, '').split(/[\s,;|]+/).filter(Boolean);
    const gradeIndex = tokens.findLastIndex((token, index) => index > 0 && numeric.test(tokens[index - 1]) && gradePattern.test(token));
    // Multiple course codes or extra values after a supposed grade cannot safely be assigned.
    const suffix = gradeIndex >= 0 ? tokens.slice(gradeIndex + 1) : [];
    const clear = gradeIndex >= 0 && suffix.length <= 1 && suffix.every(value => /^\d+(?:\.\d+)?$/.test(value))
      && !/[A-Z]{2,6}\s*\d{3}/i.test(tokens.join(' '));
    let grade = clear ? tokens[gradeIndex].toUpperCase() : '';
    let creditIndex = clear ? gradeIndex - 1 : -1;
    let outcome = result(grade);

    // Support in-progress courses with zero points/no grade (e.g. current semester offerings)
    if (!clear && tokens.length >= 2 && numeric.test(tokens[tokens.length - 2]) && tokens[tokens.length - 1] === '0.00') {
      grade = 'IP';
      creditIndex = tokens.length - 2;
      outcome = 'in-progress';
    }

    entries.push({
      courseCode: code,
      title: tokens.slice(0, creditIndex >= 0 ? creditIndex : tokens.length).join(' '),
      grade,
      credits: creditIndex >= 0 && Number(tokens[creditIndex]) <= 30 ? Number(tokens[creditIndex]) : null,
      outcome,
    });
  }
  const unknown = entries.filter(entry => entry.outcome === 'unknown').length;
  if (unknown) warnings.push(`${unknown} course result(s) could not be read confidently and do not count as passed.`);
  return { entries, warnings };
}

export interface PdfTextItem { str: string; transform: number[]; width: number; height?: number }
/** PDF content order is not row order: group by baseline, then sort every row by x. */
export function extractPdfRows(items: PdfTextItem[]): string {
  const rows: { y: number; items: PdfTextItem[] }[] = [];
  for (const item of [...items].filter(item => item.str.trim()).sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4])) {
    let row = rows.find(row => Math.abs(row.y - item.transform[5]) <= 2);
    if (!row) { row = { y: item.transform[5], items: [] }; rows.push(row); }
    row.items.push(item);
  }
  return rows.map(row => {
    let end: number | null = null; let line = '';
    for (const item of row.items.sort((a, b) => a.transform[4] - b.transform[4])) {
      const gap = end === null ? 0 : item.transform[4] - end;
      line += (end === null ? '' : gap > 10 ? '\t' : gap > 1.5 ? ' ' : '') + item.str;
      end = item.transform[4] + item.width;
    }
    return line;
  }).join('\n');
}
