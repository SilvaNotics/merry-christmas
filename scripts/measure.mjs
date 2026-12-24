#!/usr/bin/env node
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) {
  args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
}

const url = args.get('url') ?? 'http://127.0.0.1:4173/';
const out = args.get('out') ?? 'docs/perf.json';
const samples = Number(args.get('samples') ?? 4);
const wait = Number(args.get('wait') ?? 1800);

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('pageerror', (error) => errors.push(error.message));

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => Boolean(window.__EXPERIENCE__), null, { timeout: 30_000 });
await page.waitForTimeout(wait);

const readings = [];
for (let i = 0; i < samples; i += 1) {
  await page.waitForTimeout(1500);
  readings.push(
    await page.evaluate(() => {
      const exp = window.__EXPERIENCE__;
      return exp.audit();
    }),
  );
}

await fs.mkdir(path.dirname(out), { recursive: true });
const report = {
  capturedAt: new Date().toISOString(),
  url,
  viewport: { width: 1440, height: 900 },
  renderer: 'Chromium + SwiftShader (software WebGL; frame rate is not representative of a GPU)',
  errors,
  readings,
};
await fs.writeFile(out, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));
await browser.close();
