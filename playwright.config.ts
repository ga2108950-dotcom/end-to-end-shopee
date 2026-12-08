import * as fs from 'fs';
import * as path from 'path';

import { defineConfig, devices } from '@playwright/test';

// Lightweight .env loader (no external dependency)
function loadEnv(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  for (const raw of fs.readFileSync(filePath, 'utf-8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (key && !(key in process.env)) process.env[key] = value;
  }
}

// Load test-level env first, then root env
loadEnv(path.resolve(__dirname, 'tests', '.env'));
loadEnv(path.resolve(__dirname, '.env'));

const isCI = !!process.env.CI;
const BASE_URL = process.env.BASE_URL || 'https://ecommerce-us-ppr.se.com/pro/us/en';

export default defineConfig({
  // Broaden to entire tests folder so the VS Code Playwright extension has a simpler root to scan.
  testDir: './tests',
  // Explicit patterns help some tooling (and humans) understand intent.
  testMatch: /.*\.spec\.ts$/,
  testIgnore: [
    '**/fixtures/**',
    '**/framework/**',
    '**/helpers/**',
    '**/utils/**'
  ],
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['allure-playwright'],
    ['json', { outputFile: 'playwright-report/results.json' }]
  ],
  timeout: 60_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: isCI ? 'retain-on-failure' : 'off',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: (isCI
    ? [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } }
      ]
    : [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } }
      ]
  )
});
