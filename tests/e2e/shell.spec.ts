import { test, expect } from '@playwright/test';

test.describe('minimal HUD shell', () => {
  test('desktop: the scene owns the page, with only edge controls and no title block', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page).toHaveTitle(/25/);
    await expect(page.locator('#app')).toHaveAttribute('data-ready', 'true');

    await expect(page.locator('h1')).toHaveCount(0);
    await expect(page.locator('main')).toHaveCount(0);
    await expect(page.locator('#topbar, .editorial, .shots-label')).toHaveCount(0);
    await expect(page.locator('#hud')).toBeVisible();
    await expect(page.locator('#home')).toHaveText('25');
    await expect(page.locator('#wish-open')).toBeVisible();
    await expect(page.locator('#wish-open')).toContainText('许愿');
    await expect(page.getByRole('button', { name: '打开音乐盒' })).toBeVisible();
    await expect(page.getByRole('button', { name: '摇落一场雪' })).toBeVisible();
    await expect(page.getByRole('button', { name: '保存一张明信片' })).toBeVisible();
    await expect(page.locator('#shots .view-dot')).toHaveCount(4);

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
      hudText: (document.querySelector('#hud') as HTMLElement | null)?.innerText?.replace(/\s+/g, ' ').trim() ?? '',
    }));
    expect(layout.scroll).toBeLessThanOrEqual(layout.viewport);
    expect(layout.hudText.length).toBeLessThan(40);
    expect(layout.hudText).not.toMatch(/La Nuit|Vingt|Noël|Édition|Atelier/i);
  });

  test('mobile: controls stay reachable with no title or horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('#app')).toHaveAttribute('data-ready', 'true');

    await expect(page.locator('h1')).toHaveCount(0);
    await expect(page.locator('#home')).toBeVisible();
    await expect(page.locator('#wish-open')).toBeVisible();
    await expect(page.locator('#shots .view-dot')).toHaveCount(4);
    await expect(page.locator('#hint')).toBeHidden();

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
      bodyScroll: document.body.scrollWidth,
    }));
    expect(layout.scroll).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyScroll).toBeLessThanOrEqual(layout.viewport);
  });
});
