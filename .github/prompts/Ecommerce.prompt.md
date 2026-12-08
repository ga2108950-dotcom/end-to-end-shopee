---
mode: agent
---

**Note Project specific:**
This prompt is configured to use `/test-cases/AP-1_Order_Flow_TestCases.md` as the source of test cases. MCP should start an interactive session, parse each test case, and perform the described steps in the browser, generating Playwright code and saving it to `/tests`.
- for the product links from the search results  use click action instead of enter.
- Add additional assertions beyond the explicit steps when logical
- Focus on creating maintainable tests that follow best practices
- Pay special attention to the structure of selectors for long-term stability
-  enter zipcode for select your location modal popup 
   -- use 36005 for the zipcode field
   -- use the following products for the tests:
         BDL36060

         BDL36040

         BDL36020

         BDL36015

         BDA36100

         BJA36100