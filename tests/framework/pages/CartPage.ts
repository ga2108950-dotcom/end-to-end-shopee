import { Page, Locator, expect } from '@playwright/test';

export class CartPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly lineItems: Locator;
  readonly subtotalText: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: /your cart|cart/i });
    this.lineItems = page.locator('[data-testid="cart-line-item"], [data-test="cart-line-item"], li:has([role="heading"])');
    this.subtotalText = page.getByText(/subtotal/i);
  }

  async open() {
    // Use header cart link via accessible name
    await this.page.getByRole('link', { name: /cart/i }).click();
    await expect(this.heading).toBeVisible({ timeout: 15_000 });
  }

  async expectAtLeast(count: number) {
    await expect(this.lineItems).toHaveCount(count, { timeout: 15_000 });
  }
}

export default CartPage;
