import { expect, test } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`AI department navigation and plan eligibility at ${width}px`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem('upm_auth_user', JSON.stringify({
      id: '441019283', department: 'AI', name: 'Sarah Al-Harbi',
      program: 'B.S. in Artificial Intelligence', standing: 'Good Standing',
    })));
    await page.goto('/');
    await page.getByRole('button', { name: 'FC', exact: true }).click();
    const departments = page.locator('select').filter({ has: page.locator('option[value="CS"]') });
    await expect(departments.locator('option[value="FC"]')).toHaveCount(0);
    await expect(page.locator('input[placeholder*="FC"]')).toBeVisible();
    await departments.selectOption('CS');
    await expect(page.locator('input[placeholder*="CS"]')).toBeVisible();
    await page.getByRole('button', { name: 'خطة التخصص الكاملة' }).click();
    const status = page.locator('#sp-status-filter');
    await expect(status.locator('option')).toHaveText(['كل الحالات','مكتمل','في الجدول','متاح للتسجيل','غير مطروح هذا الفصل']);
    for (const [major, route, level] of [['AI','coop','8'],['SE','standard','3'],['AI','standard','all']]) {
      await page.locator('#full-plan-major').selectOption(major);
      const track = page.locator('#full-plan-route');
      if (await track.count()) await track.selectOption(route);
      await page.locator('#sp-level-filter').selectOption(level);
      await status.selectOption('all');
      if (await page.locator('.sp-semester-trigger[aria-expanded=false]').count()) await page.locator('.sp-expand-all').click();
      const all = await page.locator('.sp-course-row').evaluateAll(nodes=>nodes.map(node=>({
        code:node.querySelector('.sp-course-code')!.textContent,
        status:node.className.split('sp-course-').pop(),
      })));
      expect(all.length).toBeGreaterThan(0);
      if (route==='coop') expect(all.some(row=>row.code==='AI 493')).toBe(true);
      for (const filter of ['completed','enrolled','not-offered','available']) {
        await status.selectOption(filter);
        if (await page.locator('.sp-semester-trigger[aria-expanded=false]').count()) await page.locator('.sp-expand-all').click();
        const codes=await page.locator('.sp-course-code').allTextContents();
        const expected=all.filter(row=>row.status===filter).map(row=>row.code);
        if (filter!=='available') expect(codes).toEqual(expected);
        else {
          for (const [index,code] of codes.entries()) {
            expect(expected).toContain(code);
            await page.locator('.sp-course-row').nth(index).click();
            await expect(page.locator('.sp-section-action:enabled').first()).toBeVisible();
            await page.locator('.sp-dialog-close').click();
          }
        }
      }
    }
    await page.locator('#sp-status-filter').selectOption('available');
    await expect(page.locator('.sp-course-row').first()).toBeVisible();
    await page.locator('.sp-course-row').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('.sp-section-action:enabled').first()).toBeVisible();
    await dialog.locator('.sp-section-action:enabled').first().click();
    await expect(dialog.locator('.sp-section-action.is-remove').first()).toBeVisible();
    await dialog.locator('.sp-dialog-close').click();
    await status.selectOption('enrolled');
    await expect(page.locator('.sp-course-row')).toHaveCount(1);
    await page.locator('.sp-course-row').click();
    await dialog.locator('.sp-section-action.is-remove').first().click();
    await expect(dialog.locator('.sp-section-action.is-remove')).toHaveCount(0);
    await dialog.locator('.sp-dialog-close').click();
    await page.locator('#sp-status-filter').selectOption('enrolled');
    await expect(page.locator('.sp-course-row')).toHaveCount(0);
    for (const [major,route] of [['AI','coop'],['IHM','standard']]) {
      await page.locator('#full-plan-major').selectOption(major);
      if (major==='AI') await page.locator('#full-plan-route').selectOption(route);
      await page.locator('.portal-side-link').filter({ hasText: 'المرشد الأكاديمي الذكي' }).click();
      await page.locator('.advisor-tab').filter({ hasText: 'دورية الطرح' }).click();
      const expected = await page.evaluate(async ({major,route})=>{
        const {studyPlans}=await import('/src/data/studyPlansData.ts');
        const {getPlanPeriods}=await import('/src/utils/studyPlan.ts');
        const plan=studyPlans.find(p=>p.id===(major==='AI'?'ai-v2':'ihm'));
        return Object.fromEntries(getPlanPeriods(plan,route).flatMap(p=>p.requirements)
          .filter(r=>r.code && r.kind==='course').map(r=>[r.code,r.credits]));
      },{major,route});
      await page.locator('.advisor-offering-filters button').first().click();
      const rows=await page.locator('.advisor-offering-row').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[
        n.querySelector('code')!.textContent, parseInt(n.querySelector('.advisor-offering-credits')!.textContent!)
      ])));
      expect(rows).toEqual(expected);
      const passed=await page.evaluate(()=>JSON.parse(localStorage.getItem('upm_transcript_441019283')!).terms
        .flatMap(term=>term.courses.filter(c=>c.status==='Passed').map(c=>c.courseCode)));
      expect((await page.locator('.advisor-offering-row.is-passed code').allTextContents()).sort())
        .toEqual(Object.keys(expected).filter(code=>passed.includes(code)).sort());
      for (const filter of await page.locator('.advisor-offering-filters button').all()) {
        await filter.click();
        const count = Number(await filter.locator('span').innerText());
        await expect(page.locator('.advisor-offering-row')).toHaveCount(count);
        if (count) await page.locator('.advisor-offering-row').last().scrollIntoViewIfNeeded();
      }
      await page.locator('.advisor-close').click();
    }
    expect(errors).toEqual([]);
  });
}
