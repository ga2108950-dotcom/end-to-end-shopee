import { test as base } from '@playwright/test';

import { BASE_URL } from '../framework/constants/global';
import { CartPage } from '../framework/pages/CartPage';
import { CheckoutPage } from '../framework/pages/CheckoutPage';
import { ConfirmationPage } from '../framework/pages/ConfirmationPage';
import { HomePage } from '../framework/pages/HomePage';
import { ProductPage } from '../framework/pages/ProductPage';
import { SearchResultsPage } from '../framework/pages/SearchResultsPage';
import LocationUtils from '../framework/utils/locationUtils';

// Optional env controls
const AUTO_NAVIGATE = process.env.AUTO_NAVIGATE !== '0'; // Default enabled
const DEFAULT_ZIP = process.env.DEFAULT_ZIP || '36005';
const AUTO_LOCATION_ENABLED = process.env.DISABLE_AUTO_LOCATION === '1' ? false : true;

export type PagesFixture = {
  homePage: HomePage;
  productPage: ProductPage;
  searchResultsPage: SearchResultsPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  confirmationPage: ConfirmationPage;
};

export const test = base.extend<PagesFixture>({
  homePage: async ({ page }, use) => {
    const home = new HomePage(page);
    await use(home);
  },
  productPage: async ({ page }, use) => {
    await use(new ProductPage(page));
  },
  searchResultsPage: async ({ page }, use) => {
    await use(new SearchResultsPage(page));
  },
  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },
  checkoutPage: async ({ page }, use) => {
    await use(new CheckoutPage(page));
  },
  confirmationPage: async ({ page }, use) => {
    await use(new ConfirmationPage(page));
  },
});

// Hook: before each test navigate to baseURL and handle zipcode modal automatically
test.beforeEach(async ({ page }) => {
  const autoNavigate = AUTO_NAVIGATE;
  if (autoNavigate) {
    const isErrorUrl = (url: string) => url.startsWith('chrome-error://');
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        if (isErrorUrl(page.url())) throw new Error('Error page after relative navigation');
        break;
      } catch (relErr) {
        try {
          await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
          if (!isErrorUrl(page.url())) break;
        } catch (absErr) {
          if (attempt === 2) console.warn(`Navigation attempts failed: rel=${relErr} abs=${absErr}`);
        }
      }
    }
    if (AUTO_LOCATION_ENABLED) {
      console.log('[DEBUG] baseTest: Attempting initial zipcode handling after navigation');
      await LocationUtils.ensureLocationSet(page, DEFAULT_ZIP);
    }
  }

  if (AUTO_LOCATION_ENABLED) {
    const originalGoto = page.goto.bind(page);
    page.goto = (async (...args: Parameters<typeof originalGoto>) => {
      console.log(`[DEBUG] baseTest: page.goto called with URL: ${args[0]}`);
      const response = await originalGoto(...args);
      await LocationUtils.ensureLocationSet(page, DEFAULT_ZIP);
      return response;
    }) as typeof page.goto;

    page.on('framenavigated', async (frame) => {
      if (frame === page.mainFrame()) {
        LocationUtils.ensureLocationSet(page, DEFAULT_ZIP).catch(() => undefined);
      }
    });
  } else {
    console.log('[INFO] Auto location handling disabled via DISABLE_AUTO_LOCATION=1');
  }
});

export { expect } from '@playwright/test';
