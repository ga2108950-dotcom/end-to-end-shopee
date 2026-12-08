# e2e-eShop

End-to-end (E2E) and API test automation framework for an eShop application, built with **Playwright and TypeScript**. This project features a Page Object Model (POM) architecture, Allure reporting, automated test generation capabilities, and CI/CD integration with GitHub Actions.

## ✨ Features

- **E2E & API Testing**: Robust testing for both UI and API layers.
- **Page Object Model (POM)**: Clean, maintainable, and reusable test code.
- **Automated Test Generation**: Experimental workflow to generate tests from Jira user stories.
- **Rich Reporting**: Includes both Playwright's native HTML reporter and detailed Allure reports.
- **CI/CD Ready**: Integrated with GitHub Actions for automated test runs on push and pull requests.
- **Configurable**: Easily manage test environments with `.env` files.

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS version recommended)
- [pnpm](https://pnpm.io/installation)

### Installation & Execution

1.  **Install Dependencies**
    ```bash
    pnpm install
    ```

2.  **Install Playwright Browsers**
    ```bash
    pnpm exec playwright install --with-deps
    ```

3.  **Run Tests**
    ```bash
    pnpm test
    ```
    *This command now uses the script alias from `package.json`.*

## 📊 Viewing Reports

-   **Playwright HTML Report**
    ```bash
    pnpm report
    ```

-   **Allure Report**
    First, generate the report from the latest results, then open or serve it.
    ```bash
    # Generate the report
    pnpm allure:generate

    # Open the static report in your browser
    pnpm allure:open

    # Or, serve it locally (updates automatically)
    pnpm allure:serve
    ```

## 📂 Project Structure

```
.
├── .github/workflows/      # GitHub Actions CI/CD pipeline
├── allure-report/          # Generated Allure report
├── allure-results/         # Raw Allure test result data
├── docs/                   # Mermaid diagrams and documentation
├── playwright-report/      # Generated Playwright HTML report
├── scripts/                # Test generation scripts
├── tests/
│   ├── api/                # API tests, config, and data
│   ├── framework/          # New consolidated test support layer (POM, constants, locators)
│   │   ├── constants/
│   │   ├── locators/
│   │   └── pages/
│   ├── eShop-lib/          # Legacy location (temporarily re-exporting; pending removal)
│   ├── specs/              # E2E test specifications (sanity, regression)
│   └── Helpers/            # Utility functions and test data (will merge into framework/ later)
├── package.json            # Project dependencies and scripts
└── playwright.config.ts    # Playwright configuration
```

## 🤖 Automated Test Generation

This project includes automated test generation using **Playwright MCP (Model Context Protocol)** integration.

### Two Generation Modes

1. **Standard Generation**: Creates Playwright test templates based on JIRA user stories
2. **Interactive Generation**: Uses Playwright MCP tools for browser automation and real-time test recording

### VS Code Extension Integration

The VS Code extension provides two commands for test generation:

- **Generate Test Cases**: Standard template-based generation
- **Generate Test Cases (Interactive with Playwright MCP)**: Browser-automated generation using MCP tools

**Usage:**
1. Install and configure the JIRA Test Automation extension
2. Fetch user stories from JIRA
3. Right-click on a user story and select your preferred generation method
4. The extension will create test files in the `tests/` directory

### Command Line Usage

**Workflow:**
1. Create test steps in `prompts/{JIRA-KEY}_{Title}.steps.txt`
2. Run the script to generate Playwright test code
3. The script uses Playwright MCP tools to interact with the browser and generate code

**To run:**
```bash
# Install dependencies first
pnpm install
pnpm add -D ts-node

# Run with a specific JIRA issue key
pnpm ts-node scripts/auto-generate-and-run.ts JIRA-123
```

### Available Playwright MCP Tools

The integration uses these MCP tools for test generation:
- `mcp_playwright_browser_navigate`: Page navigation
- `mcp_playwright_browser_click`: Element interactions  
- `mcp_playwright_browser_type`: Form input
- `mcp_playwright_browser_snapshot`: Page state capture
- `mcp_playwright_browser_take_screenshot`: Visual verification
- `mcp_playwright_browser_wait_for`: Synchronization

See [PLAYWRIGHT_MCP_INTEGRATION.md](docs/PLAYWRIGHT_MCP_INTEGRATION.md) for detailed documentation.

### JIRA Test Case Generation (MCP Server Flow)

The bundled VS Code extension now leverages an internal **STDIO MCP server** (`packages/mcp-server`) to parse Copilot‑assisted JSON output into structured test case artifacts.

Flow when you run `JIRA Test Automation: Generate Test Cases`:
1. Extension spawns `dist/server-stdio.js` (build it first with `pnpm --filter test-case-generator-mcp run build`).
2. Workspace context is summarized (lightweight file sampling).
3. Copilot is invoked (multi‑strategy) to obtain raw JSON containing a `testCases` array.
4. MCP tool `generate_test_cases_from_content` validates & parses JSON.
5. Artifacts are written to the configured output directory (default `test-cases`):
     - Timestamped `<ProjectKey-IssueKey>_*.json` (canonical structured output)
     - `<...>.md` summary (synthesized if missing)
     - `<...>.checklist.md` simple checklist
6. A status message indicates success and offers to reveal the folder.

Troubleshooting:
- Missing server file error → rebuild MCP server.
- Missing tool `generate_test_cases_from_content` → outdated build; rebuild.
- Empty output → Copilot returned unparsable data; retry or use Interactive variant.
- Path resolution error referencing a duplicated segment like `.../packages/mcp-server/packages/mcp-server/dist/server-stdio.js` → the extension previously constructed an incorrect path. Update to latest version (path resolver now searches multiple candidate roots) and rebuild.
- Repeated timeouts on `tools/list` → ensure the STDIO server actually started: run `pnpm --filter test-case-generator-mcp run build && node packages/mcp-server/dist/server-stdio.js` manually; you should see debug logs when `NODE_ENV=development`.
- Framed response parse errors (Content-Length) → delete `dist/` and rebuild. Mixed old/new protocol output can occur if partial builds remain.
- To increase verbosity set environment variable `DEBUG=true` before launching VS Code or set log level: `"jiraTestAutomation.logLevel": "debug"`.

Config keys:
```jsonc
// settings.json
{
    "jiraTestAutomation.outputDirectory": "test-cases",
    "jiraTestAutomation.copilot.maxAttempts": 3
}
```

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the root directory to manage secrets and environment-specific settings.

**Example `.env` file:**
```
# Base URL for the application under test
BASE_URL=https://ecommerce-us-ppr.se.com/pro/us/en

# Credentials for Jira API (for test generation)
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_EMAIL=your-email@example.com
JIRA_API_TOKEN=your-api-token

# Endpoint for the Playwright MCP service
PLAYWRIGHT_MCP_ENDPOINT=http://localhost:3000/api/execute-steps
```

### Playwright Config

The main configuration is in `playwright.config.ts`. Key settings include:
- `testDir`: Points to the `./tests` directory.
- `fullyParallel`: Enables parallel test execution.
- `retries`: Set to `2` on CI to handle flaky tests.
- `reporter`: Configured for both `html` and `allure-playwright`.
- `baseURL`: Currently hardcoded but can be replaced with `process.env.BASE_URL`.

### Test Filtering (Simplified)

Tag tests inline (e.g. `test('@smoke user can login', ...)`) and use native Playwright CLI flags:

| Goal | Command |
|------|---------|
| Only smoke | `pnpm test --grep @smoke` |
| Smoke or API | `pnpm test --grep "@smoke|@api"` |
| Exclude wip | `pnpm test --grep-invert @wip` |

Previous environment variables (`TEST_TAGS`, `TAGS`, `EXCLUDE_TAGS`) have been removed to reduce configuration surface. Replace prior usage like `TEST_TAGS='@smoke|@api' pnpm test` with `pnpm test --grep "@smoke|@api"`.

### Central Runtime Config Loader (MCP Server)

The MCP server package exposes a Zod‑validated configuration module so you get type safety and early failure on invalid env values.

Import pattern:
```ts
// packages/mcp-server/src/server.ts (example)
import { config } from './config';

console.log('Server starting on', config.HOST, config.PORT);
```

Validation rules live in `packages/mcp-server/src/config/index.ts`. Precedence strategy:
1. Environment variables (.env)
2. Future extension / user overrides
3. Internal defaults

On startup invalid config throws with a clear Zod error describing which field failed.

## CI/CD

This project uses **GitHub Actions** for continuous integration. The primary workflow is defined in `.github/workflows/ci.yml`.

**Triggers**: Runs on `push` and `pull_request` targeting `main` or `master`.

**Pipeline Stages**:
1. Checkout & environment setup (Node 20 + pnpm cache)
2. Dependency install (`pnpm install --frozen-lockfile`)
3. TypeScript type-check across packages (`pnpm -r exec tsc --noEmit`)
4. Playwright browser install
5. Report cleanup (`pnpm clean:reports`)
6. Test execution (`pnpm test`)
7. Allure report generation (if results exist)
8. Artifact upload: Playwright HTML, Allure report, raw Allure results

Failed tests still upload artifacts for investigation before failing the job.

## 🔗 Documentation Index

See consolidated documentation in `docs/README.md` for architecture, integration flow, and planned strategy documents.

### Operational Guides

- **VS Code Extension & MCP Server Setup**: See `docs/EXTENSION_AND_MCP_SERVER_GUIDE.md` for end-to-end instructions to build, run, debug, and integrate the VS Code extension with the MCP Test Case Generator server.

## 🧪 Structural Evolution (Phase 2 Progress)

The support library is transitioning from `tests/eShop-lib/` to `tests/framework/`.

Status:
- Path aliases updated to reference `framework/*`.
- Barrel files temporarily re-export legacy modules for non-breaking migration.
- `tests/eShop-lib/` will be removed after consumers update and remaining helpers are merged.
- Future: optional extraction to a standalone package (e.g. `packages/test-framework`).

## 📍 Automatic Zip Code / Location Handling

Tests frequently encounter a "Specify your location" or delivery location modal. To eliminate repetitive code, automatic zipcode handling is **enabled by default** for all tests using the shared Playwright fixture (`tests/fixtures/baseTest.ts`).

### How It Works (Automatic)
1. The fixture automatically patches `page.goto` and listens for `framenavigated` events.
2. After each navigation (including SPA route changes), it attempts to detect and complete the location modal.
3. It exits early if the header already reflects the target zip (idempotent).
4. Failures are swallowed so tests never hard‑fail solely due to a modal change.
5. **No configuration required** - works out of the box for all tests.

### Environment Variables (Optional)
| Variable | Default | Purpose |
|----------|---------|---------|
| `DEFAULT_ZIP` | `36005` | Zip code to apply when auto handling is enabled. |
| `AUTO_NAVIGATE` | `1` | When `0`, disables the fixture's initial navigation (useful for explicit control). |

### Usage Examples

**Standard usage (automatic - no extra config needed):**
```bash
pnpm exec playwright test --project=chromium
```

**Override the default zipcode:**
```bash
DEFAULT_ZIP=90210 pnpm test --grep @smoke
```

**Disable auto navigation (manual control):**
```bash
AUTO_NAVIGATE=0 pnpm test
```

### Manual Control (Advanced)
If you need to force a re-check (e.g., after a dynamic component mount):
```ts
import LocationUtils from './tests/framework/utils/locationUtils';

// Standard method (respects idempotency)
await LocationUtils.ensureLocationSet(page, '36005');

// Force method (ignores existing zipcode)
await LocationUtils.forceLocationSetup(page, '36005');
```

### When to Use Manual Methods
- Performance profiling (to see exact modal timing)
- Testing modal behavior explicitly
- Debugging geo-dependent features
- Custom zipcode per test step

### Legacy Environment Variables (Removed)
- ~~`AUTO_SET_ZIP`~~ - Now always enabled by default
- Use `AUTO_NAVIGATE=0` if you need to disable the feature entirely

The approach favors resilience and non-blocking behavior over strict validation—do not assert price visibility or geo-dependent elements until after the automatic zipcode handling has completed.

Action for contributors: Prefer adding new POMs and constants under `tests/framework/` only.

## ⚡ Quick Start Summary

```bash
pnpm install
pnpm exec playwright install --with-deps
pnpm test
pnpm clean:reports   # Remove old artifacts before a fresh run
pnpm report          # Open Playwright HTML report
pnpm allure:generate && pnpm allure:open
```

## 🛠 Monorepo Enhancements

This repository now uses a pnpm workspace (`pnpm-workspace.yaml`) and a shared `tsconfig.base.json` for consistent TypeScript compiler settings across packages (`mcp-server`, `vscextension`). ESLint + Prettier have been introduced for code quality alignment.

## ✅ Linting & Tag Policy

### Linting Commands
```bash
pnpm lint      # Fails the build on any lint ERROR (warnings currently tolerated)
pnpm lint:fix  # Apply auto-fixable rules
```

Baseline: zero errors – only warnings (import ordering + transitional `any` types). Warnings will be tightened in phases.

Guidelines:
1. No new unchecked `any` – add a comment with rationale if unavoidable.
2. Run `pnpm lint` before committing; keep the zero-error invariant.
3. Prefer refining types in MCP server & VS Code extension services first (highest leverage).

Temporary suppression style:
```ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SDK typing gap
function adapt(payload: any) { /* ... */ }
```

### Test Tagging

Embed tags in test titles: `test('@smoke user can login', ...)`.

Use Playwright CLI flags instead of env vars:
```bash
pnpm test --grep @smoke
pnpm test --grep "@smoke|@api" --grep-invert @wip
```

Policy:
* Avoid committing unstable tests: prefer marking locally rather than relying on exclusion lists.
* Recommended set (for clarity only): `@smoke`, `@regression`, `@api`, `@ui`, `@integration`.

Tag vocabulary enforcement script was removed; rely on code review + future lint rules if needed.

### Ratcheting Roadmap
| Phase | Change | Status |
|-------|--------|--------|
| 1 | Errors = 0 baseline | Active |
| 2 | Type high-traffic services (remove most `any`) | Planned |
| 3 | Elevate `import/order` to error & auto-fix | Planned |
| 4 | Enforce approved tag vocabulary (custom rule) | Planned |

_Last updated: Added lint & tag policy (Phase 2 hardening)._ 

## 🧩 MCP Markdown → Test Case Client

You can generate a structured test case from a local user story markdown file (e.g. `user-stories/AP-1_Order_Flow.md`) without calling Jira by using the MCP server tooling.

### Build the Server (once or after changes)
```bash
pnpm mcp:build
```

### Run Generation
```bash
# Basic generation (includes negative test variant by default)
pnpm mcp:gen:file AP-1

# Specify directory & output folder for artifacts
pnpm mcp:gen:file AP-1 --dir user-stories --out generated-tests

# Disable negative test; add data-driven & accessibility cases
pnpm mcp:gen:file AP-1 --no-negative --data --a11y

# Alternate framework tag
pnpm mcp:gen:file AP-1 --format generic
```

### Flags
| Flag | Purpose | Default |
|------|---------|---------|
| `--dir <path>` | User story markdown directory | `user-stories` |
| `--format <playwright|selenium|generic>` | Output framework tag | `playwright` |
| `--negative` / `--no-negative` | Toggle negative test generation | enabled |
| `--data` | Include data-driven variants | disabled |
| `--a11y` | Include accessibility test | disabled |
| `--out <dir>` | Output directory for artifacts | unset |

### Environment Variables
| Variable | Purpose |
|----------|---------|
| `USER_STORIES_DIR` | Override story directory (instead of `--dir`) |
| `DEFAULT_JIRA_ISSUE_TYPE` | Inject synthetic issue type label |

### Output
- Always prints JSON result to stdout.
- When `--out` supplied, the server may also persist generated test assets (depends on server implementation roadmap).

### Troubleshooting
| Symptom | Fix |
|---------|-----|
| Tool not advertised | Ensure the MCP server is built: `pnpm mcp:build` and entry is `packages/mcp-server/dist/server-stdio.js`. |
| No markdown file found | File must begin with `<ISSUE_KEY>` and end with `.md` in specified directory. |
| Negative tests unexpectedly missing | You passed `--no-negative` (remove it) or server filtered due to parsing failure. |
| UUID import error | Run `pnpm install` (ensures `uuid` dependency). |

