import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';

for (const extension of ['csv','pdf']) test(`EE ${extension} upload reads the correct major/results and can save eligible lectures/tutorials`, async ({page})=>{
  await page.goto('/'); await page.evaluate(()=>localStorage.clear()); await page.reload();
  await page.getByLabel('Student ID',{exact:true}).fill('999555333');
  await page.getByLabel('Name',{exact:true}).fill('Synthetic EE Browser Test');
  await page.getByLabel('Your major').selectOption('AI');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles(fileURLToPath(new URL(`../../../examples/fake-transcript-ee.${extension}`,import.meta.url)));
  await expect(page.getByText(`Applied fake-transcript-ee.${extension} · 11 course attempts`,{exact:true})).toBeVisible();
  await expect(page.getByLabel('Your major')).toHaveValue('EE');
  await expect(page.getByLabel('Cumulative GPA',{exact:true})).toHaveValue('3.2');
  await expect(page.getByText('23 completed credits',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.locator('#plan-major')).toHaveValue('EE');
  const transcript=await page.evaluate(()=>JSON.parse(localStorage.getItem('upm_transcripts')!)['999555333']);
  expect(transcript.majorCode).toBe('EE');expect(transcript.entries).toHaveLength(11);
  expect(transcript.entries.filter((entry:any)=>entry.outcome==='passed')).toHaveLength(7);
  expect(transcript.entries.find((entry:any)=>entry.courseCode==='EE 201').outcome).toBe('failed');
  expect(transcript.entries.find((entry:any)=>entry.courseCode==='EE 231').outcome).toBe('in-progress');
  expect(transcript.entries.find((entry:any)=>entry.courseCode==='ENGL 101').outcome).toBe('withdrawn');
  for(const [code,state] of [['MATH 101','completed'],['PHYS 102','completed'],['EE 201','eligible'],['EE 231','eligible'],['EE 202','blocked'],['EE 203','blocked']]) {
    await page.getByLabel('Search study plan').fill(code);
    await expect(page.locator(`[data-course-state="${state}"]`)).toHaveCount(1);
  }
  await page.getByLabel('Search study plan').fill('EE 201');
  await expect(page.getByText('Semester total',{exact:true}).locator('..')).toContainText('17 Cr');
  await page.getByRole('button',{name:'View EE 201 sections',exact:true}).click();
  const section=(crn:string)=>page.locator('div.rounded-md.border.text-xs').filter({hasText:`CRN: ${crn}`});
  await section('1704').getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('3 / 18 Max',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Save schedule',exact:true})).toBeDisabled();
  await section('1705').getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('3 / 18 Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Major study plans',exact:true}).click();
  await page.getByLabel('Search study plan').fill('EE 203');
  await expect(page.locator('[data-course-state="eligible"]')).toHaveCount(1);
  await page.getByRole('button',{name:'View EE 203 sections',exact:true}).click();
  if (extension === 'csv') {
    // Browsing another curriculum must not change this EE student's academic rules.
    await page.getByRole('button',{name:'Major study plans',exact:true}).click();
    await page.locator('#plan-major').selectOption('SE');
    await page.getByRole('button',{name:'Course catalog',exact:true}).click();
    await page.locator('#department-select').selectOption('EE');
    await page.getByPlaceholder(/^Search in/).fill('EE 203');
    await page.getByRole('button',{name:'Expand All',exact:true}).click();
  }
  await section('1708').getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('4 / 18 Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Major study plans',exact:true}).click();
  if (extension === 'csv') await page.locator('#plan-major').selectOption('EE');
  await page.getByLabel('Search study plan').fill('EE 231');
  await page.getByRole('button',{name:'View EE 231 sections',exact:true}).click();
  await section('1706').getByRole('button',{name:'Select Section',exact:true}).click();
  await section('1707').getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('7 / 18 Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Major study plans',exact:true}).click();
  await page.getByLabel('Search study plan').fill('EE 233');
  await expect(page.locator('[data-course-state="eligible"]')).toHaveCount(1);
  await page.getByRole('button',{name:'View EE 233 sections',exact:true}).click();
  await section('1709').getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('8 / 18 Max',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Save schedule',exact:true}).click();
  await page.getByRole('button',{name:'Confirm Schedule',exact:true}).click();
  await expect(page.getByText('Schedule Confirmed Locally',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Done / Return to Schedule',exact:true}).click();
  await page.reload();await expect(page.getByText('8 / 18 Max',{exact:true})).toBeVisible();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('upm_schedule_999555333_2026-Fall')!).crnList);
  expect(saved).toEqual(['1704','1705','1708','1706','1707','1709']);
  await page.getByLabel('Search study plan').fill('EE 201');
  await page.getByRole('button',{name:'View EE 201 sections',exact:true}).click();
  await section('1704').getByRole('button',{name:'Drop Section',exact:true}).click();
  await section('1705').getByRole('button',{name:'Drop Section',exact:true}).click();
  await expect(page.getByRole('button',{name:'Save schedule',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Major study plans',exact:true}).click();
  await page.getByLabel('Search study plan').fill('EE 203');
  await expect(page.locator('[data-course-state="blocked"]')).toHaveCount(1);
  await expect(page.getByText('Co-requisite: Missing EE 201',{exact:true})).toBeVisible();
});

test('EE 201 stays blocked when the actual PHYS 102 prerequisite was failed',async({page})=>{
  const csv=(await readFile(new URL('../../../examples/fake-transcript-ee.csv',import.meta.url),'utf8')).replace('PHYS102,General Physics II,B,4','PHYS102,General Physics II,F,4');
  await page.goto('/');await page.evaluate(()=>localStorage.clear());await page.reload();
  await page.getByLabel('Student ID',{exact:true}).fill('999555333');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'ee-missing-prerequisite.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await expect(page.getByLabel('Your major')).toHaveValue('EE');
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await page.getByLabel('Search study plan').fill('EE 201');
  await expect(page.locator('[data-course-state="blocked"]')).toHaveCount(1);
  await expect(page.getByText('Missing PHYS 102',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'View EE 201 sections',exact:true}).click();
  await expect(page.getByRole('button',{name:'Select Section',exact:true})).toHaveCount(0);
});
