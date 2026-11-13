import { studyPlans } from './studyPlansData';

/** Degree programs and course subjects are separate: shared ME/MIS courses are not degree options. */
export const majorPrograms = [
  ...studyPlans.filter((plan, index, all) => all.findIndex(item => item.majorCode === plan.majorCode) === index)
    .map(plan => ({ code: plan.majorCode, name: plan.majorName, college: plan.college, planAvailable: true })),
  ...[{ code: 'CS', name: 'Computer Science', college: 'Computing', planAvailable: false },
    { code: 'ACCT', name: 'Accounting', college: 'Business', planAvailable: false },
    { code: 'MGT', name: 'Management', college: 'Business', planAvailable: false }]
    .filter(program => !studyPlans.some(plan => plan.majorCode === program.code)),
];
