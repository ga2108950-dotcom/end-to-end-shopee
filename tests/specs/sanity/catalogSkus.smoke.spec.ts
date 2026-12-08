import { test, expect } from '@playwright/test';

import HomePage from '../../framework/pages/HomePage';
import ProductPage from '../../framework/pages/ProductPage';
import SearchResultsPage from '../../framework/pages/SearchResultsPage';

// From prompt special instructions
const MARKETPLACE_URL = 'https://ecommerce-us-ppr.se.com/pro/us/en';
const ZIP = '36005';
const SKUS = ['BDL36060', 'BDL36040', 'BDL36020', 'BDL36015', 'BDA36100', 'BJA36100'];

test.describe('@smoke Catalog SKU PDP smoke — zip modal + selectors', () => {
  test('Open PDPs for provided SKUs and validate buy box', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const home = new HomePage(page);
    await home.goto(MARKETPLACE_URL);

    // Set zipcode via modal/header
    await home.setZipCode(ZIP);

    for (const sku of SKUS) {
      // Search SKU and open first result
      await home.search(sku);
      const results = new SearchResultsPage(page);
      await results.expectForTerm(sku);
      await results.openFirstResultBySkuOrCard();

  const pdp = new ProductPage(page);
  await pdp.expectLoaded();
  // If PDP still shows ZIP modal/input, configure it here as a fallback
  await pdp.configureZip(ZIP);
      await pdp.expectBuyBoxVisible();
      // Extract and soft check SKU if present on PDP
  const pdpSku = await pdp.getSku();
  const screenshot = await page.screenshot({ fullPage: true });
  await testInfo.attach(`pdp-${sku}.png`, { body: screenshot, contentType: 'image/png' });
      if (pdpSku) {
        await expect.soft(pdpSku).toMatch(new RegExp(sku, 'i'));
      }

      // Navigate back to home for next SKU
      await page.goto(MARKETPLACE_URL, { waitUntil: 'domcontentloaded' });
    }
  });
});
