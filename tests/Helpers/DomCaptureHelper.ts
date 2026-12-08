import * as fs from 'fs';
import * as path from 'path';

import { Page } from '@playwright/test';

/**
 * Helper class to capture DOM for better locator strategies
 */
export class DomCaptureHelper {
  /**
   * Captures the current DOM and saves it to a file
   * @param page - Playwright page object
   * @param fileName - Name of the file to save the DOM
   */
  static async captureDom(page: Page, fileName: string): Promise<void> {
    // Get the HTML content
    const html = await page.content();
    
    // Ensure directory exists
    const dirPath = path.join(process.cwd(), 'tests', 'helpers', 'dom-captures');
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    
    // Save the HTML content
    const filePath = path.join(dirPath, `${fileName}.html`);
    fs.writeFileSync(filePath, html);
    
    console.log(`DOM captured and saved to: ${filePath}`);
  }
  
  /**
   * Analyzes DOM elements by extracting all attributes
   * @param page - Playwright page object
   * @param selector - Selector to identify element
   * @returns Object with all attributes
   */
  static async analyzeElement(page: Page, selector: string): Promise<Record<string, string>> {
    return await page.evaluate((sel) => {
      const element = document.querySelector(sel);
      if (!element) return {};
      
      const attributes: Record<string, string> = {};
      for (const attr of Array.from(element.attributes)) {
        attributes[attr.name] = attr.value;
      }
      return attributes;
    }, selector);
  }
  
  /**
   * Finds the best locator strategy for an element
   * @param page - Playwright page object
   * @param element - Element description for logging
   * @param selector - CSS selector to identify element
   * @returns Best locator strategy string
   */
  static async findBestLocator(page: Page, element: string, selector: string): Promise<string> {
    const attributes = await this.analyzeElement(page, selector);
    
    // Check for id attribute first
    if (attributes.id) {
      return `#${attributes.id}`;
    }
    
    // Check for data attributes
    const dataAttributes = Object.entries(attributes).filter(([key]) => key.startsWith('data-'));
    if (dataAttributes.length > 0) {
      const [key, value] = dataAttributes[0];
      return `[${key}="${value}"]`;
    }
    
    // Use original selector as fallback
    return selector;
  }
  
  /**
   * Logs all available attributes for an element
   * @param page - Playwright page object
   * @param element - Element description for logging
   * @param selector - CSS selector to identify element
   */
  static async logElementAttributes(page: Page, element: string, selector: string): Promise<void> {
    const attributes = await this.analyzeElement(page, selector);
    console.log(`\n== Attributes for ${element} ==`);
    console.log(JSON.stringify(attributes, null, 2));
    console.log('====================\n');
  }
}