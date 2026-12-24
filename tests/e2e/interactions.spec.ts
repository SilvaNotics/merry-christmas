import { test, expect, type Page } from '@playwright/test';

interface ExperienceHandle {
  camera: { position: { toArray(): number[] } };
  getShotIndex(): number;
  isTransitioning(): boolean;
  getShakeCount(): number;
  audit(): Record<string, unknown>;
  setShot(index: number, options?: { immediate?: boolean }): void;
  getHotspotScreenPoint(kind: string): { x: number; y: number } | null;
  getWishScreenPoint(id: string): { x: number; y: number } | null;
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

async function hotspotPoint(page: Page, kind: string): Promise<{ x: number; y: number }> {
  const point = await page.evaluate(
    (name) => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getHotspotScreenPoint(name),
    kind,
  );
  if (!point) throw new Error(`Hotspot ${kind} has no projected screen position`);
  return point;
}

test.describe('winter window interactions', () => {
  test('camera dots, glass shake, hotspots, carol and postcard export work', async ({ page }) => {
    // Software WebGL in headless CI renders the full-quality scene slowly;
    // this path deliberately waits for real camera moves and rendered frames.
    test.setTimeout(180_000);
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
    await expect(page.locator('#toast')).toHaveText('Let it snow.');
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getShakeCount(),
    )).toBe(1);
    // Upper-left glass, clear of the fir, crystal and key targets.
    await page.mouse.click(470, 235);
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getShakeCount(),
    )).toBe(2);

    // Direct 3D hotspots: a hover label names the part, and clicking answers.
    const crystal = await hotspotPoint(page, 'crystal');
    await page.mouse.move(crystal.x, crystal.y);
    await expect(page.locator('#scene-tip')).toHaveClass(/is-visible/);
    await expect(page.locator('#scene-tip')).toContainText('Crystal');
    await page.mouse.click(crystal.x, crystal.y);
    await expect(page.locator('#toast')).toHaveText('Starlight gathers in the crystal.');

    const fir = await hotspotPoint(page, 'fir');
    await page.mouse.click(fir.x, fir.y);
    await expect(page.locator('#toast')).toHaveText('The fir lights up.');

    const pond = await hotspotPoint(page, 'pond');
    await page.mouse.click(pond.x, pond.y);
    await expect(page.locator('#toast')).toHaveText('A faster spin across the ice.');

    const dial = await hotspotPoint(page, 'dial');
    await page.mouse.click(dial.x, dial.y);
    await expect(page.locator('#toast')).toHaveText('The dial chimes the hour.');

    // Winding key starts and stops the carol without using the HUD icon.
    const key = await hotspotPoint(page, 'key');
    await page.mouse.move(key.x, key.y);
    await expect(page.locator('#scene-tip')).toContainText('Winding key');
    await page.mouse.click(key.x, key.y);
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'true', { timeout: 5_000 });
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-label', 'Stop the music box');
    await expect(page.locator('#toast')).toHaveText('Music box wound.');
    const keyAgain = await hotspotPoint(page, 'key');
    await page.mouse.click(keyAgain.x, keyAgain.y);
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#toast')).toHaveText('Music box stopped.');

    // The synthesized "We Wish You a Merry Christmas" carol, toggled from the note icon.
    const music = page.getByRole('button', { name: 'Play the music box' });
    await music.click();
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'true', { timeout: 5_000 });
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-label', 'Stop the music box');
    await page.locator('#music-toggle').click();
    await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'false');

    // Postcard is a real PNG download, not a fake link.
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#postcard-button').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('the-twenty-fifth-hour-postcard.png');
    await download.saveAs('docs/screenshots/postcard.png');
    await expect(page.locator('#toast')).toHaveText('Postcard saved.');

    expect(errors).toEqual([]);
  });

  test('a wish is validated, saved, restored, viewable and can be taken down', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await boot(page, '?quality=low');
    const wishName = 'Mira';
    const wishText = 'May the lights stay bright.';
    const before = await page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number } } };
      };
      return audit.world.sets.tree.wishTags;
    });

    await page.locator('#wish-open').click();
    await expect(page.locator('#wish-dialog')).toBeVisible();
    // The form always starts empty; a new wish must be fully editable and
    // clearable on reopen even after previous wishes have been stored.
    await expect(page.locator('#wish-name')).toHaveValue('');
    await expect(page.locator('#wish-text')).toHaveValue('');
    await page.locator('#wish-name').fill('Erase me');
    await page.locator('#wish-name').press('Control+A');
    await page.locator('#wish-name').press('Backspace');
    await expect(page.locator('#wish-name')).toHaveValue('');
    await page.locator('#wish-text').fill('Delete these words');
    await expect(page.locator('#wish-count')).toHaveText('18');
    await page.locator('#wish-text').press('Control+A');
    await page.locator('#wish-text').press('Backspace');
    await expect(page.locator('#wish-text')).toHaveValue('');
    await expect(page.locator('#wish-count')).toHaveText('0');
    await page.locator('.wish-submit').click();
    await expect(page.locator('#wish-error')).toHaveText('Write a wish first.');

    await page.locator('#wish-name').fill(wishName);
    await page.locator('#wish-text').fill(wishText);
    await expect(page.locator('#wish-count')).toHaveText(String(wishText.length));
    await page.locator('.wish-submit').click();
    await expect(page.locator('#wish-dialog')).not.toBeVisible();
    await expect(page.locator('#toast')).toHaveText('Your wish is on the front bough.');
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getShotIndex(),
    )).toBe(1);
    await expect.poll(async () => page.evaluate(
      () => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.isTransitioning(),
    ), { timeout: 12_000 }).toBe(false);
    await expect.poll(async () => page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number } } };
      };
      return audit.world.sets.tree.wishTags;
    })).toBe(before + 1);

    const saved = await page.evaluate(() => localStorage.getItem('qichuang.v1.wishes'));
    expect(saved).toContain(wishName);
    expect(saved).toContain(wishText);

    await boot(page, '?quality=low');
    const afterReload = await page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number } } };
      };
      return audit.world.sets.tree.wishTags;
    });
    expect(afterReload).toBe(before + 1);
    expect(await page.evaluate(() => localStorage.getItem('qichuang.v1.wishes'))).toContain(wishName);

    const savedWishId = await page.evaluate(() => {
      const raw = localStorage.getItem('qichuang.v1.wishes');
      const items = raw ? (JSON.parse(raw) as Array<{ id?: string }>) : [];
      return items.length > 0 ? items[items.length - 1].id ?? null : null;
    });
    expect(typeof savedWishId).toBe('string');
    if (!savedWishId) throw new Error('Saved wish has no id');

    // Open the writing sheet after a saved wish exists: no leftover name or
    // text, and the ledger is reachable without finding a tiny 3D tag.
    await page.locator('#wish-open').click();
    await expect(page.locator('#wish-name')).toHaveValue('');
    await expect(page.locator('#wish-text')).toHaveValue('');
    await expect(page.locator('#wish-hung-count')).toHaveText('1');
    await page.locator('#wish-ledger-open').click();
    await expect(page.locator('#wish-dialog')).not.toBeVisible();
    await expect(page.locator('#wish-ledger')).toBeVisible();
    await expect(page.locator('#wish-list .wish-entry')).toHaveCount(1);
    await expect(page.locator('#wish-list .wish-entry__text')).toHaveText(`“${wishText}”`);
    await expect(page.locator('#wish-list .wish-entry__name')).toHaveText('— Mira');
    await page.locator('#wish-ledger-close').click();
    await expect(page.locator('#wish-ledger')).not.toBeVisible();

    // The hung 3D paper itself is a hit target: hover names it, clicking
    // opens its full text as the highlighted entry in the ledger.
    await page.waitForFunction(
      (id) => Boolean((window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getWishScreenPoint(id)),
      savedWishId,
      { timeout: 12_000 },
    );
    const wishPoint = await page.evaluate(
      (id) => (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.getWishScreenPoint(id),
      savedWishId,
    );
    if (!wishPoint) throw new Error('Wish tag has no projected screen position');
    await page.mouse.move(wishPoint.x, wishPoint.y);
    await expect(page.locator('#scene-tip')).toHaveClass(/is-visible/);
    await expect(page.locator('#scene-tip')).toContainText('Wish from Mira');
    await page.mouse.click(wishPoint.x, wishPoint.y);
    await expect(page.locator('#wish-ledger')).toBeVisible();
    const focusedEntry = page.locator('#wish-ledger .wish-entry');
    await expect(focusedEntry).toHaveCount(1);
    await expect(focusedEntry).toHaveClass(/is-current/);
    await expect(focusedEntry.locator('.wish-entry__text')).toHaveText(`“${wishText}”`);

    await focusedEntry.locator('.wish-take').click();
    await expect(page.locator('#wish-ledger-status')).toHaveText('Wish taken down.');
    await expect(page.locator('#wish-ledger .wish-entry')).toHaveCount(0);
    await expect(page.locator('#wish-empty')).toBeVisible();
    const afterTakeDown = await page.evaluate(() => {
      const audit = (window as unknown as { __EXPERIENCE__: ExperienceHandle }).__EXPERIENCE__.audit() as {
        world: { sets: { tree: { wishTags: number; interactiveWishTags: number } } };
      };
      return audit.world.sets.tree;
    });
    expect(afterTakeDown.wishTags).toBe(before);
    expect(afterTakeDown.interactiveWishTags).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('qichuang.v1.wishes') ?? '')).not.toContain(wishText);
    await page.locator('#wish-ledger-close').click();
    await expect(page.locator('#wish-ledger')).not.toBeVisible();
    await page.locator('#wish-open').click();
    await expect(page.locator('#wish-name')).toHaveValue('');
    await expect(page.locator('#wish-text')).toHaveValue('');
    await expect(page.locator('#wish-ledger-open')).toBeHidden();
    await page.keyboard.press('Escape');
    expect(errors).toEqual([]);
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
    await page.locator('#wish-text').fill('May the new year be kind.');
    await page.locator('.wish-submit').click();
    await expect(page.locator('#wish-dialog')).not.toBeVisible();
    await expect(page.locator('#toast')).toHaveText('Wish hung, but this browser would not save it.');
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
