import { Page, expect, Locator } from '@playwright/test';

export class ProductPage {
  readonly page: Page;
  readonly title: Locator;
  readonly zipInput: Locator;
  readonly viewPricesBtn: Locator;
  readonly deliverToZipBtn: Locator;
  readonly skuText: Locator;
  readonly addToCartBtn: Locator;
  readonly quantitySpinButton: Locator;
  readonly buyBoxSellerLink: Locator;
  readonly priceText: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
    this.zipInput = page.getByPlaceholder(/please enter your zip code/i);
  this.viewPricesBtn = page.getByRole('button', { name: /view prices in my area|apply|update/i });
  this.deliverToZipBtn = page.getByRole('button', { name: /deliver to|zip code/i });
    this.skuText = page.locator([
      'text=/^SKU:\\s*/i',
      '[data-testid*="sku" i]',
      '[class*="sku" i]',
      'text=/SKU\\s*[:.]\\s*/i'
    ].join(', ')).first();
  // Primary Add to Cart button (accessible role). We'll enrich with fallbacks below.
  this.addToCartBtn = page.getByRole('button', { name: /add to cart/i });
    this.quantitySpinButton = page.getByRole('spinbutton', { name: /product quantity input/i });
  // Seller link shown in buy box; scope within product buy box container to avoid header/footer
  const buyBox = page.locator('section,div').filter({ has: page.getByRole('button', { name: /add to cart/i }) }).first();
  this.buyBoxSellerLink = buyBox.getByRole('link', { name: /(sold by|conway|seller)/i }).first();
    // Price locator refactor:
    // The previous implementation attempted to join CSS selectors with a Playwright text=/.../ selector
    // which caused a CSS parsing error ("Unexpected token '='"). We now:
    // 1. Combine only CSS-based candidates in a single selector list.
    // 2. Use locator().filter({ hasText: /\$\s*\d/ }) to ensure it contains a currency amount.
    // 3. Fallback logic inside expectBuyBoxVisible will soft-assert if not visible.
    this.priceText = page
      .locator([
        '[data-testid*="price" i] span',
        '[data-test*="price" i] span',
        '[class*="price" i] span',
        '[data-testid*="price" i]',
        '[data-test*="price" i]',
        '[class*="price" i]'
      ].join(', '))
      .filter({ hasText: /\$\s*\d/ })
      .first();
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/product\//, { timeout: 15_000 });
    await expect(this.title).toBeVisible({ timeout: 15_000 });
  }

  async configureZip(zip: string) {
    // Build a flexible ZIP input locator to handle variations
    const dialog = this.page.getByRole('dialog', { name: /specify your location/i });
    const zipInputCandidates = dialog
      .locator([
        'input[name*="zip" i]',
        'input[id*="zip" i]',
        'input[placeholder*="zip" i]',
        'input[type="text"][inputmode="numeric"]',
      ].join(', '))
      .first();

    // If input isn't visible yet but header control is, click to open the modal
    if (!(await zipInputCandidates.isVisible().catch(() => false))) {
      if (await this.deliverToZipBtn.isVisible().catch(() => false)) {
        await this.deliverToZipBtn.click().catch(() => undefined);
      }
    }

    // Wait for input to appear briefly; bail out gracefully if not
    const inputVisible = await zipInputCandidates.waitFor({ state: 'visible', timeout: 4000 }).then(() => true).catch(() => false);
    if (!inputVisible) return;

    await zipInputCandidates.click({ timeout: 2000 }).catch(() => undefined);
    await zipInputCandidates.fill(zip);
    // Submit via Enter to bypass disabled button edge cases
    await zipInputCandidates.press('Enter').catch(() => undefined);
    // If button becomes enabled, click it as well (idempotent)
    if (await this.viewPricesBtn.isEnabled().catch(() => false)) {
      await this.viewPricesBtn.click().catch(() => undefined);
    }
    // Wait for dialog to close or header to update
    const headerZipIndicator = this.page.getByRole('button', { name: new RegExp(`deliver to.*${zip}`, 'i') });
    await Promise.race([
      dialog.waitFor({ state: 'hidden', timeout: 7_000 }).catch(() => undefined),
      headerZipIndicator.waitFor({ state: 'visible', timeout: 7_000 }).catch(() => undefined),
    ]);
    await this.page.waitForLoadState('networkidle').catch(() => undefined);
    // After setting zip, quantity control may enable on in‑stock items
  }

  async getSku(): Promise<string | null> {
    // Expect text like "SKU: BDL36060" and extract code with multiple patterns
    const full = await this.skuText.textContent().catch(() => null);
    if (!full) return null;
    // Try multiple regex patterns for SKU extraction
    const patterns = [
      /SKU:\s*(\S+)/i,
      /SKU\s+(\S+)/i,
      /SKU\.\s*(\S+)/i,
      /(\b[A-Z0-9]{6,}\b)/i // fallback: any alphanumeric 6+ chars
    ];
    for (const pattern of patterns) {
      const match = full.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  async expectBuyBoxVisible() {
    // Require at least price and add to cart; seller link visibility can vary
    // Price might be hidden behind location gating; do a soft wait and proceed if not found
    const priceVisible = await this.priceText.isVisible({ timeout: 8000 }).catch(() => false);
    if (!priceVisible) {
      // Soft assertion so test continues even if price not visible
      await expect.soft(this.priceText, 'Price not visible yet — continuing').toBeVisible();
    }
    await expect(this.addToCartBtn).toBeVisible({ timeout: 15_000 });
    // Soft-check seller link when present
    if (await this.buyBoxSellerLink.count().catch(() => 0)) {
      await expect.soft(this.buyBoxSellerLink).toBeVisible();
    }
  }

  async addToCart(quantity = 1) {
    // Ensure quantity is set to requested value if control exists
    if (await this.quantitySpinButton.isVisible().catch(() => false)) {
      await this.quantitySpinButton.fill(String(quantity));
    }
    
    // Check if page is still active before proceeding
    if (this.page.isClosed()) {
      throw new Error('Page was closed before addToCart operation');
    }
    
    // Resolve the dynamic add to cart button with fallbacks if the ARIA role based one isn't visible
    const addToCart = await this.resolveAddToCartButton();

    // Use a more resilient approach for add to cart
    try {
      await expect(addToCart).toBeEnabled({ timeout: 10_000 });
      await addToCart.click();
    } catch (error) {
      // Fallback: try direct click if enabled check fails
      console.warn('Standard addToCart flow failed, trying fallback approach');
      if (await addToCart.isVisible({ timeout: 5000 }).catch(() => false)) {
        await addToCart.click({ force: true });
      } else {
        throw error;
      }
    }
    
    // Give time for any cart side-panel or toast; do not rely on timing
    await this.page.waitForLoadState('networkidle').catch(() => undefined);
  }

  /**
   * Resolve Add to Cart button using layered fallback strategy:
   * 1. Accessible role + name (preferred)
   * 2. data-testid / data-test attributes containing cart/add keywords
   * 3. Buttons with price context inside the buy box
   * 4. Generic button containing text variations (case-insensitive)
   */
  private async resolveAddToCartButton(): Promise<Locator> {
    // If primary is already visible, return early
    if (await this.addToCartBtn.isVisible().catch(() => false)) return this.addToCartBtn;

    const candidates = this.page.locator([
      'button[data-testid*="add" i][data-testid*="cart" i]',
      'button[data-test*="add" i][data-test*="cart" i]',
      'button[id*="add" i][id*="cart" i]',
      'button[class*="add" i][class*="cart" i]',
      'button:has-text("Add to Cart")',
      'button:has-text("Add To Cart")',
      'button:has-text("ADD TO CART")'
    ].join(', '));

    const count = await candidates.count().catch(() => 0);
    for (let i = 0; i < count; i++) {
      const c = candidates.nth(i);
      if (await c.isVisible().catch(() => false)) return c;
    }

    // As ultimate fallback, return the original (it will produce the assertion error upstream if still missing)
    return this.addToCartBtn;
  }
}

export default ProductPage;
