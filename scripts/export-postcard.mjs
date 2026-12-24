#!/usr/bin/env node
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) {
  args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
}
const url = args.get('url') ?? 'http://127.0.0.1:4173/';
const out = args.get('out') ?? 'docs/screenshots/postcard-current.png';
const quality = args.get('quality') ?? 'low';

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto(`${url}?quality=${quality}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => Boolean(window.__EXPERIENCE__), null, { timeout: 30_000 });
await page.waitForFunction(() => document.querySelector('#app')?.getAttribute('data-ready') === 'true', null, { timeout: 60_000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(2000);
const downloadPromise = page.waitForEvent('download', { timeout: 120_000 });
await page.locator('#postcard-button').click();
const download = await downloadPromise;
await fs.mkdir(path.dirname(out), { recursive: true });
await download.saveAs(out);
console.log(JSON.stringify({ out: path.resolve(out), bytes: (await fs.stat(out)).size }, null, 2));
await browser.close();
