import { defineConfig, devices } from '@playwright/test';

// Minimal config for VS Code extension troubleshooting.
// Strips custom env loading, reporters, and ignores to reduce surface area.
export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts$/,
  use: {
    baseURL: process.env.BASE_URL || 'https://ecommerce-us-ppr.se.com/pro/us/en',
    trace: 'off'
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } }
  ]
});
