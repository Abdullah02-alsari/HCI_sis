import { test, expect } from '@playwright/test';

test('degree options exclude IS and ME, architecture links real AE sections, and pending business plans are explicit', async ({ page }) => {
  await page.goto('/'); await page.evaluate(() => localStorage.clear()); await page.reload();
  const major = page.getByLabel('Your major');
  await expect(major.locator('option[value="IS"],option[value="ME"]')).toHaveCount(0);
  await page.getByLabel('Student ID',{exact:true}).fill('999888775');
  await major.selectOption('AE');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from('Cumulative GPA,3.00\nMATH002,Mathematics,3,A')});
  await expect(page.getByText(/Applied test.csv/)).toBeVisible();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await expect(page.locator('#plan-major')).toHaveValue('AE');
  await expect(page.getByRole('button',{name:'Demo',exact:true})).toHaveCount(0);
  await expect(page.getByText('Plan → compare sections → build your week',{exact:true})).toHaveCount(0);
  await page.getByLabel('Search study plan').fill('AE 211');
  await page.getByRole('button',{name:'View AE 211 sections'}).click();
  await expect(page.getByText('Sections for AE 211',{exact:true})).toBeVisible();
  await page.getByText('Browse departments and filters',{exact:true}).click();
  const department = page.locator('#department-select');
  await expect(department.locator('option[value="IS"],option[value="ARE"]')).toHaveCount(0);
  await expect(department.locator('option[value="ENGG"]')).toHaveText('ENGG - General Engineering');
  await expect(department.locator('option[value="ME"]')).toHaveText('ME - Mechanical courses (shared requirements)');
  await department.selectOption('ME');
  await expect(page.getByText('ME 201',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Major study plans',exact:true}).click();
  for (const [code, name] of [['ACCT','Accounting'],['MGT','Management']]) {
    await page.locator('#plan-major').selectOption(code);
    await expect(page.getByText(`${name} official study plan is awaiting import.`,{exact:true})).toBeVisible();
    await expect(page.locator('[data-course-state]')).toHaveCount(0);
  }
  await page.locator('#plan-major').selectOption('IHM');
  await expect(page.locator('[data-course-state]')).not.toHaveCount(0);
});


test('all SIS subjects have named groups and matching shortcuts; business and hospitality programs are accessible', async ({page}) => {
  await page.goto('/'); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.getByLabel('Student ID',{exact:true}).fill('999888773');
  await page.getByLabel('Your major').selectOption('AI');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from('Cumulative GPA,3.00\nMATH204,Mathematics,3,A')});
  await expect(page.getByText(/Applied test.csv/)).toBeVisible();
  await page.getByRole('button',{name:'Build my schedule'}).click();
  await page.getByRole('button',{name:'Course catalog',exact:true}).click();
  const department = page.locator('#department-select');
  const groups = await department.locator('optgroup').evaluateAll(items => items.map(item => item.label));
  expect(groups).toEqual(['Engineering','Computing & IT','Business & Management','Hospitality','Sciences & Preparatory Studies','Languages & General Education']);
  await expect(department.locator('option[value="PCOM"]')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'PCOM',exact:true})).toHaveCount(0);
  const codes = await page.evaluate(async()=> {
    const {getAllCourses} = await import('/src/data/coursesData.ts');
    return [...new Set(getAllCourses().map(course=>course.department))];
  });
  for(const code of codes) {
    await expect(department.locator(`option[value="${code}"]`)).toHaveCount(1);
    await expect(page.getByRole('button',{name:code,exact:true})).toHaveCount(1);
  }
  for(const code of ['BSA','IHM','ACCT','MGT','HOSP','HMGT','PCS','ENGL']) {
    await page.getByRole('button',{name:code,exact:true}).click();
    await expect(department).toHaveValue(code);
    await expect(page.getByText('No matching courses found',{exact:true})).toHaveCount(0);
  }
  await expect(page.getByText(/undefined/)).toHaveCount(0);
});
