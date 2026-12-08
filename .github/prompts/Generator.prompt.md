---
description: This prompt is responsible for generating a Playwright test case from the element-attributes-log.json file.
model: GPT-4.1 (copilot)
name: Playwright Test Case Generation Prompt
tools: ['vscode', 'launch', 'edit', 'read', 'search', 'web', 'shell', 'microsoft/playwright-mcp/*', 'agents', 'memory']
argument-hint: Generate a Playwright test case from the element-attributes-log.json file.
agent: Generator
---

# Playwright Test Case Generation

This prompt is responsible for generating a Playwright test case from the `element-attributes-log.json` file.




## Instructions

1.  **Read the Log File**: Read the `helpers/element-attributes-log.json` file.
2.  **Understand the Interactions**: The `interactions` array contains the sequence of user actions. Each object in the array represents a step.
3.  **Generate Locators**: For each step, generate the most robust Playwright locator possible based on the available attributes. The preferred order is:
    *   `id` (if unique and stable).
    *   `data-testid`
    *   CSS selector (if specific enough)
    *   `getByRole` with a name/label
    *   `getByText` (as a fallback)
    *   **For guided search results, you MUST use a `getByText` locator that matches the product ID to click on the correct item (e.g., `await page.getByText('PRODUCT_ID').click()`).**

## Critical Rules for Stable Test Scripts

**These rules are not optional. Failure to follow them will result in unstable tests that fail unexpectedly. You MUST adhere to these instructions to ensure the reliability of the generated code.**

1.  **NO DYNAMIC ATTRIBUTES**: You are **strictly forbidden** from using dynamically generated CSS class names or IDs in locators (e.g., `_btn_1t9m9_1`, `_input_zpwse_1`, `Field-cvcInput-123`). These are a primary cause of test failures.
    *   **INSTEAD**: Prioritize user-facing attributes and text. Use `getByRole` with an accessible name, `getByText` for visible text, a stable `id`, or a `data-testid`. For example, instead of `button._btn_1t9m9_1`, you **MUST** use a locator like `page.getByRole('button', { name: 'Place Order' })` or `page.getByText('Place Order')`. If an element's `textContent` is available in the log, it is a strong candidate for a `getByText` or `getByRole` locator.

2.  **HANDLE IDs WITH SPACES**: If an element's `id` contains spaces, you **MUST** use an attribute selector (e.g., `[id="product cart button"]`). Do not use a CSS ID selector (`#`), as it will not work.


3.  **USE `getByText` FOR GUIDED SEARCH**: For guided search results, you **MUST** use a `getByText` locator that matches the product ID to ensure the correct item is selected.

4.  **Generate Code**: Create a new Playwright test file in the `tests/` directory. The file should follow the standard test structure.
5.  **Coding Standards & Project Structure**:
  *   Use async/await for all Playwright operations.
  *   Use the `expect` library for assertions.
  *   **Follow the Page Object Model (POM):**
    - Store all locators in the `tests/framework/locators/` folder as separate files or modules.
    - Store all page interaction logic in the `tests/framework/pages/` folder, with each page as a separate class/module.
    - Store test specifications in the `tests/specs/regression` or `tests/specs/sanity` folders.
  *   **Test data must be read from the existing JSON files in the `test-data/` folder. Do not create new test data files.**
  
 
  *   Add comments to explain complex steps.
  *   Ensure all generated code strictly follows the existing folder structure and separation of concerns.

## Example Interaction from Log

```json
{
      "step": "Enter Zip Code",
      "action": "type",
      "element": "textbox \"zipCode\"",
      "value": "36005",
      "attributes": {
        "placeholder": "Please enter your zip code",
        "class": "_input_zpwse_1",
        "aria-required": "false",
        "id": "zipCode",
        "aria-label": "zipCode",
        "type": "text",
        "value": "",
        "name": "pincode"
      }
}
```

## Corresponding Generated Code

```typescript
// Step 1: Fill zipcode
await page.locator('#zipCode').fill('36005');
```

## Task

Read the `element-attributes-log.json` and generate a complete test script.
