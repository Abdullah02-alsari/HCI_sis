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
  if (['coursecode', 'courseid', 'courseno', 'coursenumber', 'catalogno', 'subjectcourse', 'subjectcatalog', 'رمزالمقرر', 'رمزالمادة'].includes(header)) return 'code';
  if (['subject', 'subjectcode', 'department', 'القسم'].includes(header)) return 'subject';
  if (['code', 'number', 'catalognumber', 'رقمالمقرر'].includes(header)) return 'number';
  if (['coursetitle', 'coursename', 'description', 'coursedescription', 'title', 'اسمالمقرر', 'اسمالمادة'].includes(header)) return 'title';
  if (['grade', 'lettergrade', 'officialgrade', 'grd', 'التقدير', 'الدرجةالحرفية'].includes(header)) return 'grade';
  if (['credits', 'credithours', 'credit', 'units', 'unitstaken', 'credithrs', 'crhr', 'hrs', 'attemptedunits', 'attemptedcredits', 'hours', 'cr', 'ch', 'الساعات', 'الساعاتالمعتمدة', 'عددالساعات'].includes(header)) return 'credits';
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

const TERM_HEADER_RE = /^(?:Acad Year\s+\d{4}\s*-\s*\d{4}\s+(?:Fall|Spring|Summer)|(?:Fall|Spring|Summer)\s+\d{4}(?:\s*-\s*\d{4})?)/i;
const STOP_CONTINUATION_RE = /^(?:Sem GPA|Cum GPA|Acad Year|End of|Beginning of|College:|Degree:|Major:|Program:|Confer Date:|Total Credits|Total Earned|Cumulative GPA|PREP Record|Undergraduate Record|University Registrar|Dean of Students|University Of Prince|Page#|Name:|Student ID:|Admission Date:|Student Status:|Date Issued:|Study Mode:|Subject\b|Code\b|Cr\/Hr\b|Points\b|Current Total|Cumulative Total|GPA\b)/i;

/** Read known columns in either order. Unsupported rows stay unknown instead of becoming passed. */
export function parseTranscriptRows(raw: string): { entries: TranscriptEntry[]; warnings: string[] } {
  const text = normalizeTranscriptText(raw);
  const rawLines = text.split('\n');

  // Pre-process lines: preserve term markers and append wrapped title continuations cleanly
  const codeStartPattern = /^\s*([A-Z]{2,6}\s*[- \t]?\s*\d{3}[A-Z]?)(?=[\s,;|]|$)/i;
  const entries: TranscriptEntry[] = [];
  const warnings: string[] = [];

  // Check if file is clean CSV/TSV with single structured header
  const nonEmptyLines = rawLines.map(l => l.trim()).filter(Boolean);
  const firstHeaderLine = nonEmptyLines.find(line => {
    for (const sep of ['\t', ',', ';', '|']) {
      if (!line.includes(sep)) continue;
      const roles = line.split(sep).map(headerRole);
      if (roles.includes('grade') && (roles.includes('code') || (roles.includes('subject') && roles.includes('number')))) {
        return true;
      }
    }
    return false;
  });

  // For standard single-table CSV/TSV without UPM two-tier split headers, parse cleanly
  const hasUpmPdfMarkers = /Acad Year\s+\d{4}|Sem GPA|University Of Prince Mugrin/i.test(text);
  const delimiter = !hasUpmPdfMarkers
    ? (['\t', ',', ';', '|'].find(separator => nonEmptyLines.some(line => {
        const roles = line.split(separator).map(headerRole);
        return roles.includes('grade') && (roles.includes('code') || (roles.includes('subject') && roles.includes('number')));
      })) ?? (text.includes('\t') ? '\t' : text.includes(',') ? ',' : null))
    : (text.includes('\t') ? '\t' : null);

  if (!hasUpmPdfMarkers && delimiter && firstHeaderLine) {
    const rows = delimitedRows(nonEmptyLines.join('\n'), delimiter);
    let columns: string[] | null = null;
    for (const cells of rows) {
      const roles = cells.map(headerRole);
      if (roles.includes('subject')) roles.forEach((role, index) => {
        if (role === 'code' && ['coursenumber', 'courseno', 'course', 'catalogno', 'code'].includes(cleanHeader(cells[index]))) roles[index] = 'number';
      });
      if (roles.includes('grade') && (roles.includes('code') || (roles.includes('subject') && roles.includes('number')))) { columns = roles; continue; }
      if (!cells.some(Boolean)) continue;
      if (columns) {
        const starts = columns.flatMap((role, index) => role === 'code' || role === 'subject' ? [index] : []);
        let structured = false;
        for (let group = 0; group < starts.length; group++) {
          const start = starts.length === 1 ? 0 : starts[group]; const end = starts[group + 1] ?? columns.length;
          const find = (role: string) => columns!.findIndex((value, index) => index >= start && index < end && value === role);
          const value = (role: string) => cells[find(role)] ?? '';
          const code = courseCode(value('code') || `${value('subject')} ${value('number')}`);
          if (!code) continue;
          structured = true;
          const grade = value('grade').trim().toUpperCase(); const credits = value('credits');
          entries.push({ courseCode: code, title: value('title'), grade, outcome: result(grade), credits: numeric.test(credits) && Number(credits) <= 30 ? Number(credits) : null });
        }
        if (structured) continue;
      }
    }
    if (entries.length > 0) {
      const unknown = entries.filter(entry => entry.outcome === 'unknown').length;
      if (unknown) warnings.push(`${unknown} course result(s) could not be read confidently and do not count as passed.`);
      return { entries, warnings };
    }
  }

  // Row-by-row parser supporting multi-line wrapped course titles and UPM PDF layout
  let currentTerm: string | undefined;
  let lineIdx = 0;

  while (lineIdx < rawLines.length) {
    const line = rawLines[lineIdx].trim();
    lineIdx++;
    if (!line) continue;

    if (TERM_HEADER_RE.test(line)) {
      currentTerm = line.replace(/\t+/g, ' ').trim();
      continue;
    }

    const match = codeStartPattern.exec(line);
    if (!match) continue;

    const code = courseCode(match[1]);
    if (!code) continue;

    let combined = line;
    let tokens = combined.slice(match[0].length).replace(/^[\s,;|]+/, '').split(/[\s,;|]+/).filter(Boolean);

    // If the grade/IP is NOT on this line yet, look ahead for wrapped title + grade line
    const hasGradeOrIp = (toks: string[]) =>
      toks.some((t, i) => i > 0 && numeric.test(toks[i - 1]) && gradePattern.test(t)) ||
      (toks.length >= 2 && numeric.test(toks[toks.length - 2]) && toks[toks.length - 1] === '0.00');

    while (!hasGradeOrIp(tokens) && lineIdx < rawLines.length) {
      const next = rawLines[lineIdx].trim();
      if (!next || codeStartPattern.test(next) || TERM_HEADER_RE.test(next) || STOP_CONTINUATION_RE.test(next)) break;
      combined += ' ' + next;
      lineIdx++;
      tokens = combined.slice(match[0].length).replace(/^[\s,;|]+/, '').split(/[\s,;|]+/).filter(Boolean);
    }

    const gradeIndex = tokens.findLastIndex((token, index) => index > 0 && numeric.test(tokens[index - 1]) && gradePattern.test(token));
    const suffix = gradeIndex >= 0 ? tokens.slice(gradeIndex + 1) : [];
    const clear = gradeIndex >= 0 && suffix.length <= 1 && suffix.every(value => /^\d+(?:\.\d+)?$/.test(value))
      && !/[A-Z]{2,6}\s*\d{3}/i.test(tokens.join(' '));

    let grade = clear ? tokens[gradeIndex].toUpperCase() : '';
    let creditIndex = clear ? gradeIndex - 1 : -1;
    let outcome = result(grade);

    // Support in-progress courses with credits + zero GPA points and no grade letter
    if (!clear && tokens.length >= 2 && numeric.test(tokens[tokens.length - 2]) && tokens[tokens.length - 1] === '0.00') {
      grade = 'IP';
      creditIndex = tokens.length - 2;
      outcome = 'in-progress';
    }

    let title = tokens.slice(0, creditIndex >= 0 ? creditIndex : tokens.length).join(' ');

    // Capture pure text continuation lines wrapped right below a parsed row (e.g. "Mathematics I (Science )", "Laboratory")
    while (lineIdx < rawLines.length) {
      const next = rawLines[lineIdx].trim();
      if (
        !next ||
        codeStartPattern.test(next) ||
        TERM_HEADER_RE.test(next) ||
        STOP_CONTINUATION_RE.test(next) ||
        /\d+\.\d{2}/.test(next)
      ) {
        break;
      }
      // Only append short title continuations (non-numeric)
      if (!numeric.test(next) && next.split(/\s+/).length <= 8) {
        title = `${title} ${next.replace(/\t+/g, ' ')}`.replace(/\s+/g, ' ').trim();
        lineIdx++;
      } else {
        break;
      }
    }

    entries.push({
      courseCode: code,
      title: title || code,
      grade,
      credits: creditIndex >= 0 && Number(tokens[creditIndex]) <= 30 ? Number(tokens[creditIndex]) : null,
      outcome,
      ...(currentTerm ? { term: currentTerm } : {}),
    });
  }

  const unknown = entries.filter(entry => entry.outcome === 'unknown').length;
  if (unknown) warnings.push(`${unknown} course result(s) could not be read confidently and do not count as passed.`);
  return { entries, warnings };
}

export interface PdfTextItem { str: string; transform: number[]; width: number; height?: number }

function itemsToRows(items: PdfTextItem[]): string[] {
  const rows: { y: number; items: PdfTextItem[] }[] = [];
  for (const item of [...items].filter(item => item.str.trim()).sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4])) {
    let row = rows.find(r => Math.abs(r.y - item.transform[5]) <= 2.5);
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
  });
}

/**
 * PDF content order is not row order: group by baseline, sort by x,
 * and split two-column academic tables cleanly left-then-right when detected.
 */
export function extractPdfRows(items: PdfTextItem[]): string {
  const cleanItems = items.filter(item => item.str.trim());
  // Detect side-by-side UPM transcript columns (e.g., two "Subject" headers or two "Acad Year" headers across x)
  const colAnchors = cleanItems.filter(it => /^(?:Subject|Acad Year)/i.test(it.str.trim()));
  const leftAnchors = colAnchors.filter(it => it.transform[4] < 240);
  const rightAnchors = colAnchors.filter(it => it.transform[4] > 320);

  if (leftAnchors.length > 0 && rightAnchors.length > 0) {
    const splitX = Math.min(...rightAnchors.map(it => it.transform[4])) - 12;
    const bodyTopY = Math.max(...colAnchors.map(it => it.transform[5])) + 18;
    const headerItems = cleanItems.filter(it => it.transform[5] > bodyTopY);
    const leftBodyItems = cleanItems.filter(it => it.transform[5] <= bodyTopY && it.transform[4] < splitX);
    const rightBodyItems = cleanItems.filter(it => it.transform[5] <= bodyTopY && it.transform[4] >= splitX);
    return [
      ...itemsToRows(headerItems),
      ...itemsToRows(leftBodyItems),
      ...itemsToRows(rightBodyItems),
    ].join('\n');
  }

  return itemsToRows(cleanItems).join('\n');
}
