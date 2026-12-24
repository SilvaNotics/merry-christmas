import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const root = process.cwd();
const viteBin = path.resolve(root, 'node_modules/vite/bin/vite.js');

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: {
      args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
    },
  },
  projects: [
    {
      name: 'chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
  ],
  webServer: {
    command: `"${process.execPath}" "${viteBin}" --host 127.0.0.1 --port 4173`,
    url: 'http://127.0.0.1:4173/@vite/client',
    cwd: root,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
