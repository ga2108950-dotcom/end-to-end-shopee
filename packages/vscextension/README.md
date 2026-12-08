# JIRA & Confluence Test Automation VS Code Extension

A VS Code extension that integrates JIRA and Confluence with automated test case generation, supporting Xray test steps and bi-directional markdown synchronization.

## Features

### JIRA Integration
- **Browse User Stories**: View and navigate JIRA issues directly in VS Code
- **Generate Test Cases**: AI-powered test case generation from user stories using GitHub Copilot
- **Xray Integration**: Fetch and display Xray manual test steps
- **Markdown Sync**: Save issues as markdown and push changes back to JIRA
- **Issue Comments**: Include JIRA comments in saved markdown files

### Confluence Integration
- **Browse Spaces**: Navigate Confluence spaces and pages in a tree view
- **CQL Search**: Search content using Confluence Query Language with templates
- **Child Page Fetching**: Recursively fetch all child/sub-pages
- **Export to Markdown**: Save Confluence pages as local markdown files

---

## Installation

### Option 1: Install from VSIX File (Recommended)

1. **Build the Extension** (if not already built):
   ```bash
   cd packages/vscextension
   pnpm install
   pnpm run package
   ```
   This creates a `.vsix` file in the project root.

2. **Install in VS Code**:
   - Open VS Code
   - Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on macOS)
   - Type **"Extensions: Install from VSIX..."**
   - Select the generated `.vsix` file (e.g., `se-test-automation-0.0.1.vsix`)
   - Reload VS Code when prompted

3. **Verify Installation**:
   - Look for **"JIRA User Stories"** and **"Confluence"** views in the Explorer sidebar
   - Or press `Ctrl+Shift+P` and search for "JIRA" or "Confluence" commands

### Option 2: Development Mode

1. Clone the repository
2. Open the `packages/vscextension` folder in VS Code
3. Run `pnpm install`
4. Press `F5` to launch the Extension Development Host

---

## Configuration

### 🆕 Jira Cloud Support

The extension now supports **both Jira Cloud and Jira Server/Data Center**!

- **Jira Cloud**: Uses API tokens with Basic Auth
- **Jira Server/DC**: Uses PAT (Personal Access Token) or Basic Auth

📖 **[Read the Complete Jira Cloud Guide →](JIRA_CLOUD_SUPPORT.md)**

### Environment Variables (.env file)

Create a `.env` file in your workspace root with the following variables:

#### Jira Cloud Configuration

```bash
# Enable Jira Cloud mode
JIRA_CLOUD_ENABLED=true

# Jira Cloud URL (*.atlassian.net)
JIRA_URL=https://your-company.atlassian.net

# Your Atlassian account email
JIRA_USERNAME=your-email@company.com

# API Token (generate at: https://id.atlassian.com/manage-profile/security/api-tokens)
JIRA_API_TOKEN=your-api-token
```

#### Jira Server/Data Center Configuration

```bash
# Jira Server/DC URL (self-hosted)
JIRA_URL=https://jira.your-company.com

# Personal Access Token (recommended for Server/DC)
JIRA_PAT_TOKEN=your-personal-access-token

# OR use Basic Auth:
# JIRA_USERNAME=your-username
# JIRA_API_TOKEN=your-api-token
```

#### Confluence Configuration

```bash
CONFLUENCE_ENABLED=true
CONFLUENCE_URL=https://confluence.your-company.com
CONFLUENCE_PAT_TOKEN=your-confluence-pat-token
# Or use basic auth:
# CONFLUENCE_USERNAME=your-username
```

#### Optional: SSL Configuration (for self-signed certificates)

```bash
JIRA_REJECT_UNAUTHORIZED=false
JIRA_CA_CERT_PATH=/path/to/ca-cert.pem
```

### VS Code Settings (Alternative)

You can also configure via VS Code settings (`settings.json`):

#### Jira Cloud Settings

```jsonc
{
  // Enable Jira Cloud mode
  "jiraTestAutomation.jiraCloudEnabled": true,
  
  // Jira Cloud Configuration
  "jiraTestAutomation.jiraUrl": "https://your-company.atlassian.net",
  "jiraTestAutomation.jiraUsername": "your-email@company.com",
  "jiraTestAutomation.jiraApiToken": "your-api-token"
}
```

#### Jira Server/DC Settings

```jsonc
{
  // Jira Server/DC Configuration (default mode)
  "jiraTestAutomation.jiraUrl": "https://jira.your-company.com",
  "jiraTestAutomation.jiraPersonalAccessToken": "your-pat",
  
  // OR use Basic Auth:
  // "jiraTestAutomation.jiraUsername": "your-username",
  // "jiraTestAutomation.jiraApiToken": "your-api-token"
}
```

#### Confluence Settings

```jsonc
{
  // Confluence Settings
  "jiraTestAutomation.confluenceEnabled": true,
  "jiraTestAutomation.confluenceUrl": "https://confluence.your-company.com",
  "jiraTestAutomation.confluencePersonalAccessToken": "your-pat",
  
  // Optional Settings
  "jiraTestAutomation.outputDirectory": "test-cases",
  "jiraTestAutomation.xrayStepsField": "customfield_12345",
  "jiraTestAutomation.rejectUnauthorized": false,
  "jiraTestAutomation.logLevel": "info"
}
```

---

## Usage

### Fetching JIRA Issues

1. **Open the Welcome View**:
   - Look for the **JIRA User Stories** panel in the sidebar
   - Or press `Ctrl+Shift+P` → "JIRA Query Builder"

2. **Test Connection**:
   - Click **"🔧 Test JIRA Connection"** to verify your credentials

3. **Query Builder**:
   - Click **"📋 JIRA Query Builder"** to open the query interface
   - Fill in filters (Project, Issue Type, Status, etc.)
   - Or write a custom JQL query
   - Click **"Fetch Issues"**

4. **Save Issues as Markdown**:
   - Right-click any issue in the tree view
   - Select **"Save as Markdown"**
   - Files are saved to `user-stories/` folder by default

### Fetching Confluence Pages

1. **Enable Confluence** (add `CONFLUENCE_ENABLED=true` to `.env`)

2. **Test Connection**:
   - Click **"🌐 Test Confluence Connection"**

3. **Confluence Query Builder**:
   - Click **"🔍 Confluence Query Builder"** to open the unified interface
   - Choose from three tabs:

   | Tab | Description |
   |-----|-------------|
   | **📚 Browse Space** | Enter space key, fetch all pages or search by title |
   | **🔍 CQL Search** | Use templates or write custom CQL queries |
   | **🆔 Fetch by ID** | Fetch a specific page by its numeric ID |

4. **Fetch Child Pages**:
   - Check **"Also fetch all child/sub-pages"** to include page hierarchy
   - Or right-click a page → **"Fetch All Child Pages"**

5. **Save Pages as Markdown**:
   - Right-click a page → **"Save as Markdown"**
   - Or **"Save Page + All Children"** to export the entire hierarchy
   - Files are saved to `confluence-pages/` folder

### CQL Query Examples

```cql
# Fetch page by ID
id = 486976320

# Fetch all pages in a space
type = page AND space = SEE

# Search by title (exact match)
space = SEE AND title = "API Documentation"

# Search by title (wildcard)
space = SEE AND title ~ "Requirements*"

# Fetch all descendants of a page
ancestor = 486976320

# Recently modified pages
lastModified >= now("-7d")

# Search page content
text ~ "login authentication"
```

---

## Markdown Output Format

### JIRA Issues

```markdown
# AP-1: Order Flow

**Status:** In Progress  
**Priority:** High  
**Type:** Story  
**Labels:** backend, urgent  

## Description
User story content...

## Acceptance Criteria
- Criterion 1
- Criterion 2

## Test Steps (Xray)
| # | Action | Data | Expected |
|---|--------|------|----------|
| 1 | Step 1 | Data | Expected result |

## Comments (3)
- **John Doe** (2024-01-15) - Comment text...
```

### Confluence Pages

```markdown
# Page Title

**Space:** Engineering (SEE)  
**Type:** page  
**Status:** current  
**Version:** 5  
**Last Updated:** 2024-01-15  
**URL:** https://confluence.example.com/pages/123456  

---

## Content

Page content converted to markdown...
```

---

## Troubleshooting

### Connection Issues

| Error | Solution |
|-------|----------|
| SSL Certificate Error | Set `JIRA_REJECT_UNAUTHORIZED=false` in `.env` |
| 401 Unauthorized | Check your API token / PAT is valid |
| 403 Forbidden | Ensure your account has access to the project |
| ECONNRESET | Check network connectivity and JIRA URL |

### Confluence Not Showing

1. Ensure `CONFLUENCE_ENABLED=true` is set
2. Verify `CONFLUENCE_URL` is correct (no trailing slash)
3. Check that your PAT has Confluence access

### No Content in Saved Pages

- The extension uses a two-step fetch to ensure body content is retrieved
- If pages still show "No content body available", try fetching by page ID

---

## Development

### Build Commands

```bash
# Install dependencies
pnpm install

# Compile TypeScript
pnpm run compile

# Watch mode (auto-recompile)
pnpm run watch

# Package as VSIX
pnpm run package

# Lint code
pnpm run lint
```

### Project Structure

```
src/
├── extension.ts          # Entry point, activation
├── commands/             # Command handlers
├── config/               # Configuration management
├── interfaces/           # TypeScript interfaces
├── providers/            # Tree data providers
├── services/             # API clients (JIRA, Confluence)
├── utils/                # Error handling, helpers
└── views/                # Webview panels
```

---

## Security Notes

- **Credentials are never logged** - tokens and passwords are redacted
- **Webviews use Content-Security-Policy** - prevents XSS attacks
- **TLS verification** - enabled by default (can be disabled for self-signed certs)
- **Local resource access restricted** in webviews

---

## License

See [LICENSE](LICENSE) file.


