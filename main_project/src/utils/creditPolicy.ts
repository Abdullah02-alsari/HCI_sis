import type { Transcript } from '../types/transcript';

export function creditPolicy(transcript: Transcript | null) {
  const gpa = transcript?.cumulativeGpa;
  if (typeof gpa !== 'number' || !Number.isFinite(gpa) || gpa < 0 || gpa > 5) {
    return { maxCredits: null, reason: 'Enter your cumulative GPA on the sign-in page before selecting courses.' };
  }
  return gpa < 2
    ? { maxCredits: 11, reason: 'معدلك أقل من 2: الحد الأعلى 11 ساعة. راجع القبول والتسجيل لطلب أكثر من ذلك.' }
    : { maxCredits: 18, reason: 'Maximum planning load: 18 credit hours.' };
}

export function creditLimitIssue(credits: number, transcript: Transcript | null): string | null {
  const policy = creditPolicy(transcript);
  if (policy.maxCredits === null) return policy.reason;
  if (credits <= policy.maxCredits) return null;
  return policy.maxCredits === 11 ? policy.reason
    : `Cannot enroll: Exceeds maximum allowance of ${policy.maxCredits} credit hours (${credits} cr requested)`;
}
