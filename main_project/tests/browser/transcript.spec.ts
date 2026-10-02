import { test, expect } from '@playwright/test';
const csv = 'Course Code,Title,Credits,Grade\nMATH 204,Linear Algebra,3,A\nCS112,Programming,4,B+\nAI305,Machine Learning,4,F\nENGL101,Composition,3,W\nAI361,Image Processing,4,IP';

function textPdf() {
  const stream='BT /F1 12 Tf 50 750 Td (MATH 204 Linear Algebra 3 A) Tj 0 -20 Td (AI 305 Machine Learning 4 F) Tj ET';
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf='%PDF-1.4\n';const offsets=[0];
  objects.forEach((object,index)=>{offsets.push(pdf.length);pdf+=`${index+1} 0 obj\n${object}\nendobj\n`;});
  const xref=pdf.length;pdf+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset=>`${String(offset).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

test('PDF text extraction uses a browser worker and requires review before eligibility', async ({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');await page.evaluate(()=>localStorage.clear());await page.reload();
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'transcript.pdf',mimeType:'application/pdf',buffer:textPdf()});
  await expect(page.getByLabel('Result for MATH 204 attempt 1')).toHaveValue('passed');
  await expect(page.getByLabel('Result for AI 305 attempt 2')).toHaveValue('failed');
  await expect(page.getByRole('button',{name:'Confirm transcript results'})).toBeVisible();
  expect(errors).toEqual([]);
});

test('startup requires reviewed transcript; passes and failed attempts lead to different course states', async ({ page }) => {
  const errors: string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');await page.evaluate(()=>localStorage.clear());await page.reload();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.getByRole('alert')).toContainText('student ID');
  await page.getByLabel('Student ID',{exact:true}).fill('999888777');
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.getByRole('alert')).toContainText('Upload and confirm');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'transcript.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await expect(page.getByLabel('Result for AI 305 attempt 3')).toHaveValue('failed');
  await expect(page.getByLabel('Result for AI 361 attempt 5')).toHaveValue('in-progress');
  await page.getByRole('button',{name:'Confirm transcript results'}).click();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.locator('#plan-major')).toHaveValue('AI');
  await page.getByLabel('Search study plan').fill('MATH 204');
  await expect(page.locator('[data-course-state="completed"]')).toHaveCount(1);
  await expect(page.getByText('Passed · course completed',{exact:true})).toBeVisible();
  await page.getByLabel('Search study plan').fill('AI 305');
  await expect(page.locator('[data-course-state="eligible"]')).toHaveCount(1);
  await page.getByRole('button',{name:'View AI 305 sections'}).click();
  await expect(page.getByRole('checkbox',{name:'Show only eligible sections that fit my schedule'})).toBeVisible();
  await page.locator('div.rounded-md.border.text-xs').filter({hasText:'CRN: 1823'}).getByRole('button',{name:'Select Section',exact:true}).click();
  await expect(page.getByText('4 / 18 Max',{exact:true})).toBeVisible();
  await page.reload();await expect(page.getByText('4 / 18 Max',{exact:true})).toBeVisible();
  await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('unconfirmed and failed prerequisites cannot enable course selection, and review changes invalidate eligibility', async ({ page }) => {
  await page.goto('/');await page.evaluate(()=>localStorage.clear());await page.reload();
  await page.getByLabel('Student ID',{exact:true}).fill('999888776');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'failed.csv',mimeType:'text/csv',buffer:Buffer.from('MATH204,Linear Algebra,3,F')});
  await page.getByRole('button',{name:'Confirm transcript results'}).click();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await page.getByLabel('Search study plan').fill('AI 305');
  await expect(page.getByText(/^(Study plan: )?Missing MATH 204$/)).toBeVisible();
  await expect(page.locator('[data-course-state="blocked"]')).toHaveCount(1);
  await page.getByRole('button',{name:'View AI 305 sections'}).click();
  const card=page.locator('div.rounded-md.border.text-xs').filter({hasText:'CRN: 1823'});
  await expect(card.getByRole('button',{name:'Requirements not met'})).toBeDisabled();
  await page.getByRole('button',{name:'Review transcript',exact:true}).click();
  await page.getByRole('button',{name:'Review failed.csv'}).click();
  await page.getByLabel('Result for MATH 204 attempt 1').selectOption('passed');
  await expect(card.getByRole('button',{name:'Requirements not met'})).toBeDisabled();
  await page.getByRole('button',{name:'Confirm transcript results'}).click();
  await expect(card.getByRole('button',{name:'Select Section',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Remove transcript'}).click();
  await expect(card.getByRole('button',{name:'Requirements not met'})).toBeDisabled();
});
