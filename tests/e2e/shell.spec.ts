import { test, expect } from '@playwright/test';

test.describe('editorial shell', () => {
  test('desktop: story, top bar and wish call-to-action are visible without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page).toHaveTitle(/绮窗/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('#topbar')).toBeVisible();
    await expect(page.locator('#wish-open')).toBeVisible();
    await expect(page.locator('#wish-open')).toContainText('写一张心愿签');

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
      title: document.querySelector('h1')?.textContent?.trim() ?? '',
    }));
    expect(layout.title).toContain('绮窗');
    expect(layout.scroll).toBeLessThanOrEqual(layout.viewport);
  });

  test('mobile: primary content and wish CTA remain reachable with no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    await expect(page.locator('#wish-open')).toBeVisible();
    await expect(page.locator('#shop-window-label')).toBeAttached();

    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
      bodyScroll: document.body.scrollWidth,
    }));
    expect(layout.scroll).toBeLessThanOrEqual(layout.viewport);
    expect(layout.bodyScroll).toBeLessThanOrEqual(layout.viewport);
  });
});
