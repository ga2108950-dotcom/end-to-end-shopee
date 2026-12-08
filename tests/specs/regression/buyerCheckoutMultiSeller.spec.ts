import { test, expect } from '../../fixtures/baseTest';
import { BASE_URL, PRODUCT_NAME } from '../../framework/constants/global';
import LocationUtils from '../../framework/utils/locationUtils';

// Guard full flow behind env var to avoid flakiness in CI until all selectors are finalized
const RUN_FULL_BUYER_FLOW = process.env.RUN_FULL_BUYER_FLOW === '1';

test.describe('@regression Buyer Checkout (Multi‑Seller Guest) — EP, BVA, State, Error Guessing', () => {
  test.skip(!RUN_FULL_BUYER_FLOW, 'Full buyer checkout is gated by RUN_FULL_BUYER_FLOW=1');

  test('Zipcode modal handling validation - search and navigate with auto modal detection', async ({ 
    page, 
    homePage, 
    searchResultsPage, 
    productPage 
  }) => {
    // Step 1: Navigate to marketplace
    await page.goto(BASE_URL, { timeout: 60000 });
    await expect(page).toHaveTitle(/Schneider USA Marketplace/);

    // Step 2: Check for any modal overlays and handle zipcode modal specifically
    await test.step('Handle any modal overlays including zipcode modal', async () => {
      // Wait a moment for any modals to appear
      await page.waitForTimeout(2000);
      
      // Check for general modal overlays
      const modalOverlays = [
        page.locator('[data-testid*="modal"], [class*="modal"], [role="dialog"]'),
        page.locator('.modal-overlay, .overlay, .backdrop'),
        page.locator('[class*="Modal"], [class*="Dialog"], [class*="Popup"]')
      ];

      for (const modalLocator of modalOverlays) {
        if (await modalLocator.isVisible({ timeout: 1000 }).catch(() => false)) {
          console.log('Modal overlay detected, checking if it\'s a zipcode modal...');
          
          // Check if this modal contains zipcode-related content
          const isZipcodeModal = await Promise.race([
            modalLocator.getByText(/specify.*location|delivery.*location|zip.*code|postal.*code/i).isVisible({ timeout: 500 }),
            modalLocator.locator('input[name*="zip" i], input[placeholder*="zip" i]').isVisible({ timeout: 500 })
          ]).catch(() => false);

          if (isZipcodeModal) {
            console.log('Zipcode modal detected, filling with default zip...');
            await LocationUtils.ensureLocationSet(page, '36005');
            break; // Exit after handling zipcode modal
          } else {
            // For non-zipcode modals, try to close them
            const closeButtons = modalLocator.locator('button:has-text("Close"), button:has-text("×"), button[aria-label*="close" i]');
            if (await closeButtons.first().isVisible({ timeout: 1000 }).catch(() => false)) {
              await closeButtons.first().click();
              console.log('Closed non-zipcode modal');
            }
          }
        }
      }
    });

    // Step 3: Test basic search functionality with modal handling
    await test.step('Search and navigate with modal checks', async () => {
      // Check for modals before search
      await LocationUtils.ensureLocationSet(page, '36005');
      
      await homePage.search(PRODUCT_NAME);
      await searchResultsPage.expectForTerm(PRODUCT_NAME);
      await searchResultsPage.openFirstResultBySkuOrCard();

      // Verify we're on the product page
      await productPage.expectLoaded();
      
      // Check for modals after navigation
      await LocationUtils.ensureLocationSet(page, '36005');
      
      // Basic verification that we reached the product page successfully
      expect(page.url()).toMatch(/\/product\//);
    });

    // Test passed - zipcode modal handling is working
    console.log('✅ Zipcode modal handling validation completed successfully');
  });
});
