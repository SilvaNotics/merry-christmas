#!/usr/bin/env node
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) {
  args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
}

const url = args.get('url') ?? 'http://127.0.0.1:5173/';
const width = Number(args.get('w') ?? 1440);
const height = Number(args.get('h') ?? 900);
const out = args.get('out') ?? 'docs/screenshots/shell.png';
const wait = Number(args.get('wait') ?? 1800);
const reducedMotion = args.has('reduced') && args.get('reduced') !== 'false';
const shot = args.get('shot');

await fs.mkdir(path.dirname(out), { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 1,
  reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
});
const page = await context.newPage();
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('pageerror', (error) => errors.push(error.message));

await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => Boolean(window.__EXPERIENCE__), null, { timeout: 60_000 });
if (shot !== undefined) {
  await page.evaluate((index) => {
    window.__EXPERIENCE__.setShot(Number(index), { immediate: true });
  }, shot);
}
await page.waitForTimeout(wait);
// The first headless/SwiftShader screenshot can land before the GPU process
// has presented a composited frame. Warm the present path with one discard
// capture, then keep the settled frame.
await page.screenshot();
await page.waitForTimeout(350);
await page.screenshot({ path: out, fullPage: false });
console.log(JSON.stringify({ out: path.resolve(out), width, height, errors }, null, 2));
await browser.close();
