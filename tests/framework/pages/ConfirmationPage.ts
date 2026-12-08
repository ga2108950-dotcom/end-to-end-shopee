import { Page, Locator, expect } from '@playwright/test';

export class ConfirmationPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly orderIdText: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: /order confirmation|thank you/i });
    this.orderIdText = page.getByText(/order id|order number/i);
  }

  async expectLoaded() {
    await expect(this.heading).toBeVisible({ timeout: 30_000 });
  }

  async getOrderId(): Promise<string | null> {
    const txt = await this.orderIdText.textContent().catch(() => null);
    if (!txt) return null;
  const m = txt.match(/(\b[A-Z0-9-]{6,}\b)/i);
    return m ? m[1] : null;
  }
}

export default ConfirmationPage;
