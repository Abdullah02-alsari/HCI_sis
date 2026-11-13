import { test, expect } from '@playwright/test';

test('low GPA accepts exactly 11 credits, rejects more without changing saved data, and rechecks loaded schedules', async ({ page }) => {
  await page.goto('/'); await page.evaluate(() => localStorage.clear());
  await page.evaluate(() => {
    localStorage.setItem('upm_auth_user', JSON.stringify({ id:'999666555', name:'Synthetic GPA Test', email:'', department:'AI', program:'Artificial Intelligence', standing:'Local planning profile', profileMode:'local' }));
    localStorage.setItem('upm_transcripts', JSON.stringify({'999666555': {confirmed:true,parserVersion:2,sourceName:'synthetic.csv',cumulativeGpa:1.75,gpaSource:'student',entries:['MATH 002','MATH 204','CS 112','CS 201','CS 211','SE 262','ENGL 005','ENGL 101','AI 381','AI 306'].map(courseCode=>({courseCode,title:'Synthetic prerequisite',credits:3,grade:'A',outcome:'passed'}))}}));
  });
  await page.reload();
  const fixture = await page.evaluate(async () => {
    const {getAllCourses} = await import('/src/data/coursesData.ts');
    const {studyPlans} = await import('/src/data/studyPlansData.ts');
    const {getPairedSection} = await import('/src/utils/conflictDetector.ts');
    const {validateSchedule} = await import('/src/services/registrationService.ts');
    const courses=getAllCourses();
    const context={courses,transcript:JSON.parse(localStorage.getItem('upm_transcripts')!)['999666555'],plan:studyPlans.find(plan=>plan.id==='ai-v2'),route:'standard' as const};
    const groups=courses.filter(course=>course.credits>0&&course.credits<=11).flatMap(course=>course.sections.filter(section=>section.type==='Lecture').map(section=>({course,section,crns:[section.crn,...(getPairedSection(section,course)?[getPairedSection(section,course)!.crn]:[])]})))
      .filter(group=>validateSchedule(group.crns,context).issues.length===0);
    function search(index:number, crns:string[], selected:Set<string>):any {
      const valid=validateSchedule(crns,context);
      if(valid.issues.length)return null;
      if(valid.credits===11) {
        const overflow=groups.find(group=>!selected.has(group.course.courseCode)&&validateSchedule([...crns,...group.crns],{...context,transcript:{...context.transcript,cumulativeGpa:3}}).issues.length===0);
        return overflow ? {crns,overflow} : null;
      }
      for(let i=index;i<groups.length;i++) {
        const group=groups[i]; if(selected.has(group.course.courseCode))continue;
        const result=search(i+1,[...crns,...group.crns],new Set([...selected,group.course.courseCode]));
        if(result)return result;
      }
      return null;
    }
    const found=search(0,[],new Set());if(!found)throw Error('No valid 11-credit fixture found in verified offerings');
    const last=found.crns.pop();
    const finalCourse=courses.find(course=>course.sections.some(section=>section.crn===last))!;
    const pair= getPairedSection(finalCourse.sections.find(section=>section.crn===last)!,finalCourse);
    if(pair)found.crns=found.crns.filter((crn:string)=>crn!==pair.crn);
    localStorage.setItem('upm_schedule_999666555_2026-Fall',JSON.stringify({userId:'999666555',semester:'2026-Fall',crnList:found.crns,updatedAt:new Date().toISOString()}));
    return {last:{crn:last,code:finalCourse.courseCode,department:finalCourse.department},overflow:{crn:found.overflow.section.crn,code:found.overflow.course.courseCode,department:found.overflow.course.department,crns:found.overflow.crns}};
  });
  await page.reload();
  async function choose(course:{crn:string;code:string;department:string}) {
    await page.getByRole('button',{name:'Course catalog',exact:true}).click();
    await page.locator('#department-select').selectOption(course.department);
    await page.getByPlaceholder(/^Search in/).fill(course.code);
    await page.getByRole('button',{name:'Expand All',exact:true}).click();
    await page.locator('div.rounded-md.border.text-xs').filter({hasText:`CRN: ${course.crn}`}).getByRole('button',{name:'Select Section',exact:true}).click();
  }
  await choose(fixture.last);
  await expect(page.getByText('11 / 11 Max',{exact:true})).toBeVisible();
  const saved=await page.evaluate(()=>localStorage.getItem('upm_schedule_999666555_2026-Fall'));
  await page.getByRole('button',{name:'Save schedule',exact:true}).click();
  await expect(page.getByText('/ 11 Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Confirm Schedule',exact:true}).click();
  await expect(page.getByText('Schedule Confirmed Locally',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Done / Return to Schedule',exact:true}).click();
  await choose(fixture.overflow);
  await expect(page.getByText('11 / 11 Max',{exact:true})).toBeVisible();
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('upm_schedule_999666555_2026-Fall')!).crnList);
  expect(after).toEqual(JSON.parse(saved!).crnList);
  await expect(page.getByText(/راجع القبول والتسجيل/).last()).toBeVisible();
  await page.evaluate(extra=>{
    const key='upm_schedule_999666555_2026-Fall';const record=JSON.parse(localStorage.getItem(key)!);
    record.crnList.push(...extra);localStorage.setItem(key,JSON.stringify(record));
  },fixture.overflow.crns);
  await page.reload();
  await expect(page.getByRole('button',{name:'Save schedule',exact:true})).toBeDisabled();
});

test('sign-in validates transcript identity and missing GPA instead of inventing either', async ({page})=>{
  await page.goto('/'); await page.evaluate(()=>localStorage.clear()); await page.reload();
  await page.getByLabel('Student ID',{exact:true}).fill('999666554');
  await page.getByLabel('Your major').selectOption('CE');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'mismatch.csv',mimeType:'text/csv',buffer:Buffer.from('Student ID,999666553\nCumulative GPA,1.75\nMATH101,Calculus,4,A')});
  await expect(page.getByText(/Applied mismatch.csv/)).toBeVisible();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.getByRole('alert')).toContainText('does not match');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'no-gpa.csv',mimeType:'text/csv',buffer:Buffer.from('MATH101,Calculus,4,A')});
  await expect(page.getByText(/Applied no-gpa.csv/)).toBeVisible();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.getByRole('alert')).toContainText('cumulative GPA');
  await page.getByLabel('Cumulative GPA',{exact:true}).fill('1.75');
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.locator('#plan-major')).toHaveValue('CE');
  await expect(page.getByText('0 / 11 Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Switch',exact:true}).click();
  await page.getByLabel('Switch to student ID').fill('999000111');
  await page.getByRole('button',{name:'Open profile',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('No saved profile');
});
