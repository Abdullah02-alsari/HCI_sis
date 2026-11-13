import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const errors = new WeakMap<Page, string[]>();
const student = { id: '999999999', name: 'Curriculum Review', email: 's999999999@upm.edu.sa',
  program: 'B.S. Artificial Intelligence', department: 'AI', standing: 'Good Standing' };

test.beforeEach(async ({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on('pageerror', error => messages.push(error.message));
  await page.goto('/');
  await page.evaluate(user => localStorage.setItem('upm_auth_user', JSON.stringify(user)), student);
  await page.evaluate(() => localStorage.setItem('upm_transcripts', JSON.stringify({'999999999': {confirmed:true,parserVersion:2,cumulativeGpa:3,gpaSource:'student',sourceName:'fixture.csv',entries:['MATH 002','MATH 204','CS 112','CS 201','CS 211','SE 262','ENGL 005','ENGL 101','AI 381','AI 306'].map(courseCode=>({courseCode,title:'Prerequisite fixture',credits:3,grade:'A',outcome:'passed'}))}})));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Major study plans', exact: true })).toBeVisible();
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));

async function catalog(page: Page, department: string, code: string) {
  await page.getByRole('button', { name: 'Course catalog', exact: true }).click();
  await page.locator('#department-select').selectOption(department);
  await page.getByPlaceholder(/^Search in/).fill(code);
  await page.getByRole('button', { name: 'Expand All', exact: true }).click();
}
function sectionCard(page: Page, crn: string) {
  return page.locator('div.rounded-md.border.text-xs').filter({ hasText: `CRN: ${crn}` });
}

test('all nine majors and both AI versions expose every source requirement and correct totals', async ({ page }) => {
  const plans = [ ['AE','ae-2'],['AI','ai-v2'],['BSA','bsa-5'],['CE','ce-3'],['EE','ee-6'],
    ['FC','fc-7'],['IHM','ihm'],['INTD','intd-4'],['SE','se-1'],['AI','ai-normal'] ];
  for (const [major,id] of plans) {
    const plan = JSON.parse(await readFile(new URL(`../../src/data/studyPlans/${id}.json`,import.meta.url),'utf8'));
    await page.locator('#plan-major').selectOption(major);
    if (major === 'AI') await page.locator('#plan-version').selectOption(id);
    const rows = plan.periods.flatMap((period: { requirements: unknown[] }) => period.requirements);
    await expect(page.locator('main > section').first().locator('div.p-3.border-t.border-slate-100')).toHaveCount(rows.length);
    const total = rows.filter((row: {counted?:boolean}) => row.counted !== false).reduce((sum:number,row:{credits:number}) => sum+row.credits,0);
    await expect(page.getByText(`Listed required credits: ${total}`,{exact:true})).toBeVisible();
  }
  await page.locator('#plan-major').selectOption('INTD');
  await page.locator('select[aria-label="Filter study plan by level"]').selectOption('3');
  await expect(page.getByText('Year 2, semester 1',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/View .* sections/})).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('co-op selection survives catalog navigation and unresolved identities never link to unrelated offerings', async ({ page }) => {
  await page.locator('#plan-route').selectOption('coop');
  await page.getByRole('textbox',{name:'Search study plan'}).fill('AI 493');
  await expect(page.getByText('AI 493',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Course catalog',exact:true}).click();
  await page.getByRole('button',{name:'Major study plans',exact:true}).click();
  await expect(page.locator('#plan-route')).toHaveValue('coop');
  for (const [major,code] of [['CE','CE 201'],['CE','CE 203'],['EE','EE 203'],['BSA','MATH 111']]) {
    await page.locator('#plan-major').selectOption(major);
    await page.getByRole('textbox',{name:'Search study plan'}).fill(code);
    const resolved=await page.evaluate(async code=>{
      const {getAllCourses}=await import('/src/data/coursesData.ts');
      const {studyPlans}=await import('/src/data/studyPlansData.ts');
      const {resolveStudyPlanIdentities,getRequirementCodes}=await import('/src/utils/studyPlan.ts');
      return resolveStudyPlanIdentities(studyPlans,getAllCourses()).flatMap(plan=>plan.periods.flatMap(period=>period.requirements)).some(req=>req.code===code&&getRequirementCodes(req).includes(code)&&getAllCourses().some(course=>course.courseCode===code&&course.sections.length>0));
    },code);
    await expect(page.getByRole('button',{name:`View ${code} sections`})).toHaveCount(resolved?1:0);
    if(!resolved) await expect(page.getByText(/different course title/)).toBeVisible();
  }
  await page.locator('#plan-major').selectOption('AI');
  await page.locator('#plan-version').selectOption('ai-normal');
  await page.getByRole('textbox',{name:'Search study plan'}).fill('Deep Learning');
  await expect(page.getByRole('button',{name:'View AI 418 sections'})).toHaveCount(0);
});

test('plan navigation, quick-jump reset, paired registration/drop, duplicate rejection, and closed-section rejection', async ({ page }) => {
  await page.getByRole('textbox',{name:'Search study plan'}).fill('AI 305');
  await page.getByRole('button',{name:'View AI 305 sections'}).click();
  await page.getByText('Browse departments and filters',{exact:true}).click();
  await page.getByRole('button',{name:'MATH',exact:true}).click();
  await expect(page.getByText('No matching courses found',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Sections for AI 305',{exact:true})).toHaveCount(0);
  await catalog(page,'MATH','MATH 101');
  const pair=await page.evaluate(async()=>{
    const {getAllCourses}=await import('/src/data/coursesData.ts');
    const {getPairedSection,checkCoupledSectionConflict}=await import('/src/utils/conflictDetector.ts');
    const course=getAllCourses().find(course=>course.courseCode==='MATH 101')!;
    const section=course.sections.find(section=>section.type==='Lecture'&&!checkCoupledSectionConflict(section,course,[]).hasConflict)!;
    if(!section)throw Error('No open paired math fixture');
    return {primary:section.crn,paired:getPairedSection(section,course)!.crn};
  });
  await sectionCard(page,pair.primary).getByRole('button',{name:/Select Section/}).click();
  await expect(page.getByText('4 / 18 Max',{exact:true})).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('upm_schedule_999999999_2026-Fall')!).crnList)).toEqual([pair.primary,pair.paired]);
  await expect(sectionCard(page,'2357').getByRole('button')).toBeDisabled();
  await sectionCard(page,pair.primary).getByRole('button',{name:/Drop Section/}).click();
  await expect(page.getByText('0 / 18 Max',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('0 / 18 Max',{exact:true})).toBeVisible();
  await catalog(page,'AI','AI 312');
  await expect(sectionCard(page,'2422').getByRole('button')).toBeDisabled();
});

test('18-credit boundary accepts a valid last course and rejects an otherwise compatible extra course', async ({ page }) => {
  const fixture = await page.evaluate(async () => {
    // Read the production catalog; prepare a feasible schedule rather than bypassing time checks.
    const {getAllCourses} = await import('/src/data/coursesData.ts');
    const {checkCoupledSectionConflict,getPairedSection} = await import('/src/utils/conflictDetector.ts');
    const {getCourseEligibility,sectionAvailability} = await import('/src/utils/eligibility.ts');
    const {studyPlans} = await import('/src/data/studyPlansData.ts');
    const transcript=JSON.parse(localStorage.getItem('upm_transcripts')!)['999999999'];
    const courses=getAllCourses().filter(course => course.credits>0 && getCourseEligibility(course,transcript,studyPlans.find(plan=>plan.id==='ai-v2')).state==='eligible' && course.sections.some(section => sectionAvailability(section).state==='eligible'));
    function search(index:number, entries:any[], total:number):any {
      if (total===18) {
        const overflow=courses.flatMap(course => course.sections.map(section => ({course,section}))).find(({course,section}) =>
          sectionAvailability(section).state==='eligible' && !entries.some(item=>item.course.courseCode===course.courseCode) && !checkCoupledSectionConflict(section,course,entries.flatMap(item=>item.enrolled)).hasConflict);
        return overflow ? {entries,overflow} : null;
      }
      for (let i=index;i<courses.length;i++) {
        const course=courses[i];
        if (total+course.credits>18) continue;
        const enrolled=entries.flatMap(item=>item.enrolled);
        for (const section of course.sections.filter(section=>section.type==='Lecture')) {
          if(sectionAvailability(section).state!=='eligible' || checkCoupledSectionConflict(section,course,enrolled).hasConflict) continue;
          const paired=getPairedSection(section,course);
          const group=[section,...(paired?[paired]:[])].map(section=>({...section,courseCode:course.courseCode,courseName:course.courseName,department:course.department,credits:course.credits}));
          const found=search(i+1,[...entries,{course,section,enrolled:group}],total+course.credits);
          if (found) return found;
        }
      }
      return null;
    }
    const found=search(0,[],0);
    if(!found) throw Error('No feasible boundary fixture found');
    const last=found.entries.pop();
    localStorage.setItem('upm_schedule_999999999_2026-Fall',JSON.stringify({userId:'999999999',semester:'2026-Fall',crnList:found.entries.flatMap((item:any)=>item.enrolled.map((section:any)=>section.crn)),updatedAt:new Date().toISOString()}));
    return { last:{code:last.course.courseCode,crn:last.section.crn,department:last.course.department},overflow:{code:found.overflow.course.courseCode,crn:found.overflow.section.crn,department:found.overflow.course.department} };
  });
  await page.reload();
  await catalog(page,fixture.last.department,fixture.last.code);
  await sectionCard(page,fixture.last.crn).getByRole('button',{name:/Select Section/}).click();
  await expect(page.getByText('18 / 18 Max',{exact:true})).toBeVisible();
  const saved=await page.evaluate(() => localStorage.getItem('upm_schedule_999999999_2026-Fall'));
  await catalog(page,fixture.overflow.department,fixture.overflow.code);
  await sectionCard(page,fixture.overflow.crn).getByRole('button',{name:/Select Section/}).click();
  await expect(page.getByText(/Cannot enroll: Exceeds maximum allowance/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('upm_schedule_999999999_2026-Fall'))).toBe(saved);
});

test('real demo sign-in restores valid defaults, clear stays cleared, and account switching isolates schedules', async ({ page }) => {
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByText('Explore demo profiles',{exact:true}).click();
  await page.getByRole('button',{name:'Abdulrahman Al-Ghamdi',exact:true}).click();
  await expect(page.getByText('7 / — Max',{exact:true})).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Clear',exact:true}).click();
  await page.reload();
  await expect(page.getByText('0 / — Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Switch',exact:true}).click();
  await page.getByRole('button',{name:/Sara Al-Otaibi/}).click();
  await expect(page.locator('#plan-major')).toHaveValue('SE');
  await expect(page.getByText('7 / — Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Switch',exact:true}).click();
  await page.getByRole('button',{name:/Abdulrahman Al-Ghamdi/}).click();
  await expect(page.getByText('0 / — Max',{exact:true})).toBeVisible();
});

test('confirmation identifies the correct student, states local saving accurately, and exports the actual schedule', async ({ page }) => {
  await catalog(page,'AI','AI 305');
  await sectionCard(page,'1823').getByRole('button',{name:'Select Section',exact:true}).click();
  await sectionCard(page,'2226').getByRole('button',{name:'Select Section',exact:true}).click();
  await page.getByRole('button',{name:'Save schedule',exact:true}).click();
  await page.getByRole('button',{name:'Confirm Schedule',exact:true}).click();
  await expect(page.getByText('Schedule Confirmed Locally',{exact:true})).toBeVisible();
  await expect(page.getByText(/LOCAL-2026F-999999999-/)).toBeVisible();
  await expect(page.getByText(/does not submit registrations to the university SIS/)).toBeVisible();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export to Calendar (.ics)',exact:true}).click();
  const download=await downloadPromise;
  const path=await download.path();
  const content=await readFile(path!,'utf8');
  expect(content).toContain('SUMMARY:AI 305 - L01-LEC');
  expect(content).toContain('Credits: 4 Cr');
  expect(content.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  await page.getByRole('button',{name:'Done / Return to Schedule',exact:true}).click();
  await page.getByRole('button',{name:'Save schedule',exact:true}).click();
  await expect(page.getByRole('button',{name:'Confirm Schedule',exact:true})).toBeVisible();
});

test('blocked browser storage cannot produce a false saved or confirmed status', async ({ page }) => {
  await page.evaluate(() => { Storage.prototype.setItem=()=>{ throw new DOMException('Storage blocked','QuotaExceededError'); }; });
  await catalog(page,'AI','AI 305');
  await sectionCard(page,'1823').getByRole('button',{name:'Select Section',exact:true}).click();
  await sectionCard(page,'2226').getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('Unable to save this schedule in your browser. Changes will not survive a reload.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Save schedule',exact:true}).click();
  await page.getByRole('button',{name:'Confirm Schedule',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('Unable to save your schedule');
  await expect(page.getByText('Schedule Confirmed Locally',{exact:true})).toHaveCount(0);
});
