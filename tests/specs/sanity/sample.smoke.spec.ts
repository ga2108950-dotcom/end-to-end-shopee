import { test, expect } from '@playwright/test';

// Simple tagged test. Filter using native Playwright CLI:
//   pnpm test --grep @smoke
//   pnpm test --grep "@smoke|@api" --grep-invert @wip

test('@smoke sample homepage assertion', async ({ page }) => {
  await page.goto('/');
  // Basic assertion placeholder; adapt to real app once baseURL is configured.
  await expect(page).toHaveTitle(/./);
});
