import type { StudentTranscript } from '../types/transcript';

export type GpaTranscriptLike = StudentTranscript | { cumulativeGpa?: number } | null | undefined;

export function creditPolicy(transcript: GpaTranscriptLike) {
  const gpa = transcript?.cumulativeGpa;
  if (typeof gpa !== 'number' || !Number.isFinite(gpa) || gpa < 0 || gpa > 5) {
    return { maxCredits: 18, reason: 'Maximum planning load: 18 credit hours.' };
  }
  return gpa < 2
    ? { maxCredits: 11, reason: 'معدلك أقل من 2: الحد الأعلى 11 ساعة. راجع القبول والتسجيل لطلب أكثر من ذلك.' }
    : { maxCredits: 18, reason: 'Maximum planning load: 18 credit hours.' };
}

export function creditLimitIssue(credits: number, transcript: GpaTranscriptLike, language: 'ar' | 'en' = 'en'): string | null {
  const policy = creditPolicy(transcript);
  if (policy.maxCredits === null) return policy.reason;
  if (credits <= policy.maxCredits) return null;
  if (policy.maxCredits === 11) {
    return language === 'ar'
      ? policy.reason
      : `Your GPA is below 2.0: Maximum allowance is 11 credits. Contact Admissions & Registration to request more. (${credits} cr requested)`;
  }
  return language === 'ar'
    ? `لا يمكن التسجيل: تجاوزت الحد الأقصى المسموح به (${policy.maxCredits} ساعة معتمدة - المطلوب: ${credits} ساعة)`
    : `Cannot enroll: Exceeds maximum allowance of ${policy.maxCredits} credit hours (${credits} cr requested)`;
}
