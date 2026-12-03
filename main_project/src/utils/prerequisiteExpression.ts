/**
 * Parses study-plan prerequisite text into AND-of-OR groups.
 *
 * Separators:
 *   ","  "&"  ";"  "and"  -> every part is required (AND)
 *   "/"  "or"             -> any one course in the part is enough (OR)
 *
 * A bare course number inherits the previous subject, so
 * "HOSP 101, 102, 103" means HOSP 101, HOSP 102 and HOSP 103.
 * Parts that name no course (e.g. "Senior Standing") are kept as text for display
 * but are not checked against the transcript.
 */
const CODE_RE = /\b([A-Z]{2,5})\s*-?\s*(\d{3}[A-Z]?)\b/;
const BARE_NUMBER_RE = /^(\d{3}[A-Z]?)$/;

export type PrerequisiteGroups = string[][];

type PrerequisitePart = { kind: 'courses'; alternatives: string[] } | { kind: 'text'; text: string };

function parseParts(text: string | null | undefined): PrerequisitePart[] {
  if (!text || !text.trim()) return [];
  const parts: PrerequisitePart[] = [];
  let lastSubject = '';
  for (const andPart of text.split(/\s*(?:,|&|;|\band\b)\s*/i)) {
    const trimmed = andPart.trim();
    if (!trimmed || /^\*+$/.test(trimmed)) continue;
    const alternatives: string[] = [];
    for (const orPart of trimmed.split(/\s*(?:\/|\bor\b)\s*/i)) {
      const part = orPart.trim();
      if (!part) continue;
      const code = CODE_RE.exec(part);
      if (code) {
        lastSubject = code[1];
        alternatives.push(`${code[1]} ${code[2].toUpperCase()}`);
        continue;
      }
      const bare = BARE_NUMBER_RE.exec(part);
      if (bare && lastSubject) alternatives.push(`${lastSubject} ${bare[1].toUpperCase()}`);
    }
    parts.push(alternatives.length
      ? { kind: 'courses', alternatives: [...new Set(alternatives)] }
      : { kind: 'text', text: trimmed });
  }
  return parts;
}

/** Required course groups: every group must be met, any one code inside a group meets it. */
export function parsePrerequisiteGroups(text: string | null | undefined): PrerequisiteGroups {
  return parseParts(text).flatMap(part => part.kind === 'courses' ? [part.alternatives] : []);
}

/** Every course code mentioned, in order, without duplicates. */
export function prerequisiteCodes(text: string | null | undefined): string[] {
  return [...new Set(parsePrerequisiteGroups(text).flat())];
}

/** "MATH 101" or "ENGG 203 or CE 201". */
export function formatPrerequisiteGroup(group: string[], orWord = 'or'): string {
  return group.join(` ${orWord} `);
}

/** One display item per required part, e.g. ["MATH 101", "ENGG 203 or CE 201", "Senior Standing"]. */
export function prerequisiteDisplayList(text: string | null | undefined, orWord = 'or'): string[] {
  return [...new Set(parseParts(text).map(part =>
    part.kind === 'courses' ? formatPrerequisiteGroup(part.alternatives, orWord) : part.text))];
}

export interface PrerequisiteEvaluation {
  isMet: boolean;
  /** Groups with no satisfied alternative. */
  missingGroups: string[][];
}

export function evaluatePrerequisiteGroups(
  groups: PrerequisiteGroups,
  isSatisfied: (code: string) => boolean,
): PrerequisiteEvaluation {
  const missingGroups = groups.filter(group => !group.some(code => isSatisfied(code)));
  return { isMet: missingGroups.length === 0, missingGroups };
}
