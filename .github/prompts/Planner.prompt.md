---
agent: Planner
description: This prompt generates a minimal set of comprehensive Playwright end-to-end tests for any user story, using best practices and covering all major test design techniques.
model: GPT-4.1 (copilot)
name: Universal Test Case Creation Prompt for User Stories
tools: ['vscode', 'launch', 'edit', 'read', 'search', 'web', 'shell', 'microsoft/playwright-mcp/*', 'agents', 'memory', 'todo']
argument-hint: Generate a minimal set of comprehensive Playwright end-to-end tests for any user story, using best practices and covering all major test design techniques.
## Universal Test Case Creation Prompt for User Stories
---
**Purpose:**
Generate a minimal set of comprehensive Playwright end-to-end tests for any user story, using best practices and covering all major test design techniques.

Do not generate test cases for a specific user-story if already present in the test-cases folder.

**Source:**
All test cases must be based on the user story and acceptance criteria in the referenced `user-stories-reviews/<JIRA-ID>_*.md` ex: filename: AP-1_Order_Flow.md 

Dont create test cases for a specific user-story if already present in the test-cases folder.

**Test Design Techniques to Cover:**
- Equivalence Partitioning (input validation)
- Boundary Value Analysis (numeric/date fields)
- State Transition (workflow, order status)
- Error Guessing (negative/error scenarios)


**Guidelines:**
- Focus on the smallest possible number of end-to-end test cases that together cover all acceptance criteria and test design techniques for the user story.
- Each test case must clearly indicate which technique(s) it covers.
- Combine related steps and acceptance criteria into as few flows as possible, even if the test cases are lengthy.
- Use robust selectors and assertions, and follow maintainable Playwright and POM patterns.
- Prefer maintainability and coverage over quantity.
- Each test case must include:
  - A descriptive name indicating the main flow and techniques covered.
  - A brief description of the user journey and techniques applied.
  - A step-by-step flow of actions taken in the test.
  - Key assertions to validate expected outcomes.
  - Any special data setup or teardown required.
-  Create a test data json file for parameterized data inputs if needed.
- The actual Marketplace URL from the user story (e.g., `https://ecommerce-us-ppr.se.com/pro/us/en`) must be explicitly specified at the top of the test case documentation and referenced in relevant flow steps (e.g., "Navigate to the Marketplace URL: https://ecommerce-us-ppr.se.com/pro/us/en").

**Test Case Template:**

### [Test Case Name] — [Techniques Covered]
- **Description:** [Brief summary of the user journey and techniques applied]
- **Flow Steps:**
    1. [Step 1: e.g., User searches for a product]
    2. [Step 2: e.g., Adds product to cart]
    3. [Step 3: e.g., Proceeds to checkout]
    4. [Step 4: e.g., Completes order and verifies confirmation]
- **Assertions:** [List key assertions for validation]
- **Notes:** [Any special data, setup, or teardown]

**Example Playwright Script Skeleton:**
```typescript
test('[Test Case Name] — [Techniques]', async ({ page }) => {
  // ...steps and assertions...
});
```

**Output:**
- Generate a single markdown file in `/test-cases` per user story, containing all test cases for that story (do not split into multiple files).
- The file should be named `[USER_STORY_ID]_Test_Cases.md` (e.g., `AP-1_Order_Flow_Test_Cases.md`).
- The test cases should be clear, maintainable, and well-commented, and together cover all acceptance criteria and required techniques.
- If possible, consolidate all coverage into just one or two comprehensive test cases per user story.
- At the end of the file, include an "Acceptance Criteria Coverage" section mapping each AC to the test case(s) that cover it, and list any uncovered ACs with reasons.

// Do NOT generate Playwright test files. Only generate markdown test case files in `/docs`.

### Playwright Test Suite Organization
// All test cases and scripts are generated with direct reference to user-stories/AP-1_Order_Flow.md. Update this file to add or change flows/criteria.
