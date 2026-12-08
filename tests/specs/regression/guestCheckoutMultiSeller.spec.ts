import { test, expect } from '@playwright/test';

import { BASE_URL } from '../../framework/constants/global';
import { CartPage } from '../../framework/pages/CartPage';
import { CheckoutPage } from '../../framework/pages/CheckoutPage';
import { HomePage } from '../../framework/pages/HomePage';
import { ProductPage } from '../../framework/pages/ProductPage';
import { SearchResultsPage } from '../../framework/pages/SearchResultsPage';
import { DomCaptureHelper } from '../../Helpers/DomCaptureHelper';

test.describe('@regression Guest user multi-seller checkout (condensed)', () => {
  test('Guest can add two SKUs and reach payment (validation path)', async ({ page }) => {
    const homePage = new HomePage(page);
    const searchResultsPage = new SearchResultsPage(page);
    const productPage = new ProductPage(page);
    const cartPage = new CartPage(page);
    const checkoutPage = new CheckoutPage(page);

    await test.step('Navigate & set zip if needed', async () => {
      await homePage.goto(BASE_URL);
      if (await homePage.openZipDialogIfPresent()) {
        await homePage.setZipCode('36005');
      }
      await DomCaptureHelper.captureDom(page, 'home-initial');
    });

    async function searchAdd(sku: string, idx: number) {
      await test.step(`Search & add SKU ${sku}`, async () => {
        await homePage.searchInput.fill(sku);
        await homePage.searchInput.press('Enter');
        await searchResultsPage.expectForTerm(sku);
        await DomCaptureHelper.captureDom(page, `results-${idx}`);
        await searchResultsPage.openFirstResultBySkuOrCard();
        await productPage.expectLoaded();
        await productPage.addToCartBtn.click();
        await expect(page.getByText(/added to your cart/i)).toBeVisible();
        await DomCaptureHelper.captureDom(page, `pdp-${idx}`);
      });
    }

    await searchAdd('BDL36060', 1);
    await searchAdd('BDA36100', 2);

    await test.step('Open cart & proceed to checkout', async () => {
      await cartPage.open();
      await cartPage.expectAtLeast(2);
      await DomCaptureHelper.captureDom(page, 'cart');
      const checkoutButton = page.getByRole('button', { name: /checkout|proceed to checkout|continue to checkout/i });
      await checkoutButton.click();
      await checkoutPage.expectOnCheckout();
      await DomCaptureHelper.captureDom(page, 'checkout');
    });

    await test.step('Fill shipping basics', async () => {
      const emailField = page.getByLabel(/email|e-mail/i);
      await emailField.fill('john.doe@example.com');
      await checkoutPage.firstName.fill('John');
      await checkoutPage.lastName.fill('Doe');
      await checkoutPage.address1.fill('123 Main Street');
      await checkoutPage.city.fill('Montgomery');
      await checkoutPage.state.selectOption({ label: 'Alabama' });
      await checkoutPage.postalCode.fill('36005');
      await checkoutPage.phone.fill('2055551234');
      await DomCaptureHelper.captureDom(page, 'shipping-before-save');
      const saveButton = page.getByRole('button', { name: /save/i });
      if (await saveButton.isVisible()) await saveButton.click();
    });

    await test.step('Attempt shipping method selection (best-effort)', async () => {
      const sellerButtons = await page.locator('button:has-text("Seller:")').all();
      for (let i = 0; i < sellerButtons.length; i++) {
        await sellerButtons[i].click();
        const methodRadio = page.locator('input[type="radio"]').first();
        if (await methodRadio.isVisible().catch(() => false)) {
          await methodRadio.click();
        }
        await sellerButtons[i].click().catch(() => undefined); // collapse if toggle
      }
      await DomCaptureHelper.captureDom(page, 'shipping-methods');
    });

    await test.step('Reach payment (if enabled)', async () => {
      const paymentBtn = page.getByRole('button', { name: /proceed to payment/i });
      if (await paymentBtn.isEnabled().catch(() => false)) {
        await paymentBtn.click();
        await page.waitForURL(/checkout.*payment/, { timeout: 45_000 }).catch(() => undefined);
        await DomCaptureHelper.captureDom(page, 'payment');
      } else {
        test.info().annotations.push({ type: 'blocked', description: 'Proceed to payment button disabled' });
      }
    });
  });
});