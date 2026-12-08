import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test('text size persists and scales portal text at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const control = page.getByRole('button', { name: /حجم النص/ });
    const heading = page.locator('h2').first();
    const fontSize = () => heading.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    const initial = await fontSize();
    await control.click();
    await expect(control).toContainText('125%');
    await control.click();
    await expect.poll(fontSize).toBeCloseTo(initial * 1.5, 1);
    await page.reload();
    await expect(control).toContainText('150%');
    await page.evaluate(() => localStorage.setItem('upm_auth_user', JSON.stringify({
      id: '441019283', name: 'Sarah', department: 'AI', program: 'AI', standing: 'Good Standing',
    })));
    await page.reload();
    await expect(control).toContainText('150%');
    const enlarged = await fontSize();
    await control.click();
    await expect.poll(fontSize).toBeCloseTo(enlarged / 1.5, 1);
  });
}
