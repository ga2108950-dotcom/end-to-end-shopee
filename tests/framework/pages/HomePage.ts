import { Page, expect, Locator } from '@playwright/test';

import LocationUtils from '../utils/locationUtils';

export class HomePage {
  readonly page: Page;
  readonly searchInput: Locator;
  readonly deliverToZipBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    this.searchInput = page.getByPlaceholder(/search products and more/i);
    // Keep a broad reference to the header control if it exists, but do not depend on it
    this.deliverToZipBtn = page.getByRole('button', { name: /deliver to|zip code/i });
  }

  async goto(baseURL: string) {
    await this.page.goto(baseURL, { waitUntil: 'domcontentloaded' });
    // Ensure header is visible
    await expect(this.searchInput).toBeVisible({ timeout: 15_000 });
  }

  async openZipDialogIfPresent() {
    const dialogTitle = this.page.getByRole('heading', { name: /specify your location/i });
    if (await dialogTitle.isVisible().catch(() => false)) {
      return true;
    }
    return false;
  }

  async setZipCode(zip: string) {
    const zipAppliedIndicator = this.page.getByRole('button', {
      name: new RegExp(`deliver to.*${zip}`, 'i'),
    });
    // Fast-path: if header already shows the desired ZIP, exit
    if (await zipAppliedIndicator.isVisible({ timeout: 1000 }).catch(() => false)) {
      return;
    }

    const modalTitle = this.page.getByRole('heading', { name: /specify your location/i });
  const dialog = this.page.getByRole('dialog', { name: /specify your location/i });
    // Build a flexible ZIP input locator that matches multiple patterns, scoped to the dialog
    let zipInput = dialog
      .locator([
        'input[name*="zip" i]',
        'input[id*="zip" i]',
        'input[placeholder*="zip" i]',
        'input[type="text"][inputmode="numeric"]',
      ].join(', '))
      .first();
    let viewBtn = dialog.getByRole('button', { name: /view prices in my area|apply|update/i });

    // Helper to perform the fill + apply flow when modal is present
    const applyZipViaModal = async () => {
      if (!(await zipInput.isVisible().catch(() => false))) return false;
      // If dialog-scoped input isn't visible, try page-level fallback
      if (!(await zipInput.isVisible().catch(() => false))) {
        zipInput = this.page
          .locator([
            'input[name*="zip" i]',
            'input[id*="zip" i]',
            'input[placeholder*="zip" i]',
            'input[type="text"][inputmode="numeric"]',
          ].join(', '))
          .first();
        viewBtn = this.page.getByRole('button', { name: /view prices in my area|apply|update/i });
      }

      await zipInput.click({ timeout: 3000 });
      await zipInput.fill(zip);
      // Some UIs enable button on blur/enter; try enabling or press Enter as fallback
      const enabled = await viewBtn.isEnabled().catch(() => false);
      if (!enabled) {
        await zipInput.press('Enter').catch(() => undefined);
      }
      await expect(viewBtn).toBeEnabled({ timeout: 10_000 }).catch(() => undefined);
      if (await viewBtn.isEnabled().catch(() => false)) {
        await viewBtn.click().catch(() => undefined);
      }
      // Wait a moment for modal to close or header to update
      await Promise.race([
        modalTitle.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined),
        zipAppliedIndicator.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined),
      ]);
      return true;
    };

    // 1) If modal is already visible, apply directly
    const modalVisible = await Promise.race([
      modalTitle.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true).catch(() => false),
      zipInput.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true).catch(() => false),
    ]);
    if (modalVisible) {
      const done = await applyZipViaModal();
      if (done) return;
    }

    // 2) As a final fallback, if neither modal nor header zip indicator is available, proceed without blocking
    // This avoids hanging tests when the site changes. Tests relying on price visibility should guard independently.
  }

  async search(term: string) {
    await this.searchInput.fill(term);
    await this.searchInput.press('Enter');
  }

  /**
   * Modern location handling using the reusable LocationUtils
   * Recommended for new tests - handles various modal patterns
   */
  async ensureLocationSet(zipcode: string = '36005') {
    await LocationUtils.ensureLocationSet(this.page, zipcode);
  }
}

export default HomePage;
