import { test, expect } from '@playwright/test';
const csv = 'Cumulative GPA,3.00\nCourse Code,Title,Credits,Grade\nMATH 204,Linear Algebra,3,A\nCS112,Programming,4,B+\nAI305,Machine Learning,4,F\nENGL101,Composition,3,W\nAI361,Image Processing,4,IP';

function textPdf(customStream?: string) {
  const stream=customStream ?? 'BT /F1 12 Tf 50 750 Td (Cumulative GPA: 3.00) Tj 0 -20 Td (MATH 204 Linear Algebra 3 A) Tj 0 -20 Td (AI 305 Machine Learning 4 F) Tj ET';
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf='%PDF-1.4\n';const offsets=[0];
  objects.forEach((object,index)=>{offsets.push(pdf.length);pdf+=`${index+1} 0 obj\n${object}\nendobj\n`;});
  const xref=pdf.length;pdf+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset=>`${String(offset).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

async function signInPage(page: import('@playwright/test').Page, id = '999888777') {
  await page.goto('/'); await page.evaluate(() => localStorage.clear()); await page.reload();
  await expect(page.getByLabel('Upload transcript', {exact:true})).toHaveCount(1);
  await page.getByLabel('Student ID', {exact:true}).fill(id);
  await page.getByLabel('Your major').selectOption('AI');
}
async function openPlanner(page: import('@playwright/test').Page) {
  await page.getByRole('button', {name:'Build my schedule'}).click();
  await expect(page.getByRole('heading', {name:'Major study plans',exact:true})).toBeVisible();
  await expect(page.getByLabel('Upload transcript',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Your transcript',exact:true})).toHaveCount(0);
}

test('a grade-first CSV reads EE results and credits without switching to another major',async({page})=>{
  await signInPage(page);
  const text='Major,Electrical Engineering\nCumulative GPA,3.00\nGrade,Credits,Course Code,Title\nA,3,MATH 204,Linear Algebra\nF,4,PHYS 102,Physics II\nW,3,ENGL 101,Composition';
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'grade-first.csv',mimeType:'text/csv',buffer:Buffer.from(text)});
  await expect(page.getByLabel('Your major')).toHaveValue('EE');
  await expect(page.getByText('Applied grade-first.csv · 3 course attempts',{exact:true})).toBeVisible();
  await expect(page.getByText('3 completed credits',{exact:true})).toBeVisible();
  await page.getByText('View or correct extracted results',{exact:true}).click();
  await expect(page.getByLabel('Result for MATH 204 attempt 1')).toHaveValue('passed');
  await expect(page.getByLabel('Result for PHYS 102 attempt 2')).toHaveValue('failed');
  await expect(page.getByLabel('Credits for MATH 204 attempt 1')).toHaveValue('3');
  await openPlanner(page);
  await expect(page.locator('#plan-major')).toHaveValue('EE');
  await page.getByLabel('Search study plan').fill('EE 201');
  await expect(page.locator('[data-course-state="blocked"]')).toHaveCount(1);
});

test('the only PDF upload is on sign-in and results apply without confirmation', async ({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await signInPage(page);
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.getByRole('alert')).toContainText('Upload your transcript');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'transcript.pdf',mimeType:'application/pdf',buffer:textPdf()});
  await expect(page.getByText('Applied transcript.pdf · 2 course attempts',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Confirm transcript results'})).toHaveCount(0);
  await page.getByText('View or correct extracted results',{exact:true}).click();
  await expect(page.getByLabel('Result for MATH 204 attempt 1')).toHaveValue('passed');
  await expect(page.getByLabel('Result for AI 305 attempt 2')).toHaveValue('failed');
  await openPlanner(page);
  await page.getByLabel('Search study plan').fill('AI 305');
  await expect(page.locator('[data-course-state="eligible"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('sign-in transcript colors the advisor plan and preserves the selected schedule', async ({page})=>{
  await signInPage(page);
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'transcript.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await expect(page.getByText('Applied transcript.csv · 5 course attempts',{exact:true})).toBeVisible();
  await openPlanner(page);
  await page.getByLabel('Search study plan').fill('MATH 204');
  await expect(page.locator('[data-course-state="completed"]')).toHaveCount(1);
  await page.getByLabel('Search study plan').fill('AI 305');
  await expect(page.locator('[data-course-state="eligible"]')).toHaveCount(1);
  await expect(page.getByLabel('Pre-req for AI 305',{exact:true})).toHaveText('MATH 204');
  await expect(page.getByLabel('Co-req for AI 305',{exact:true})).toHaveText('None');
  await page.getByRole('button',{name:'View AI 305 sections'}).click();
  await page.locator('div.rounded-md.border.text-xs').filter({hasText:'CRN: 1823'}).getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('4 / 18 Max',{exact:true})).toBeVisible();
  await page.reload(); await expect(page.getByText('4 / 18 Max',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Upload transcript',{exact:true})).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('unknown and failed prerequisites lock courses; invalid replacement uploads cannot reuse old results',async({page})=>{
  await signInPage(page, '999888776');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'failed.csv',mimeType:'text/csv',buffer:Buffer.from('Cumulative GPA,3.00\nMATH204,Linear Algebra,3,F')});
  await page.getByText('View or correct extracted results',{exact:true}).click();
  await page.getByLabel('Result for MATH 204 attempt 1').selectOption('unknown');
  await openPlanner(page);
  await page.getByLabel('Search study plan').fill('AI 305');
  await expect(page.locator('[data-course-state="blocked"]')).toHaveCount(1);
  await page.getByRole('button',{name:'Sign Out',exact:true}).click();
  await page.getByLabel('Student ID',{exact:true}).fill('999888776');
  await page.getByLabel('Your major').selectOption('AI');
  await expect(page.getByText('Applied failed.csv · 1 course attempts',{exact:true})).toBeVisible();
  await page.getByText('View or correct extracted results',{exact:true}).click();
  await page.getByLabel('Result for MATH 204 attempt 1').selectOption('passed');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('No courses here')});
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Result for MATH 204 attempt 1')).toHaveCount(0);
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.getByRole('alert').last()).toContainText('Upload your transcript');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'corrected.csv',mimeType:'text/csv',buffer:Buffer.from('Cumulative GPA,3.00\nMATH204,Linear Algebra,3,A')});
  await expect(page.getByText(/Applied corrected.csv/)).toBeVisible();
  await openPlanner(page);
  await page.getByLabel('Search study plan').fill('AI 305');
  await expect(page.locator('[data-course-state="eligible"]')).toHaveCount(1);
  await page.getByRole('button',{name:'Sign Out',exact:true}).click();
  await page.getByLabel('Student ID',{exact:true}).fill('999888776');
  await page.getByLabel('Your major').selectOption('AI');
  await page.getByRole('button',{name:'Remove transcript'}).click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('upm_transcripts') ?? '{}')['999888776'])).toBeUndefined();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.getByRole('alert')).toContainText('Upload your transcript');
  await page.getByLabel('Student ID',{exact:true}).fill('999888774');
  await expect(page.getByRole('button',{name:'Remove transcript'})).toHaveCount(0);
});


test('a column-written PDF reads actual grades and explicit SE major instead of using the previous AI selection', async({page})=>{
 await signInPage(page,'999888771');
 const draw=(x:number,y:number,value:string)=>`1 0 0 1 ${x} ${y} Tm (${value}) Tj`;
 const stream='BT /F1 10 Tf '+[
  draw(50,760,'Cumulative GPA: 3.00'),draw(50,740,'Major: Software Engineering'),
  draw(50,700,'Course Code'),draw(50,675,'CS 112'),draw(50,650,'SE 262'),
  draw(160,700,'Course Title'),draw(160,675,'Object Oriented Programming'),draw(160,650,'Software Engineering'),
  draw(400,700,'Grade'),draw(400,675,'B+'),draw(400,650,'F'),
  draw(470,700,'Credits'),draw(470,675,'4'),draw(470,650,'3'),
 ].join(' ')+' ET';
 await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'columns.pdf',mimeType:'application/pdf',buffer:textPdf(stream)});
 await expect(page.getByText('Applied columns.pdf · 2 course attempts',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Your major')).toHaveValue('SE');
 await page.getByText('View or correct extracted results',{exact:true}).click();
 await expect(page.getByLabel('Result for CS 112 attempt 1')).toHaveValue('passed');
 await expect(page.getByLabel('Result for SE 262 attempt 2')).toHaveValue('failed');
 await page.getByLabel('Your major').selectOption('AI');
 await page.getByRole('button',{name:'Build my schedule'}).click();
 await expect(page.getByRole('alert')).toContainText('does not match');
 await page.getByLabel('Your major').selectOption('SE');await openPlanner(page);
 await expect(page.locator('#plan-major')).toHaveValue('SE');
 await page.getByLabel('Search study plan').fill('CS 112');
 await expect(page.locator('[data-course-state="completed"]')).toHaveCount(1);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('upm_transcripts')!)['999888771']);
 expect(saved.entries.map((entry:any)=>entry.courseCode)).toEqual(['CS 112','SE 262']);
 expect(saved.majorCode).toBe('SE');
});

test('CS transcripts show the CS program and an honest missing-plan state, never another major curriculum',async({page})=>{
 await signInPage(page,'999888770');
 await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'cs.csv',mimeType:'text/csv',buffer:Buffer.from('Major,Computer Science\nCumulative GPA,3.00\nCourse Code,Title,Grade,Credits\nCS112,Programming,A,4')});
 await expect(page.getByLabel('Your major')).toHaveValue('CS');
 await openPlanner(page);await expect(page.locator('#plan-major')).toHaveValue('CS');
 await expect(page.getByText('Computer Science official study plan is awaiting import.',{exact:true})).toBeVisible();
 await expect(page.locator('[data-course-state]')).toHaveCount(0);
});


test('old parser imports cannot restore guessed courses or an old major after the reader update',async({page})=>{
 await page.goto('/');await page.evaluate(()=>{
  localStorage.clear();localStorage.setItem('upm_auth_user',JSON.stringify({id:'999888769',name:'Old Import',department:'AI',program:'Artificial Intelligence',standing:'Local planning profile'}));
  localStorage.setItem('upm_transcripts',JSON.stringify({'999888769':{confirmed:true,sourceName:'old.csv',cumulativeGpa:3,entries:[{courseCode:'AI 305',title:'Old guessed result',grade:'A',credits:4,outcome:'passed'}]}}));
 });await page.reload();
 await expect(page.getByRole('button',{name:'Build my schedule'})).toBeVisible();
 await expect(page.getByLabel('Your major')).toHaveValue('');
 await page.getByLabel('Student ID',{exact:true}).fill('999888769');
 await expect(page.getByText(/Applied old.csv/)).toHaveCount(0);
 await page.getByRole('button',{name:'Build my schedule'}).click();
 await expect(page.getByRole('alert')).toContainText('Upload your transcript');
});
