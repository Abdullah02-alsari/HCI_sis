import { test, expect, type Page } from '@playwright/test';

async function openStudent(page: Page, major: string, passed = ['CS 112','FC 281']) {
  await page.goto('/'); await page.evaluate(()=>localStorage.clear());
  await page.evaluate(({major,passed})=>{
    const id='999444333';
    localStorage.setItem('upm_auth_user',JSON.stringify({id,name:'Synthetic term test',email:'',department:major,program:major,standing:'Local planning profile',profileMode:'local'}));
    localStorage.setItem('upm_transcripts',JSON.stringify({[id]:{confirmed:true,parserVersion:2,sourceName:'synthetic.csv',cumulativeGpa:3,gpaSource:'student',entries:passed.map(courseCode=>({courseCode,title:'Synthetic passed course',grade:'A',credits:3,outcome:'passed'}))}}));
  },{major,passed});
  await page.reload();
  await expect(page.locator('#plan-major')).toHaveValue(major);
}

for (const [major,code,crn] of [['SE','SE 262','2193'],['FC','FC 382','2391']]) {
  test(`${major} spring course is blocked in fall even with an open SIS section and passed prerequisites`,async({page})=>{
    await openStudent(page,major);
    await page.getByLabel('Search study plan').fill(code);
    await expect(page.locator('[data-course-state="blocked"]')).toHaveCount(1);
    await expect(page.locator('[data-course-state="blocked"]')).toContainText('الفصل الثاني');
    await page.getByRole('button',{name:`View ${code} sections`,exact:true}).click();
    await expect(page.getByRole('button',{name:'Select Section',exact:true})).toHaveCount(0);
    await page.getByRole('button',{name:'Major study plans',exact:true}).click();
    await page.locator('#plan-major').selectOption('EE');
    await page.getByRole('button',{name:'Course catalog',exact:true}).click();
    await page.locator('#department-select').selectOption(major);
    await page.getByPlaceholder(/^Search in/).fill(code);
    await page.getByRole('button',{name:'Expand All',exact:true}).click();
    await expect(page.getByRole('button',{name:'Select Section',exact:true})).toHaveCount(0);
    const decision=await page.evaluate(async({code,crn,major})=>{
      const {getAllCourses}=await import('/src/data/coursesData.ts');
      const {studyPlans,getDefaultPlanId}=await import('/src/data/studyPlansData.ts');
      const {selectCanonicalSection,validateSchedule}=await import('/src/services/registrationService.ts');
      const context={courses:getAllCourses(),transcript:JSON.parse(localStorage.getItem('upm_transcripts')!)['999444333'],plan:studyPlans.find(item=>item.id===getDefaultPlanId(major)),route:'standard' as const,majorCode:major};
      return {selection:selectCanonicalSection([],code,crn,context).issues,saving:validateSchedule([crn],context).issues};
    },{code,crn,major});
    expect(decision.selection.some(reason=>reason.includes('الفصل الثاني'))).toBe(true);
    expect(decision.saving.some(reason=>reason.includes('الفصل الثاني'))).toBe(true);
    await page.evaluate(crn=>localStorage.setItem('upm_schedule_999444333_2026-Fall',JSON.stringify({userId:'999444333',semester:'2026-Fall',crnList:[crn],updatedAt:new Date().toISOString()})),crn);
    await page.reload();
    await expect(page.getByRole('button',{name:'Save schedule',exact:true})).toBeDisabled();
    await page.getByText(/^Schedule needs attention/).click();
    await expect(page.locator('details').filter({hasText:'Schedule needs attention'})).toContainText('الفصل الثاني');
  });
}

test('shared SE course remains available to an AI student even while browsing the SE plan',async({page})=>{
  await openStudent(page,'AI');
  await page.locator('#plan-major').selectOption('SE');
  await page.getByLabel('Search study plan').fill('SE 262');
  await expect(page.locator('[data-course-state="eligible"]')).toHaveCount(1);
  await page.getByRole('button',{name:'View SE 262 sections',exact:true}).click();
  await page.locator('div.rounded-md.border.text-xs').filter({hasText:'CRN: 2193'}).getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('3 / 18 Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Save schedule',exact:true}).click();
  await page.getByRole('button',{name:'Confirm Schedule',exact:true}).click();
  await expect(page.getByText('Schedule Confirmed Locally',{exact:true})).toBeVisible();
});

test('an off-term course already passed stays green',async({page})=>{
  await openStudent(page,'SE',['CS 112','SE 262']);
  await page.getByLabel('Search study plan').fill('SE 262');
  await expect(page.locator('[data-course-state="completed"]')).toHaveCount(1);
  await expect(page.getByText('Passed · course completed',{exact:true})).toBeVisible();
});

test('browsing another major preserves the actual AI plan version and co-op route',async({page})=>{
  await openStudent(page,'AI');
  await page.locator('#plan-version').selectOption('ai-normal');
  await page.locator('#plan-route').selectOption('coop');
  await page.locator('#plan-major').selectOption('SE');
  await page.getByRole('button',{name:'Course catalog',exact:true}).click();
  await page.locator('#department-select').selectOption('AI');
  await page.getByPlaceholder(/^Search in/).fill('AI 407');
  await expect(page.getByText('Not offered in the loaded semester data',{exact:true})).toBeVisible();
  await expect(page.getByText(/مادة تخصص تُطرح حسب الخطة/)).toHaveCount(0);
  await page.getByRole('button',{name:'Major study plans',exact:true}).click();
  await page.locator('#plan-major').selectOption('AI');
  await expect(page.locator('#plan-version')).toHaveValue('ai-normal');
  await expect(page.locator('#plan-route')).toHaveValue('coop');
  await page.reload();
  await expect(page.locator('#plan-version')).toHaveValue('ai-normal');
  await expect(page.locator('#plan-route')).toHaveValue('coop');
  await page.getByRole('button',{name:'Sign Out',exact:true}).click();
  await page.getByLabel('Student ID',{exact:true}).fill('999444333');
  await page.getByLabel('Your major').selectOption('AI');
  await page.getByRole('button',{name:'Build my schedule',exact:true}).click();
  await expect(page.locator('#plan-version')).toHaveValue('ai-normal');
  await expect(page.locator('#plan-route')).toHaveValue('coop');
});
