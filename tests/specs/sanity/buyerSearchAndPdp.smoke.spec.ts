import { test, expect } from '../../fixtures/baseTest';
import { BASE_URL, PRODUCT_NAME } from '../../framework/constants/global';

test.describe('@smoke Buyer — search and PDP zip flow (smoke)', () => {
  test('Search valid SKU → open PDP → set zip; Negative search shows no results', async ({ page, homePage, searchResultsPage, productPage }) => {
    // Navigate explicitly (fixture may already have, but ensure deterministic)
    await page.goto(BASE_URL);

    // Positive search using PRODUCT_NAME constant
    await homePage.search(PRODUCT_NAME);
    await searchResultsPage.expectForTerm(PRODUCT_NAME);
    await searchResultsPage.openFirstResultBySkuOrCard();

    // PDP validation and zip setup
    await productPage.expectLoaded();
    await productPage.configureZip('55052');

    // Navigate back to home for negative search
    await page.goto(BASE_URL);
    await homePage.search('ZZZ-NO-RESULTS');
    await searchResultsPage.expectForTerm('ZZZ-NO-RESULTS');
    await searchResultsPage.expectNoResultsUI();

    // Basic assertion that we are still on search page
    await expect(page).toHaveURL(/\/search\?q=ZZZ-NO-RESULTS/);
  });
});
