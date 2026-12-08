import { Page, Locator, expect } from '@playwright/test';

import LocationUtils from '../utils/locationUtils';

export class CheckoutPage {
  readonly page: Page;
  // Shipping address fields
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly address1: Locator;
  readonly address2: Locator;
  readonly city: Locator;
  readonly state: Locator;
  readonly postalCode: Locator;
  readonly country: Locator;
  readonly phone: Locator;
  readonly continueToSummaryBtn: Locator;

  // Payment fields (generic names; adapt as needed)
  readonly cardNumber: Locator;
  readonly expiryMonth: Locator;
  readonly expiryYear: Locator;
  readonly cvv: Locator;
  readonly nameOnCard: Locator;
  readonly payBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    // Prefer role/label based
    this.firstName = page.getByLabel(/first name/i);
    this.lastName = page.getByLabel(/last name/i);
    this.address1 = page.getByLabel(/address line 1/i);
    this.address2 = page.getByLabel(/address line 2/i).or(page.getByLabel(/apt|suite|unit/i));
    this.city = page.getByLabel(/city/i);
    this.state = page.getByLabel(/state|province|region/i);
    this.postalCode = page.getByLabel(/postal|zip/i);
    this.country = page.getByLabel(/country/i);
    this.phone = page.getByLabel(/phone/i);
    this.continueToSummaryBtn = page.getByRole('button', { name: /continue|next|review order/i });

    this.cardNumber = page.getByLabel(/card number/i);
    this.expiryMonth = page.getByLabel(/expiry month|mm/i);
    this.expiryYear = page.getByLabel(/expiry year|yyyy/i);
    this.cvv = page.getByLabel(/cvv|cvc|security code/i);
    this.nameOnCard = page.getByLabel(/name on card|cardholder/i);
    this.payBtn = page.getByRole('button', { name: /pay|place order|submit payment/i });
  }

  async expectOnCheckout() {
    await expect(this.continueToSummaryBtn).toBeVisible({ timeout: 20_000 });
  }

  /**
   * Ensure location is set during checkout process
   * Critical for successful checkout completion
   */
  async ensureLocationSet(zipcode: string = '36005') {
    await LocationUtils.ensureLocationSet(this.page, zipcode);
  }
}

export default CheckoutPage;
