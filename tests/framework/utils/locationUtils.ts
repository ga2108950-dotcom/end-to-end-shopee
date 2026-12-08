import { Page } from '@playwright/test';

/**
 * Handles the "Specify your location" modal that may appear on various pages
 * This utility ensures zipcode is set for successful checkout flows
 */
export class LocationUtils {
  /**
   * Handles location modal if present by setting a default zipcode
   * @param page - Playwright page object
   * @param zipcode - Zipcode to set (defaults to '36005')
   */
  static async handleLocationModal(page: Page, zipcode: string = '36005') {
    try {
      console.log(`[DEBUG] handleLocationModal: Looking for location modal with zipcode: ${zipcode}`);
      
      // Look for various forms of the location modal - try multiple approaches
      const modalSelectors = [
        // Standard dialog role approach
        page.getByRole('dialog', { name: /Choose your delivery location|Specify your location|Set your location|Delivery location/i }),
        // Generic modal with location text
        page.locator('[role="dialog"]:has-text("Specify your location")'),
        page.locator('.modal:has-text("Specify your location")'),
        page.locator('[class*="modal"]:has-text("Specify your location")'),
        // Broader approach - any element containing location text and input
        page.locator(':has-text("Specify your location"):has(input)')
      ];

      for (let i = 0; i < modalSelectors.length; i++) {
        const modal = modalSelectors[i];
        const isModalVisible = await modal.isVisible({ timeout: 1000 }).catch(() => false);
        console.log(`[DEBUG] handleLocationModal: Modal selector ${i} visible = ${isModalVisible}`);

        if (isModalVisible) {
          console.log(`Location modal detected using selector ${i}, setting zipcode: ${zipcode}`);
          
          // Find the zipcode input field within this modal
          const inputSelectors = [
            modal.getByRole('textbox', { name: /Zipcode|zip code|postal code|zip/i }),
            modal.locator('input[name*="zip" i]'),
            modal.locator('input[placeholder*="zip" i]'),
            modal.locator('input[type="text"]').first()
          ];
          
          for (let j = 0; j < inputSelectors.length; j++) {
            const zipcodeInput = inputSelectors[j];
            const isInputVisible = await zipcodeInput.isVisible({ timeout: 1000 }).catch(() => false);
            console.log(`[DEBUG] handleLocationModal: Input selector ${j} visible = ${isInputVisible}`);
            
            if (isInputVisible) {
              await zipcodeInput.fill(zipcode);
              console.log(`[DEBUG] handleLocationModal: Filled zipcode input with: ${zipcode}`);
              
              // Find and click the submit button within this modal
              const buttonSelectors = [
                modal.getByRole('button', { name: /Save|Apply|Set Location|Update|Confirm|Submit/i }),
                modal.locator('button:has-text("Save")'),
                modal.locator('button:has-text("Apply")'),
                modal.locator('button[type="submit"]'),
                modal.locator('button').last()
              ];
              
              for (let k = 0; k < buttonSelectors.length; k++) {
                const submitButton = buttonSelectors[k];
                const isButtonVisible = await submitButton.isVisible({ timeout: 1000 }).catch(() => false);
                console.log(`[DEBUG] handleLocationModal: Button selector ${k} visible = ${isButtonVisible}`);
                
                if (isButtonVisible) {
                  await submitButton.click();
                  console.log(`[DEBUG] handleLocationModal: Clicked submit button using selector ${k}`);
                  
                  // Wait for modal to disappear
                  await modal.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {
                    console.warn('Location modal did not disappear within timeout');
                  });
                  
                  console.log('Location modal handled successfully');
                  return true;
                }
              }
            }
          }
        }
      }
      
      return false; // Modal was not present or could not be handled
    } catch (error) {
      console.warn('Error handling location modal:', error);
      return false;
    }
  }

  /**
   * Alternative method for handling location via header controls
   * Some pages may have location controls in the header instead of a modal
   */
  static async handleLocationHeader(page: Page, zipcode: string = '36005') {
    try {
      console.log(`[DEBUG] handleLocationHeader: Looking for header location controls`);
      
      // Look for location button in header
      const deliverToBtn = page.getByRole('button', { 
        name: /deliver to|zip code|location/i 
      });

      const isBtnVisible = await deliverToBtn.isVisible({ timeout: 2000 }).catch(() => false);
      console.log(`[DEBUG] handleLocationHeader: Deliver button visible = ${isBtnVisible}`);

      if (isBtnVisible) {
        console.log(`[DEBUG] handleLocationHeader: Clicking deliver to button`);
        // Use force click to bypass any modal overlays
        await deliverToBtn.click({ force: true });
        
        // After clicking, modal should appear
        return await this.handleLocationModal(page, zipcode);
      }
      
      return false;
    } catch (error) {
      console.warn('Error handling location header:', error);
      return false;
    }
  }

  /**
   * Comprehensive location handling that tries multiple approaches
   * Use this as the primary method for handling location/zipcode setup
   * This method is automatically called by the baseTest fixture but can also be called manually
   */
  static async ensureLocationSet(page: Page, zipcode: string = '36005') {
    try {
      // Lifecycle guard: abort early if page is closed or context disposed
      if (page.isClosed()) {
        console.log('[DEBUG] ensureLocationSet: page already closed, aborting');
        return;
      }
      // Early exit: header already shows desired zip code
      const headerZipIndicator = page.getByRole('button', { name: new RegExp(`deliver to.*${zipcode}`, 'i') });
      const hasExistingZip = await headerZipIndicator.isVisible({ timeout: 500 }).catch(() => false);
      
      if (hasExistingZip) {
        return;
      }

      // First try direct modal handling
      const modalHandled = await this.handleLocationModal(page, zipcode);
      
      if (!modalHandled) {
        // Try header-based approach
        const headerHandled = await this.handleLocationHeader(page, zipcode);
        
        if (!headerHandled) {
          console.log('No location modal or header controls found - continuing without location setup');
        }
      }
      
      // Brief wait for any location-related updates to settle
      // Final lifecycle check before waiting
      if (!page.isClosed()) {
        await page.waitForTimeout(500).catch(() => undefined);
      }
    } catch (error) {
      console.warn('Error in ensureLocationSet:', error);
      // Continue execution even if location setup fails
    }
  }

  /**
   * Force zipcode handling even if header already shows the desired zipcode
   * Useful for tests that need to explicitly verify modal behavior
   */
  static async forceLocationSetup(page: Page, zipcode: string = '36005') {
    try {
      if (page.isClosed()) {
        console.log('[DEBUG] forceLocationSetup: page already closed, aborting');
        return;
      }
      // Skip early exit check and force modal handling
      const modalHandled = await this.handleLocationModal(page, zipcode);
      
      if (!modalHandled) {
        // Try header-based approach
        const headerHandled = await this.handleLocationHeader(page, zipcode);
        
        if (!headerHandled) {
          console.log('No location modal or header controls found - continuing without location setup');
        }
      }
      
      // Brief wait for any location-related updates to settle
      if (!page.isClosed()) {
        await page.waitForTimeout(500).catch(() => undefined);
      }
    } catch (error) {
      console.warn('Error in forceLocationSetup:', error);
      // Continue execution even if location setup fails
    }
  }
}

export default LocationUtils;