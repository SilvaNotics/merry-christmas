import { test, expect } from '@playwright/test';

async function waitForExperience(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => Boolean((window as unknown as { __EXPERIENCE__?: unknown }).__EXPERIENCE__), null, {
    timeout: 20_000,
  });
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'true');
}

test.describe('WebGL experience', () => {
  test('mounts a live, non-blank canvas with zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await waitForExperience(page);

    const snapshot = await page.evaluate(() => {
      const exp = (window as unknown as {
        __EXPERIENCE__: {
          getRenderer(): { domElement: HTMLCanvasElement; info: { render: { calls: number } } };
          getQuality(): { tier: string };
        };
      }).__EXPERIENCE__;
      const canvas = exp.getRenderer().domElement;
      const rect = canvas.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        calls: exp.getRenderer().info.render.calls,
        tier: exp.getQuality().tier,
        canvasIsInSceneRoot: Boolean(canvas.closest('#scene-root')),
      };
    });

    expect(snapshot.width).toBeGreaterThan(300);
    expect(snapshot.height).toBeGreaterThan(300);
    expect(snapshot.calls).toBeGreaterThan(0);
    expect(snapshot.canvasIsInSceneRoot).toBe(true);
    expect(snapshot.tier).toBe('high');

    const png = await page.locator('#scene-root canvas').screenshot();
    expect(png.byteLength).toBeGreaterThan(8_000);
    expect(errors).toEqual([]);
  });

  test('?quality=low still renders with a lightweight tier', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/?quality=low');
    await waitForExperience(page);

    const result = await page.evaluate(() => {
      const exp = (window as unknown as {
        __EXPERIENCE__: { getQuality(): { tier: string; bloom: boolean }; getRenderer(): { info: { render: { calls: number } } } };
      }).__EXPERIENCE__;
      return { quality: exp.getQuality(), calls: exp.getRenderer().info.render.calls };
    });

    expect(result.quality.tier).toBe('low');
    expect(result.quality.bloom).toBe(false);
    expect(result.calls).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});
