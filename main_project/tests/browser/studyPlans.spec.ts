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
  await page.reload();
  // Test student has passed the prerequisites for both registration scenarios.
  await page.evaluate(() => {
    const key = 'upm_transcript_999999999';
    const record = JSON.parse(localStorage.getItem(key)!);
    record.terms = [{ ...record.terms[0], courses: ['MATH 002','MATH 204'].map(courseCode =>
      ({ ...record.terms[0].courses[0], courseCode, status:'Passed' })) }];
    localStorage.setItem(key,JSON.stringify(record));
  });
  await page.reload();
  await english(page);
  await page.locator('.portal-side-link').filter({hasText:'Study plan'}).click();
  await expect(page.locator('#full-plan-major')).toBeVisible();
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));

async function english(page: Page) {
  const toggle = page.getByRole('button', {name:'Change language'});
  if ((await toggle.innerText()).includes('English')) await toggle.click();
}
async function credits(page: Page, value: number) {
  await expect(page.locator('.portal-summary strong').first()).toHaveText(String(value));
  await expect(page.locator('.portal-summary')).toContainText('of 18 credits');
}
async function catalog(page: Page, department: string, code: string) {
  await english(page);
  await page.locator('.portal-side-link').filter({hasText:/^Registration$/}).click();
  const pill = page.getByRole('button',{name:department,exact:true});
  if (await pill.count()) await pill.click();
  else await page.locator('select').filter({has:page.locator('option[value="'+department+'"]')}).selectOption(department);
  for (const name of ['Hide completed','Eligible only']) {
    const filter=page.getByRole('button',{name:new RegExp(name)});
    if (await filter.getAttribute('aria-pressed')==='true') await filter.click();
  }
  await page.getByPlaceholder(/^Search .* courses/).fill(code);
  await page.getByTitle('Expand all courses').click();
}
function sectionCard(page: Page, crn: string) {
  return page.locator('div.border-2').filter({has:page.getByText('CRN: '+crn,{exact:true})}).last();
}
test('all nine majors and both AI versions expose every source requirement and correct totals', async ({ page }) => {
  const plans = [ ['AE','ae-2'],['AI','ai-v2'],['BSA','bsa-5'],['CE','ce-3'],['EE','ee-6'],
    ['FC','fc-7'],['IHM','ihm'],['INTD','intd-4'],['SE','se-1'],['AI','ai-normal'] ];
  for (const [major,id] of plans) {
    const plan = JSON.parse(await readFile(new URL(`../../src/data/studyPlans/${id}.json`,import.meta.url),'utf8'));
    await page.locator('#full-plan-major').selectOption(major);
    if (major === 'AI') await page.locator('#full-plan-version').selectOption(id);
    const rows = plan.periods.flatMap((period: { requirements: unknown[] }) => period.requirements);
    const expand = page.locator('.sp-semester-trigger[aria-expanded=false]');
    if (await expand.count()) await page.getByRole('button',{name:'Expand terms'}).click();
    await expect(page.locator('.sp-course-row')).toHaveCount(rows.length);
    const total = rows.filter((row: {counted?:boolean}) => row.counted !== false).reduce((sum:number,row:{credits:number}) => sum+row.credits,0);
    await expect(page.locator('.sp-progress-copy small').filter({hasText: `/ ${total} cr`})).toBeVisible();
  }
  await page.locator('#full-plan-major').selectOption('INTD');
  await page.locator('#sp-level-filter').selectOption('3');
  await expect(page.getByText('Year 2, semester 1',{exact:true})).toBeVisible();
  await expect(page.locator('.sp-course-row')).not.toHaveCount(0);
  await expect(page.locator('.sp-course-available')).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('co-op selection survives catalog navigation and unresolved identities never link to unrelated offerings', async ({ page }) => {
  await page.locator('#full-plan-route').selectOption('coop');
  await page.getByPlaceholder('Search course code or name').fill('AI 493');
  await expect(page.getByText('AI 493',{exact:true})).toBeVisible();
  await page.locator('.portal-side-link').filter({hasText:'Registration'}).click();
  await page.locator('.portal-side-link').filter({hasText:'Study plan'}).click();
  await expect(page.locator('#full-plan-route')).toHaveValue('coop');
  for (const [major,code] of [['CE','CE 201'],['CE','CE 203'],['EE','EE 203'],['BSA','MATH 111']]) {
    await page.locator('#full-plan-major').selectOption(major);
    await page.getByPlaceholder('Search course code or name').fill(code);
    await page.locator('.sp-course-row').first().click();
    await expect(page.locator('.sp-section-action')).toHaveCount(0);
    await expect(page.getByText(/different course title/)).toBeVisible();
    await page.locator('.sp-dialog-close').click();
  }
  await page.locator('#full-plan-major').selectOption('AI');
  await page.locator('#full-plan-version').selectOption('ai-normal');
  await page.getByPlaceholder('Search course code or name').fill('Deep Learning');
  await page.locator('.sp-course-row').first().click();
  await expect(page.locator('.sp-section-action')).toHaveCount(0);
});

test('plan navigation, quick-jump reset, paired registration/drop, duplicate rejection, and closed-section rejection', async ({ page }) => {
  await page.getByPlaceholder('Search course code or name').fill('AI 305');
  await page.locator('.sp-course-row').first().click();
  await expect(page.getByRole('dialog')).toContainText('AI 305');
  await page.locator('.sp-dialog-close').click();
  await catalog(page,'AI','AI 305');
  await page.getByRole('button',{name:'MATH',exact:true}).click();
  await expect(page.getByPlaceholder(/^Search MATH courses/)).toHaveValue('');
  await expect(page.getByRole('button',{name:/^MATH 101 .*Calculus I$/})).toBeVisible();
  await expect(page.getByRole('button',{name:/AI 305 .*credits/})).toHaveCount(0);
  await catalog(page,'MATH','MATH 101');
  const courseCard=page.getByRole('button',{name:/^MATH 101 .*Calculus I$/});
  await courseCard.click();
  await expect(sectionCard(page,'2163')).toHaveCount(0);
  await courseCard.click();
  await sectionCard(page,'2163').getByRole('button').first().click();
  await credits(page,4);
  await expect(page.locator('.sis-enrolled-block[title*="CRN: 2163"]')).not.toHaveCount(0);
  await expect(page.locator('.sis-enrolled-block[title*="CRN: 2170"]')).not.toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('upm_schedule_999999999_2026-Fall')!).crnList)).toEqual(['2163','2170']);
  await expect(sectionCard(page,'2357').getByRole('button')).toBeDisabled();
  await page.locator('.portal-side-link').filter({hasText:'Study plan'}).click();
  await page.getByPlaceholder('Search course code or name').fill('MATH 101');
  await page.locator('.sp-course-row').first().click();
  const detail=page.getByRole('dialog');
  await expect(detail.locator('.sp-section-action.is-remove')).toHaveCount(2);
  await expect(detail.locator('.sp-section-action:disabled')).toHaveCount(await detail.locator('.sp-section-row').count()-2);
  await detail.locator('.sp-section-row').filter({hasText:'CRN 2170'}).locator('button').click();
  await expect(detail.locator('.sp-section-action.is-remove')).toHaveCount(0);
  await expect(page.getByText(/Dropped MATH 101 .*paired/)).toBeVisible();
  await detail.locator('.sp-dialog-close').click();
  await page.locator('.portal-side-link').filter({hasText:/^Registration$/}).click();
  await expect(page.locator('.sis-enrolled-block')).toHaveCount(0);
  await credits(page,0);
  await page.reload();
  await english(page);
  await credits(page,0);
  // The current snapshot has no closed seats. Exercise a closed section in this isolated browser.
  await page.evaluate(async () => {
    const {getCourseByCode} = await import('/src/data/coursesData.ts');
    getCourseByCode('AI 312').sections.find(section => section.crn==='2422').status='closed';
  });
  await catalog(page,'AI','AI 312');
  await expect(sectionCard(page,'2422')).toContainText('Closed');
  await expect(sectionCard(page,'2422').getByRole('button').first()).toBeDisabled();
  // Inspect the renderer with all catalog meetings, independent of registration capacity.
  const meetings = await page.evaluate(async () => {
    const {getAllCourses} = await import('/src/data/coursesData.ts');
    const sections = getAllCourses().flatMap(course => course.sections);
    localStorage.setItem('upm_schedule_999999999_2026-Fall',JSON.stringify({crnList:sections.map(s=>s.crn)}));
    return sections.filter(s=>s.startTime!=='TBA' && s.endTime!=='TBA').flatMap(s=>s.days.map(day=>({day,crn:s.crn,start:s.startTime,end:s.endTime})));
  });
  await page.reload();
  await expect(page.locator('.sis-enrolled-block')).toHaveCount(meetings.length);
  const blocks = await page.locator('.sis-enrolled-block').evaluateAll(nodes => nodes.map(node => {
    const column=node.parentElement!;
    const grid=column.parentElement!;
    const ticks=grid.firstElementChild!.querySelectorAll<HTMLElement>('div.-translate-y-1\\/2');
    const origin=parseFloat(ticks[0].style.top);
    const scale=(parseFloat(ticks[1].style.top)-origin)/60;
    const style=(node as HTMLElement).style;
    const start=480+(parseFloat(style.top)-origin)/scale;
    return {day:['Sunday','Monday','Tuesday','Wednesday','Thursday'][Array.from(grid.children).indexOf(column)-1],
      crn:node.getAttribute('title')!.match(/CRN: (\d+)/)![1],start:Math.round(start),end:Math.round(start+parseFloat(style.height)/scale)};
  }));
  const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
  const key=(m:{crn:string;day:string;start:number;end:number})=>[m.crn,m.day,m.start,m.end].join('/');
  expect(blocks.map(key).sort()).toEqual(meetings.map(m=>key({...m,start:minutes(m.start),end:minutes(m.end)})).sort());
  await english(page);
  await page.getByRole('button',{name:/Confirm registration/i}).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await expect(page.getByText('Zero Time Conflicts Detected')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Confirm Schedule',exact:true})).toBeDisabled();
});

test('18-credit boundary accepts a valid last course and rejects an otherwise compatible extra course', async ({ page }) => {
  const fixture = await page.evaluate(async () => {
    // Read the production catalog; prepare a feasible schedule rather than bypassing time checks.
    const {getAllCourses} = await import('/src/data/coursesData.ts');
    const {checkCoupledSectionConflict,getPairedSection} = await import('/src/utils/conflictDetector.ts');
    const {checkCoursePrerequisites,isCourseCompleted}=await import('/src/utils/prerequisites.ts');
    const transcript=JSON.parse(localStorage.getItem('upm_transcript_999999999')!);
    const courses=getAllCourses().filter(course => checkCoursePrerequisites(course.courseCode,transcript).isMet && !isCourseCompleted(course.courseCode,transcript) && course.credits>0 && course.sections.some(section => section.status==='open'));
    function search(index:number, entries:any[], total:number):any {
      if (total===18) {
        const overflow=courses.flatMap(course => course.sections.map(section => ({course,section}))).find(({course,section}) =>
          !entries.some(item=>item.course.courseCode===course.courseCode) && !checkCoupledSectionConflict(section,course,entries.flatMap(item=>item.enrolled)).hasConflict);
        return overflow ? {entries,overflow} : null;
      }
      for (let i=index;i<courses.length;i++) {
        const course=courses[i];
        if (total+course.credits>18) continue;
        const enrolled=entries.flatMap(item=>item.enrolled);
        for (const section of course.sections.filter(section=>section.type==='Lecture')) {
          if(checkCoupledSectionConflict(section,course,enrolled).hasConflict) continue;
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
  await sectionCard(page,fixture.last.crn).getByRole('button').first().click();
  await credits(page,18);
  const saved=await page.evaluate(() => localStorage.getItem('upm_schedule_999999999_2026-Fall'));
  await catalog(page,fixture.overflow.department,fixture.overflow.code);
  await expect(sectionCard(page,fixture.overflow.crn).getByRole('button').first()).toBeDisabled();
  await expect(sectionCard(page,fixture.overflow.crn).getByText(/Cannot enroll: Exceeds maximum allowance/).first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('upm_schedule_999999999_2026-Fall'))).toBe(saved);
});

test('real demo sign-in restores valid defaults, clear stays cleared, and account switching isolates schedules', async ({ page }) => {
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.route('**/api/sis-login', route => route.fulfill({status:503,body:'offline'}));
  await page.locator('#upm-user').fill('441019283');
  await page.locator('#upm-password').fill('Demo@2026');
  await page.locator('.upm-login-submit').click();
  await english(page);
  await credits(page,0);
  // Populate a saved schedule, then verify Clear persists across reload and account changes.
  await page.evaluate(() => localStorage.setItem('upm_schedule_441019283_2026-Fall',JSON.stringify({crnList:['2163','2170']})));
  await page.reload();
  await english(page);
  await credits(page,4);
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Clear all',exact:true}).click();
  await page.reload();
  await english(page);
  await credits(page,0);
  await page.evaluate(() => localStorage.setItem('upm_schedule_442005511_2026-Fall',JSON.stringify({crnList:['2163','2170']})));
  for (const [id,dept,hours] of [['442005511','SE',4],['441019283','AI',0]] as const) {
    await page.getByRole('button',{name:'Switch account'}).click();
    await page.getByPlaceholder(/e.g. 441019283/).fill(id);
    await page.getByPlaceholder('Enter password').fill('Demo@2026');
    await page.locator('button[type=submit]').click();
    await page.locator('.portal-side-link').filter({hasText:'Study plan'}).click();
    await expect(page.locator('#full-plan-major')).toHaveValue(dept);
    await credits(page,hours);
  }
});

test('confirmation identifies the correct student, states local saving accurately, and exports the actual schedule', async ({ page }) => {
  await page.locator('.portal-side-link').filter({hasText:'Voice Assistant Ziyad'}).click();
  await page.getByTitle('Mute voice').click();
  const command = page.getByPlaceholder('Ask Ziyad anything…');
  async function say(text: string) {
    await command.fill(text);
    await command.press('Enter');
  }
  await say('Add AI 305');
  await expect(page.getByText(/Do you confirm registering this course/).first()).toBeVisible();
  await credits(page,0);
  await say('Confirm');
  await credits(page,4);
  await say('Add AI 305 directly');
  await expect(page.getByText(/already registered in AI 305/i).first()).toBeVisible();
  await credits(page,4);
  await page.locator('.zy').getByRole('button',{name:'Close',exact:true}).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Clear all',exact:true}).click();
  await page.locator('.portal-side-link').filter({hasText:'Voice Assistant Ziyad'}).click();
  await say('Add AI 305 directly');
  await credits(page,4);
  await page.locator('.zy').getByRole('button',{name:'Close',exact:true}).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Clear all',exact:true}).click();
  await catalog(page,'AI','AI 305');
  await sectionCard(page,'1823').getByRole('button').first().click();
  await page.getByRole('button',{name:/Confirm registration/i}).click();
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
  // AI 305 numbers its lecture and lab one-to-one, so the lab LB01 is registered with the lecture.
  expect(content).toContain('SUMMARY:AI 305 - LB01-LAB');
  expect(content).toContain('Credits: 4 Cr');
  expect(content.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  await page.getByRole('button',{name:'Done / Return to Schedule',exact:true}).click();
  await page.getByRole('button',{name:/Confirm registration/i}).click();
  await expect(page.getByRole('button',{name:'Confirm Schedule',exact:true})).toBeVisible();
});

test('blocked browser storage cannot produce a false saved or confirmed status', async ({ page }) => {
  await page.evaluate(() => { Storage.prototype.setItem=()=>{ throw new DOMException('Storage blocked','QuotaExceededError'); }; });
  await catalog(page,'AI','AI 305');
  await sectionCard(page,'1823').getByRole('button').first().click();
  await expect(page.getByText('Unable to save this schedule in your browser. Changes will not survive a reload.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Confirm registration/i}).click();
  await page.getByRole('button',{name:'Confirm Schedule',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('Unable to save your schedule');
  await expect(page.getByText('Schedule Confirmed Locally',{exact:true})).toHaveCount(0);
});
