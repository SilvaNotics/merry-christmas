import { test, expect, type Page } from '@playwright/test';

interface ExperienceHandle {
  camera: { position: { toArray(): number[] } };
  getShotIndex(): number;
  isTransitioning(): boolean;
  getShakeCount(): number;
  audit(): Record<string, unknown>;
  setShot(index: number, options?: { immediate?: boolean }): void;
}

async function boot(page: Page, query = ''): Promise<void> {
  await page.goto(`/${query}`);
  await page.waitForFunction(
    () => Boolean((window as unknown as { __EXPERIENCE__?: ExperienceHandle }).__EXPERIENCE__),
    null,
    { timeout: 30_000 },
  );
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'true');
  await page.waitForTimeout(350);
}

test.describe('winter window interactions', () => {
  test('camera dots, glass shake, music box and postcard export work', async ({ page }) => {
    // Software WebGL in headless CI renders the full-quality scene slowly;
    // this path deliberately waits for real camera moves and rendered frames.
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await boot(page);
    const startPosition = await page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.camera.position.toArray(),
    );

    const treeDot = page.locator('.view-dot[data-shot="1"]');
    await treeDot.click();
    await expect(treeDot).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.view-dot[data-shot="0"]')).not.toHaveAttribute('aria-current', 'true');
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getShotIndex(),
    )).toBe(1);
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.isTransitioning(),
    ), { timeout: 12_000 }).toBe(false);
    const treePosition = await page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.camera.position.toArray(),
    );
    expect(treePosition).not.toEqual(startPosition);

    await page.locator('#home').click();
    await expect(page.locator('.view-dot[data-shot="0"]')).toHaveAttribute('aria-current', 'true');
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.isTransitioning(),
    ), { timeout: 12_000 }).toBe(false);
    // The tween is time-based, but headless software WebGL can render only a
    // frame every second or so. Poll for the completed camera move rather than
    // assuming a frame lands inside a fixed timeout.
    await expect
      .poll(
        async () =>
          page.evaluate(
            (from) => {
              const pos = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.camera.position.toArray();
              return Math.max(...pos.map((value, index) => Math.abs(value - from[index])));
            },
            startPosition,
          ),
        { timeout: 12_000 },
      )
      .toBeLessThan(0.25);

    // HUD snow button and clicking the glass both shake the snow.
    await page.locator('#snow-shake').click();
    await expect(page.locator('#toast')).toHaveText('雪落下来了。');
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getShakeCount(),
    )).toBe(1);
    await page.mouse.click(720, 320);
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getShakeCount(),
    )).toBe(2);

    // The synthesized "We Wish You a Merry Christmas" carol, toggled from the note icon.
    const music = page.getByRole('button', { name: '打开音乐盒' });
    await music.click();
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'true', { timeout: 5_000 });
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-label', '关闭音乐盒');
    await page.locator('#music-toggle').click();
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'false');

    // Postcard is a real PNG download, not a fake link.
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#postcard-button').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('qichuang-25-postcard.png');
    await download.saveAs('docs/screenshots/postcard.png');
    await expect(page.locator('#toast')).toHaveText('明信片已保存。');

    expect(errors).toEqual([]);
  });

  test('a wish is validated, saved, hung on the fir and restored after reload', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await boot(page, '?quality=low');
    const before = await page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number } } };
      };
      return audit.world.sets.tree.wishTags;
    });

    await page.locator('#wish-open').click();
    await expect(page.locator('#wish-dialog')).toBeVisible();
    await page.locator('.wish-submit').click();
    await expect(page.locator('#wish-error')).toHaveText('写一句心愿吧。');

    await page.locator('#wish-name').fill('阿澄');
    await page.locator('#wish-text').fill('愿灯火常明，故人常来。');
    await expect(page.locator('#wish-count')).toHaveText('11');
    await page.locator('.wish-submit').click();
    await expect(page.locator('#wish-dialog')).not.toBeVisible();
    await expect(page.locator('#toast')).toHaveText('心愿挂上枝头了。');
    await expect.poll(async () => page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number } } };
      };
      return audit.world.sets.tree.wishTags;
    })).toBe(before + 1);

    const saved = await page.evaluate(() => localStorage.getItem('qichuang.v1.wishes'));
    expect(saved).toContain('阿澄');
    expect(saved).toContain('愿灯火常明，故人常来。');

    await boot(page, '?quality=low');
    const afterReload = await page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number } } };
      };
      return audit.world.sets.tree.wishTags;
    });
    expect(afterReload).toBe(before + 1);
    expect(await page.evaluate(() => localStorage.getItem('qichuang.v1.wishes'))).toContain('阿澄');
  });

  test('when storage is blocked the wish still hangs and the user is told it was not saved', async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = function blocked(): void {
        throw new DOMException('Storage is blocked in this test', 'QuotaExceededError');
      };
    });
    await page.setViewportSize({ width: 1024, height: 768 });
    await boot(page, '?quality=low');
    await page.locator('#wish-open').click();
    await page.locator('#wish-text').fill('愿新年有新的勇气。');
    await page.locator('.wish-submit').click();
    await expect(page.locator('#wish-dialog')).not.toBeVisible();
    await expect(page.locator('#toast')).toHaveText('心愿挂上了，但浏览器不允许保存。');
    const tags = await page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number } } };
      };
      return audit.world.sets.tree.wishTags;
    });
    expect(tags).toBeGreaterThanOrEqual(3);
  });

  test('mobile wish sheet fits the viewport and dot navigation still works', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await boot(page, '?quality=low');
    // Headless software WebGL can starve the CSS animation timeline for more
    // than a second. Use the reduced-motion stylesheet for the screenshot so
    // the sheet is captured at its settled state, not its opacity-0 first frame.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#wish-open').click();
    await expect(page.locator('#wish-dialog')).toBeVisible();
    const box = await page.locator('#wish-dialog').boundingBox();
    if (!box) throw new Error('Wish sheet has no layout box');
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    // Let the software compositor present the top-layer paint and the
    // reduced-motion sheet finish before taking the visual artifact.
    await expect(page.locator('#wish-dialog')).toHaveCSS('opacity', '1');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'docs/screenshots/wish-mobile.png' });
    await page.keyboard.press('Escape');
    await expect(page.locator('#wish-dialog')).not.toBeVisible();
    await page.locator('.view-dot[data-shot="2"]').click();
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getShotIndex(),
    )).toBe(2);

    const overflow = await page.evaluate(() => ({
      width: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(overflow.scroll).toBeLessThanOrEqual(overflow.width);
  });
});
