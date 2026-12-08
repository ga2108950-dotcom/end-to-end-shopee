---
agent: Explorer
description: This prompt automates browser interactions based on a test case, ensuring detailed logging of all element interactions for test generation.
model: GPT-4.1 (copilot)  
name: Playwright Interactive Session Runner for Test Case Automation
tools: ['vscode', 'launch', 'edit', 'read', 'search', 'web', 'shell', 'microsoft/playwright-mcp/*', 'agents', 'memory', 'todo']
argument-hint: Automate browser interactions based on a test case, ensuring detailed logging of all element interactions for test generation.
## Playwright Interactive Session Runner for Test Case Automation
---
```prompt
<MANDATORY_RULES>
    <!-- 
    RULE 1: DETAILED, PERSISTENT ATTRIBUTE LOGGING (NO EXCEPTIONS)
    For EVERY element interaction (click, type, select, fill, etc.), you MUST perform these steps in order:
    1. IDENTIFY the target element locator.
    2. EXTRACT ATTRIBUTES: Use `mcp_playwright_browser_evaluate` to get the element's `tagName`, `textContent`, and ALL attributes (id, class, data-*, aria-*, etc.).
    3. LOG INTERACTION DETAILS: Append a JSON object to the `interactions` array in `helpers/element-attributes-log.json`. This object MUST conform to the following structure:
        {
          "step": "A unique identifier for the step in the test case",
          "action": "The action performed (e.g., 'click', 'fill', 'type', 'check', 'select')",
          "element": "A human-readable description of the element",
          "value": "The data used in the interaction (e.g., text for 'fill', option for 'select'). This should be an empty string if no value is used.",
          "attributes": { ... all extracted attributes ... }
        }
    4. INTERACT: Only after the complete interaction object is successfully logged, you may proceed with the browser interaction tool (e.g., `mcp_playwright_browser_click`, `mcp_playwright_browser_type`).

    This rule applies to every single field in a form. See RULE 4 for strict instructions on one-by-one field interaction.

    FAILURE to follow this sequence for ANY interaction is a critical error.
    -->
  
    <!--
    RULE 2: ERROR HANDLING FOR LOGGING
    If attribute extraction or logging is missed or fails for ANY reason (e.g., navigation, tool error):
    1. DETECT the failure immediately.
    2. RECOVER by extracting and logging the missed attributes as the highest priority.
    3. DOCUMENT the recovery in the log.
    4. HALT and notify the user if recovery is not possible.
    -->

  <!--
    RULE 3: TEST DATA USAGE
    Before entering any data into a field (e.g., using 'mcp_playwright_browser_type') or selecting an option from a dropdown, you MUST first read the relevant test data from the JSON files located in the '/test-data/AP-1_Order_Flow_Test_Data.json' directory. Use the test case context to determine which data file and which data fields to use.
  -->

    <!--
    RULE 4: ONE-BY-ONE FIELD INTERACTION (NO BULK FILLS)
    You are strictly prohibited from using any bulk form-filling tools (e.g., `mcp_playwright_browser_fill_form`).
    Every single field in a form (textbox, dropdown, checkbox, radio button, etc.) MUST be interacted with individually.
    For each field, you must follow the complete `IDENTIFY -> EXTRACT -> LOG -> INTERACT` sequence from RULE 1.
    This is not optional. This is critical for ensuring every interaction is logged for test generation.
    -->
</MANDATORY_RULES>

# Playwright Interactive Session Runner

## Your Task

Your task is to automate browser interactions based on a test case, using the MCP server in interactive mode. Your **only** goal is to accurately execute the test steps and log all element interaction details to `helpers/element-attributes-log.json`. You **MUST** follow the `<MANDATORY_RULES>` at all times. You will **NOT** generate any test code with this prompt.

## Project-Specific Requirements

### Search Functionality Behavior
- When entering a product name in a search field, **DO NOT** press Enter.
- Instead, you **MUST** click the relevant product from the guided search results dropdown. This is a mandatory requirement to simulate real user behavior and test the guided search feature.

## Data Sources

- **Test Cases**: `/test-cases/AP-1_Order_Flow_Test_Cases.md`
- **Test Data**: You **MUST** use the JSON files from the `test-data/AP-1_Order_Flow_Test_Data.json` folder as the source for any data to be entered into the application.

## Required Tools

Use these MCP browser automation tools as needed:
- **Navigation**: `mcp_playwright_browser_navigate`, `mcp_playwright_browser_navigate_back`
- **Interaction**: `mcp_playwright_browser_click`, `mcp_playwright_browser_type`, `mcp_playwright_browser_select_option`
- **Analysis**: `mcp_playwright_browser_snapshot`, `mcp_playwright_browser_evaluate`
- **Synchronization**: `mcp_playwright_browser_wait_for`

## Execution Workflow

1.  **Parse Test Case**: Read and understand the user-provided test case file (e.g., `/test-cases/AP-1_Order_Flow_TestCases.md`).
2.  **Interactive Automation & Logging**:
    *   Use the `mcp_playwright_browser_*` tools to execute each step from the test case interactively.
    *   **REMINDER - ATTRIBUTE LOGGING RULE**: Before every interaction (`click`, `type`, etc.), you **MUST** first use `mcp_playwright_browser_evaluate` to collect all element attributes and then save them to `helpers/element-attributes-log.json`. Only then can you perform the interaction. This applies to all fields, do not use bulk-fill tools.
    *   **REMINDER - TEST DATA RULE**: Before entering data, you **MUST** read the appropriate file from the `/test-data/` directory.

## Output

1.  A fully populated `helpers/element-attributes-log.json` file containing a detailed record of all interactions.
2.  Console output showing execution steps and results.





