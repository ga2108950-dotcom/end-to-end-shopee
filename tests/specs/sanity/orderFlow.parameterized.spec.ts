

import { test, expect } from '@playwright/test';

import {
  BASE_URL,
  DELIVERY_METHODS,
  STRIPE_TEST_CARD,
  CHECKOUT_TERMS,
  ORDER_CONFIRMATION_TEXT
} from '../../framework/constants/global';
import CartPage from '../../framework/pages/CartPage';
import ConfirmationPage from '../../framework/pages/ConfirmationPage';

test.describe('@regression AP-1 Order Flow - Multi-Seller Cart Checkout', () => {
  test('Buyer completes checkout with multiple sellers', async ({ page }) => {
  const cart = new CartPage(page);
  const confirmation = new ConfirmationPage(page);

    // 1. Go to cart page
    await page.goto(`${BASE_URL}/cart`);
    await cart.expectAtLeast(1);

    // 2. Proceed to checkout
    await page.getByRole('button', { name: /checkout/i }).click();

    // 3. Fill shipping address if needed
    // (Assume address is pre-filled, otherwise use checkout fields and testData.address)

    // 4. Select delivery method for each seller
    for (const method of DELIVERY_METHODS) {
      await page.getByRole('radio', { name: method }).check();
    }

    // 5. Proceed to payment
    await page.getByRole('button', { name: /proceed to payment/i }).click();
    await expect(page).toHaveURL(/#payment/);

    // 6. Fill payment details
    await page.getByRole('textbox', { name: /card holder name/i }).fill(STRIPE_TEST_CARD.holder);
    const stripeFrame = page.frameLocator('iframe').first();
    await stripeFrame.getByRole('textbox', { name: /card number/ }).fill(STRIPE_TEST_CARD.number);
    await stripeFrame.getByRole('textbox', { name: /expiration date/ }).fill(STRIPE_TEST_CARD.expiry);
    await stripeFrame.getByRole('textbox', { name: /security code/ }).fill(STRIPE_TEST_CARD.cvc);

    // 7. Accept terms
    await page.getByRole('checkbox', { name: CHECKOUT_TERMS.seTerms }).check();
    await page.getByRole('checkbox', { name: CHECKOUT_TERMS.saleTerms }).check();

    // 8. Place order
    await page.getByRole('button', { name: /place order/i }).click();

    // 9. Assert order confirmation
    await confirmation.expectLoaded();
    const orderId = await confirmation.getOrderId();
    expect(orderId).not.toBeNull();
    await expect(page.locator(`text=${ORDER_CONFIRMATION_TEXT}`)).toBeVisible();
  });
});
