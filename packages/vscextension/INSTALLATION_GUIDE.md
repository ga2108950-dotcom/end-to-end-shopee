# JIRA & Confluence VS Code Extension - Installation & Configuration Guide

Complete guide for installing, configuring, and using the SE Test Automation VS Code extension for JIRA and Confluence integration.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Building the VSIX File](#building-the-vsix-file)
3. [Installing the Extension](#installing-the-extension)
4. [Configuration](#configuration)
   - [JIRA Configuration](#jira-configuration)
   - [Confluence Configuration](#confluence-configuration)
5. [First-Time Setup](#first-time-setup)
6. [Using JIRA Integration](#using-jira-integration)
7. [Using Confluence Integration](#using-confluence-integration)
8. [Troubleshooting](#troubleshooting)
9. [Advanced Configuration](#advanced-configuration)

---

## Prerequisites

Before installing the extension, ensure you have:

### Required Access & Credentials

#### For JIRA Integration:

- Access to a JIRA instance
- One of the following authentication methods:
  - **Personal Access Token (PAT)**

#### For Confluence Integration :

- Access to a Confluence instance
- **Personal Access Token (PAT)**

### How to Generate Personal Access Tokens

#### JIRA Server/Data Center PAT:

1. Log in to your JIRA instance
2. Go to **Profile** → **Personal Access Tokens**
3. Click **Create token**
4. Set an expiration date and label
5. Copy and save the token securely

#### Confluence PAT:

1. Log in to your Confluence instance
2. Go to **Profile** → **Personal Access Tokens**
3. Click **Create token**
4. Copy and save the token securely

---

## Installing the Extension

### Method 1: Install from VSIX File (Recommended)

#### Via Right-Click in VS Code Explorer:

1. **Open Visual Studio Code**

2. **Open the folder** containing the `.vsix` file in the VS Code Explorer

3. **Right-click** on the `.vsix` file (e.g., `se-test-automation-0.0.1.vsix`)

4. **Select:** `Install Extension VSIX`

5. **Wait for installation** - You'll see a notification in the bottom-right corner

6. **Reload VS Code** when prompted (or manually with `Ctrl+R` / `Cmd+R`)

#### Via Command Palette:

1. **Open the Command Palette**

   - Windows/Linux: `Ctrl+Shift+P`
   - macOS: `Cmd+Shift+P`

2. **Type and select:** `Extensions: Install from VSIX...`

3. **Navigate to and select** the `.vsix` file:

   ```
   se-test-automation-0.0.1.vsix
   ```

4. **Wait for installation** - You'll see a notification in the bottom-right corner

5. **Reload VS Code** when prompted (or manually with `Ctrl+R` / `Cmd+R`)

#### Via Terminal/Command Line:

```bash
code --install-extension se-test-automation-0.0.1.vsix
```

---

## Configuration

The extension can be configured using either:

- **Environment Variables** (`.env` file) - **Recommended**
- **VS Code Settings** (`settings.json`)

### JIRA Configuration

#### Option A: Using .env File (Recommended)

Create a `.env` file in your **workspace root directory**:

```bash
# JIRA Configuration
JIRA_URL=https://jira.yourcompany.com
JIRA_PAT_TOKEN=your-personal-access-token-here

# Alternative: Basic Auth with Password
# JIRA_USERNAME=your-username
# JIRA_PASSWORD=your-password

# Optional: Project Default
JIRA_PROJECT=PROJ

# Optional: SSL Configuration (for self-signed certificates)
JIRA_REJECT_UNAUTHORIZED=false
# JIRA_CA_CERT_PATH=/path/to/ca-certificate.pem

# Optional: Logging
JIRA_LOG_LEVEL=info

# Optional: Environment-specific config
JIRA_ENV=dev
```

**Important Notes:**

- Replace `https://jira.yourcompany.com` with your actual JIRA Server/Data Center URL
- **Never commit the `.env` file** to version control (add it to `.gitignore`)
- Choose **only one** authentication method (PAT or Username/Password)

#### Option B: Using VS Code Settings

1. Open VS Code Settings:

   - Windows/Linux: `Ctrl+,`
   - macOS: `Cmd+,`

2. Search for: `jira test automation`

3. Configure the following settings:

```jsonc
{
  // Basic Configuration
  "jiraTestAutomation.jiraUrl": "https://jira.yourcompany.com",
  "jiraTestAutomation.jiraPersonalAccessToken": "your-pat-token",

  // Or use Username/Password
  // "jiraTestAutomation.jiraUsername": "your-username",
  // "jiraTestAutomation.jiraPassword": "your-password",

  // Optional Settings
  "jiraTestAutomation.jiraProject": "PROJ",
  "jiraTestAutomation.outputDirectory": "test-cases",
  "jiraTestAutomation.logLevel": "info",
  "jiraTestAutomation.rejectUnauthorized": true
}
```

### Confluence Configuration

#### Option A: Using .env File (Recommended)

Add to your `.env` file:

```bash
# Confluence Configuration
CONFLUENCE_ENABLED=true
CONFLUENCE_URL=https://confluence.yourcompany.com
CONFLUENCE_PAT_TOKEN=your-confluence-pat-token

# Alternative: Basic Auth
# CONFLUENCE_USERNAME=your-username
# CONFLUENCE_PASSWORD=your-password

# Optional: Default Space
CONFLUENCE_SPACE_KEY=DEV
```

#### Option B: Using VS Code Settings

```jsonc
{
  // Enable Confluence
  "jiraTestAutomation.confluenceEnabled": true,
  "jiraTestAutomation.confluenceUrl": "https://confluence.yourcompany.com",
  "jiraTestAutomation.confluencePersonalAccessToken": "your-pat-token",

  // Or use Username/Password
  // "jiraTestAutomation.confluenceUsername": "your-username",

  // Optional
  "jiraTestAutomation.confluenceSpaceKey": "DEV"
}
```

---

## First-Time Setup

### Step 1: Verify Installation

1. Open VS Code
2. Look for the **"SE JIRA"** icon in the Activity Bar (left sidebar)
3. If Confluence is enabled, you'll also see a **"Confluence"** icon

![Extension Icons](https://via.placeholder.com/300x200?text=Extension+Icons)

### Step 2: Test JIRA Connection

1. Click on the **SE JIRA** icon in the Activity Bar
2. In the **Welcome** panel, click **"🔧 Test JIRA Connection"**
3. Wait for the connection test to complete

**Expected Results:**

- ✅ **Success:** "JIRA connection successful! ✅ Logged in as: your-name"
- ❌ **Failure:** Error message with troubleshooting information

### Step 3: Test Confluence Connection (Optional)

If you enabled Confluence:

1. Click **"🌐 Test Confluence Connection"** in the Welcome panel
2. Wait for the connection test to complete

**Expected Results:**

- ✅ **Success:** "Confluence connection successful! ✅ Connected to: Your Company Wiki"
- ❌ **Failure:** Error message with troubleshooting information

### Step 4: Verify Extension Features

After successful connection, you should see:

- **JIRA User Stories** view (empty until you fetch issues)
- **Confluence Spaces** view (empty until you fetch spaces)
- Welcome panel with action buttons

---

## Using JIRA Integration

### Fetching JIRA Issues

#### Method 1: Using JIRA Query Builder

1. **Open the Query Builder**

   - Click **"📋 JIRA Query Builder"** in the Welcome panel
   - Or: Command Palette → `JIRA Test Automation: Fetch JIRA Stories by Input...`

2. **Fill in the Query Form:**

   | Field           | Description              | Example                            |
   | --------------- | ------------------------ | ---------------------------------- |
   | **Project Key** | JIRA project identifier  | `PROJ`, `DEV`, `MX`                |
   | **Issue Types** | Comma-separated types    | `Story`, `Story,Bug,Task`          |
   | **Status**      | Comma-separated statuses | `In Progress`, `To Do,In Progress` |
   | **Labels**      | Comma-separated labels   | `backend`, `urgent,backend`        |
   | **Assignee**    | Username or email        | `john.doe@company.com`             |
   | **Custom JQL**  | Advanced JQL query       | `project = PROJ AND sprint = 123`  |

3. **Click "Fetch Issues"**

4. **View Results** in the "User Stories" tree view

#### Method 2: Custom JQL Query

In the Query Builder, use the **Custom JQL** field:

```jql
project = PROJ AND issuetype = Story AND status = "In Progress" ORDER BY created DESC
```

**Common JQL Examples:**

```jql
# All stories in a project
project = PROJ AND issuetype = Story

# Stories assigned to you
project = PROJ AND assignee = currentUser()

# Stories created in the last 7 days
project = PROJ AND created >= -7d

# High priority stories
project = PROJ AND priority = High

# Stories with specific label
project = PROJ AND labels = "backend"

# Stories in current sprint
project = PROJ AND sprint in openSprints()
```

### Saving Issues as Markdown

#### Save Single Issue:

1. **Right-click** on an issue in the User Stories tree view
2. Select **"Save as markdown to user-stories folder"**
3. File will be saved to: `user-stories/<ISSUE-KEY>_<Issue-Title>.md`

**Example output:** `user-stories/PROJ-123_Order_Flow.md`

**Markdown Format:**

```markdown
# PROJ-123: Order Flow

**Status:** In Progress  
**Priority:** High  
**Type:** Story  
**Assignee:** John Doe  
**Labels:** backend, urgent  
**Created:** 2024-01-15  
**Updated:** 2024-01-20

## Description

User story description goes here...

## Acceptance Criteria

- Criterion 1
- Criterion 2

## Test Steps (Xray)

| #   | Action                 | Data        | Expected Result       |
| --- | ---------------------- | ----------- | --------------------- |
| 1   | Navigate to login page | URL: /login | Login page displays   |
| 2   | Enter credentials      | user/pass   | User is authenticated |

## Comments (3)

- **John Doe** (2024-01-15 10:30) - Initial comment...
- **Jane Smith** (2024-01-16 14:20) - Follow-up comment...
```

#### Save All Issues:

1. Click the **"Save All"** icon in the User Stories view title bar
2. All fetched issues will be saved to `user-stories/` folder

### Working with Test Cases

#### Generate Test Case from Story (using GitHub Copilot):

1. Right-click on a Story issue
2. Select **"Save Test Case as markdown to test_cases folder"**
3. The extension will use GitHub Copilot to generate test cases
4. File will be saved to: `test_cases/<ISSUE-KEY>_<Test-Title>.md`

#### Save Test Case with Xray Steps:

If the issue has Xray test steps:

1. Right-click on the Test issue
2. Select **"Save Test Case as markdown to test_cases folder"**
3. Test steps will be included in markdown table format

#### Export Test Cases as CSV (for Xray Import):

1. Right-click on a Test issue
2. Select **"Save Test Case as CSV to xray-tests folder"**
3. File will be saved to: `xray-tests/<ISSUE-KEY>.csv`

**CSV Format:**

```csv
Issue Key,Test Step,Data,Expected Result
PROJ-123,Navigate to login page,URL: /login,Login page displays
PROJ-123,Enter credentials,user/pass,User is authenticated
```

### Pushing Changes Back to JIRA

#### Update Issue Description:

1. Edit a markdown file in `user-stories/` folder
2. Right-click the file in Explorer
3. Select **"JIRA Test Automation: Push Markdown to JIRA (Update Description)"**
4. Review the diff preview (if enabled)
5. Confirm to push changes back to JIRA

#### Update Test Case with Steps:

1. Edit a markdown or CSV file in `test_cases/` or `xray-tests/` folder
2. Right-click the file
3. Select **"JIRA Test Automation: Push Test Case to JIRA (Update Description + Steps)"**
4. Changes will be pushed to both description and Xray test steps

---

## Using Confluence Integration

### Fetching Confluence Pages

#### Method 1: Browse Space

1. **Open Confluence Query Builder**

   - Click **"🔍 Confluence Query Builder"** in the Welcome panel
   - Or: Command Palette → `Confluence: Fetch Confluence Spaces (Query Builder)`

2. **Go to "Browse Space" tab**

3. **Enter Space Key** (e.g., `DEV`, `PROJ`, `TEAM`)

4. **Choose an option:**

   - **Fetch All Pages** - Retrieves all pages in the space
   - **Search by Title** - Find pages by partial title match

5. **Optional:** Check **"Also fetch all child/sub-pages"** to include page hierarchy

6. **Click "Fetch Pages"**

#### Method 2: CQL Search

1. **Open Confluence Query Builder**

2. **Go to "CQL Search" tab**

3. **Choose a template or write custom CQL:**

   | Template               | Description                                |
   | ---------------------- | ------------------------------------------ |
   | **All Pages in Space** | `type = page AND space = {spaceKey}`       |
   | **Search by Title**    | `space = {spaceKey} AND title ~ "{query}"` |
   | **Recently Modified**  | `lastModified >= now("-7d")`               |
   | **By Ancestor**        | `ancestor = {pageId}`                      |

4. **Click "Search"**

**Common CQL Examples:**

```cql
# Fetch specific page by ID
id = 486976320

# All pages in a space
type = page AND space = DEV

# Search by title (exact match)
space = DEV AND title = "API Documentation"

# Search by title (wildcard)
space = DEV AND title ~ "Requirements*"

# All descendants of a page
ancestor = 486976320

# Recently modified pages (last 7 days)
lastModified >= now("-7d")

# Search page content
text ~ "authentication" AND space = DEV

# Pages with specific label
label = "api" AND space = DEV

# Pages created by user
creator = john.doe AND space = DEV
```

#### Method 3: Fetch by Page ID

1. **Open Confluence Query Builder**

2. **Go to "Fetch by ID" tab**

3. **Enter Page ID** (numeric ID from page URL)

4. **Optional:** Check **"Also fetch all child/sub-pages"**

5. **Click "Fetch Page"**

### Saving Confluence Pages as Markdown

#### Save Single Page:

1. **Right-click** on a page in the Confluence Spaces tree view
2. Select one of:

   - **"Save Confluence Page as Markdown"** - Quick save
   - **"Refresh & Save Page with Full Content"** - Ensures full content is fetched

3. File will be saved to: `confluence-pages/<PageID>_<Page-Title>.md`

**Example output:** `confluence-pages/486976320_API_Documentation.md`

**Markdown Format:**

```markdown
# API Documentation

**Space:** Engineering (DEV)  
**Type:** page  
**Status:** current  
**Version:** 5  
**Last Updated:** 2024-01-15 14:30  
**Author:** John Doe  
**URL:** https://confluence.yourcompany.com/pages/486976320

---

## Content

Page content converted to markdown...

### Section 1

Content here...

### Section 2

More content...
```

#### Save Page with All Children:

1. **Right-click** on a parent page
2. Select **"Save Page and All Child Pages"**
3. Entire hierarchy will be saved to `confluence-pages/` folder

**Output:**

```
confluence-pages/
├── 486976320_API_Documentation.md
├── 486976321_Authentication.md
├── 486976322_Endpoints.md
└── 486976323_Examples.md
```

#### Save All Pages:

1. Click the **"Save All"** icon in the Confluence Spaces view title bar
2. All fetched pages will be saved to `confluence-pages/` folder

### Managing Confluence Content

#### Refresh Page Content:

1. **Right-click** on a page
2. Select **"Fetch Child Pages"** - Loads immediate children
3. Or **"Fetch Page with All Descendants"** - Loads entire hierarchy

#### Clear Cache:

If you're seeing stale data:

- Command Palette → `Confluence: Clear Confluence Cache`

---

## Troubleshooting

### Common Issues

#### Issue: SSL Certificate Error

**Error Message:**

```
Error: unable to verify the first certificate
```

**Solution:**
Add to your `.env` file:

```bash
JIRA_REJECT_UNAUTHORIZED=false
```

Or set in VS Code settings:

```json
{
  "jiraTestAutomation.rejectUnauthorized": false
}
```

⚠️ **Security Warning:** Only use this for trusted internal JIRA/Confluence instances with self-signed certificates.

**Alternative (More Secure):**
Use a CA certificate:

```bash
JIRA_CA_CERT_PATH=/path/to/your-ca-certificate.pem
```

#### Issue: 401 Unauthorized

**Error Message:**

```
Error: Request failed with status code 401
```

**Solutions:**

1. **Verify Token is Valid:**

   - Check PAT hasn't expired
   - Regenerate if necessary

2. **Check Authentication Method:**

   - Use `JIRA_PAT_TOKEN` (preferred) or `JIRA_USERNAME` + `JIRA_PASSWORD`

3. **Verify Credentials Format:**

   ```bash
   # JIRA Server/DC (PAT - Recommended)
   JIRA_PAT_TOKEN=your-personal-access-token

   # JIRA Server/DC (Username/Password)
   JIRA_USERNAME=your-username
   JIRA_PASSWORD=your-password
   ```

#### Issue: 403 Forbidden

**Error Message:**

```
Error: Request failed with status code 403
```

**Solutions:**

1. Ensure your account has permission to access the project
2. Check if the project key is correct
3. Verify your account has "Browse Projects" permission in JIRA

#### Issue: Connection Timeout / ECONNRESET

**Error Message:**

```
Error: connect ECONNRESET
Error: connect ETIMEDOUT
```

**Solutions:**

1. Verify JIRA/Confluence URL is correct (no trailing slash)
2. Check network connectivity
3. Verify firewall/proxy settings allow access
4. For corporate networks, configure proxy settings

#### Issue: Confluence Not Showing

**Symptoms:**

- No Confluence view in sidebar
- No Confluence commands available

**Solutions:**

1. **Enable Confluence:**

   ```bash
   CONFLUENCE_ENABLED=true
   ```

2. **Verify URL:**

   ```bash
   CONFLUENCE_URL=https://confluence.yourcompany.com
   ```

   (No trailing slash)

3. **Reload VS Code:**
   - Command Palette → `Developer: Reload Window`

#### Issue: Empty Page Content

**Symptoms:**

- Pages save with "No content body available"

**Solutions:**

1. **Use "Refresh & Save":**

   - Right-click page → "Refresh & Save Page with Full Content"

2. **Fetch by Page ID:**

   - Use Confluence Query Builder → "Fetch by ID" tab
   - This ensures full content is fetched

3. **Check Permissions:**
   - Verify you have permission to view page content in Confluence

#### Issue: Extension Not Loading

**Symptoms:**

- No JIRA/Confluence icons in sidebar
- Extension commands not available

**Solutions:**

1. **Verify Installation:**

   - Command Palette → `Extensions: Show Installed Extensions`
   - Look for "SE Test Automation"

2. **Check Extension Logs:**

   - Command Palette → `Developer: Show Logs`
   - Select "Extension Host"
   - Look for errors related to "se-test-automation"

3. **Reload Extension:**

   - Command Palette → `Developer: Reload Window`

4. **Reinstall Extension:**
   - Uninstall and reinstall the VSIX file

### Diagnostic Tools

#### Test Connection

Use the built-in connection testers:

- **JIRA:** Command Palette → `JIRA Test Automation: Test JIRA Connection`
- **Confluence:** Command Palette → `Confluence: Test Confluence Connection`

#### TLS Diagnostics

For SSL certificate issues:

- Command Palette → `JIRA Test Automation: Diagnose JIRA TLS / Certificate`

#### View Extension Logs

1. Command Palette → `Developer: Show Logs`
2. Select "Extension Host"
3. Look for messages from the extension

#### Enable Debug Logging

Add to `.env`:

```bash
JIRA_LOG_LEVEL=debug
```

Or in `settings.json`:

```json
{
  "jiraTestAutomation.logLevel": "debug"
}
```

---

## Advanced Configuration

### Custom Field Mapping

If you use custom fields for Acceptance Criteria or Test Steps:

```json
{
  "jiraTestAutomation.acceptanceCriteriaFieldId": "customfield_12345",
  "jiraTestAutomation.xrayStepsField": "customfield_67890"
}
```

### Output Directories

Customize where files are saved:

```json
{
  "jiraTestAutomation.outputDirectory": "my-test-cases"
}
```

This affects:

- User Stories → `user-stories/`
- Test Cases → `test_cases/` (or your custom directory)
- Xray CSVs → `xray-tests/`
- Confluence Pages → `confluence-pages/`

### MCP Server Configuration

For advanced GitHub Copilot integration:

```json
{
  "jiraTestAutomation.mcpServer.connectionMode": "auto",
  "jiraTestAutomation.mcpServer.host": "localhost",
  "jiraTestAutomation.mcpServer.port": 3000,
  "jiraTestAutomation.mcpServer.timeout": 30000
}
```

### Push Preview Settings

Control diff preview behavior:

```json
{
  "jiraTestAutomation.pushPreviewEnabled": true,
  "jiraTestAutomation.pushPreviewWebview": true
}
```

### Copilot Retry Settings

Configure test generation retries:

```json
{
  "jiraTestAutomation.copilot.maxAttempts": 3
}
```

---

## Security Best Practices

### 1. Protect Your Credentials

- ✅ **Use `.env` file** for credentials (add to `.gitignore`)
- ✅ **Use Personal Access Tokens** instead of passwords
- ❌ **Never commit** credentials to version control
- ❌ **Never share** your `.env` file

### 2. Token Management

- **Rotate tokens regularly** (every 90 days recommended)
- **Set expiration dates** when creating tokens
- **Revoke unused tokens** immediately
- **Use separate tokens** for different environments

### 3. SSL/TLS Configuration

- ✅ **Keep TLS verification enabled** when possible
- ❌ **Only disable for trusted internal systems** with self-signed certs
- ✅ **Use CA certificates** instead of disabling verification

### 4. Access Control

- **Use least-privilege accounts** - only necessary project access
- **Audit token usage** regularly
- **Monitor extension logs** for suspicious activity

---

## Getting Help

### Resources

- **Project README:** [README.md](README.md)
- **Extension Logs:** Command Palette → `Developer: Show Logs`
- **JIRA Documentation:** https://developer.atlassian.com/cloud/jira/platform/rest/v3/
- **Confluence Documentation:** https://developer.atlassian.com/cloud/confluence/rest/v2/

### Support Checklist

Before requesting support, gather:

1. ✅ Extension version (`package.json` → `version`)
2. ✅ VS Code version (Help → About)
3. ✅ Error messages from Extension Host logs
4. ✅ Connection test results
5. ✅ Sanitized configuration (remove tokens!)
6. ✅ Steps to reproduce the issue

---

## Appendix

### A. Complete .env Template

```bash
# ============================================
# JIRA Configuration
# ============================================

# JIRA Server URL (required)
JIRA_URL=https://jira.yourcompany.com

# Authentication Method (choose ONE)
# ------------------------------------------

# Option 1: Personal Access Token (Recommended)
JIRA_PAT_TOKEN=your-personal-access-token

# Option 2: Username/Password
# JIRA_USERNAME=your-username
# JIRA_PASSWORD=your-password

# Optional JIRA Settings
# ------------------------------------------
JIRA_PROJECT=PROJ
JIRA_LOG_LEVEL=info
JIRA_ENV=dev

# SSL/TLS Configuration (if needed)
# ------------------------------------------
JIRA_REJECT_UNAUTHORIZED=false
# JIRA_CA_CERT_PATH=/path/to/ca-certificate.pem

# ============================================
# Confluence Configuration (Optional)
# ============================================

CONFLUENCE_ENABLED=true
CONFLUENCE_URL=https://confluence.yourcompany.com

# Authentication Method (choose ONE)
# ------------------------------------------

# Option 1: Personal Access Token (Recommended)
CONFLUENCE_PAT_TOKEN=your-confluence-pat-token

# Option 2: Username/Password
# CONFLUENCE_USERNAME=your-username
# CONFLUENCE_PASSWORD=your-password

# Optional Confluence Settings
# ------------------------------------------
CONFLUENCE_SPACE_KEY=DEV

# ============================================
# Extension Settings (Optional)
# ============================================

# Output Directories
OUTPUT_DIRECTORY=test-cases

# GitHub Copilot Settings
COPILOT_MAX_ATTEMPTS=3
```

### B. Complete settings.json Template

```jsonc
{
  // ============================================
  // JIRA Configuration
  // ============================================

  "jiraTestAutomation.jiraUrl": "https://jira.yourcompany.com",
  "jiraTestAutomation.jiraPersonalAccessToken": "your-pat-token",
  "jiraTestAutomation.jiraProject": "PROJ",

  // ============================================
  // Confluence Configuration
  // ============================================

  "jiraTestAutomation.confluenceEnabled": true,
  "jiraTestAutomation.confluenceUrl": "https://confluence.yourcompany.com",
  "jiraTestAutomation.confluencePersonalAccessToken": "your-pat-token",
  "jiraTestAutomation.confluenceSpaceKey": "DEV",

  // ============================================
  // Output Settings
  // ============================================

  "jiraTestAutomation.outputDirectory": "test-cases",

  // ============================================
  // SSL/TLS Settings
  // ============================================

  "jiraTestAutomation.rejectUnauthorized": true,
  "jiraTestAutomation.caCertPath": "",

  // ============================================
  // Logging & Debug
  // ============================================

  "jiraTestAutomation.logLevel": "info",
  "jiraTestAutomation.environment": "dev",

  // ============================================
  // Advanced Settings
  // ============================================

  "jiraTestAutomation.pushPreviewEnabled": true,
  "jiraTestAutomation.pushPreviewWebview": true,
  "jiraTestAutomation.acceptanceCriteriaFieldId": "",
  "jiraTestAutomation.copilot.maxAttempts": 3,

  // ============================================
  // MCP Server Settings
  // ============================================

  "jiraTestAutomation.mcpServer.connectionMode": "auto",
  "jiraTestAutomation.mcpServer.host": "localhost",
  "jiraTestAutomation.mcpServer.port": 3000,
  "jiraTestAutomation.mcpServer.timeout": 30000
}
```

### C. JQL Quick Reference

```jql
# Project Queries
project = PROJ
project in (PROJ, DEV, TEST)

# Issue Type
issuetype = Story
issuetype in (Story, Bug, Task)

# Status
status = "In Progress"
status in ("To Do", "In Progress", "Done")
status != Done

# Assignment
assignee = currentUser()
assignee = john.doe@company.com
assignee was currentUser()

# Dates
created >= -7d
created >= "2024-01-01"
updated >= startOfWeek()
duedate < now()

# Sprints
sprint in openSprints()
sprint = 123
sprint is EMPTY

# Labels
labels = backend
labels in (backend, frontend)
labels is EMPTY

# Priority
priority = High
priority in (High, Highest)

# Text Search
summary ~ "login"
description ~ "authentication"
text ~ "password reset"

# Ordering
ORDER BY created DESC
ORDER BY priority DESC, created DESC

# Complex Queries
project = PROJ AND issuetype = Story AND status = "In Progress" AND assignee = currentUser() ORDER BY priority DESC
```

### D. CQL Quick Reference

```cql
# Page Queries
type = page
type = page AND space = DEV

# Search by ID
id = 486976320

# Search by Title
title = "API Documentation"
title ~ "Requirements*"
title ~ "*Documentation*"

# Hierarchy
ancestor = 486976320
parent = 486976320

# Dates
lastModified >= now("-7d")
lastModified >= "2024-01-01"
created >= startOfWeek()

# Content Search
text ~ "authentication"
text ~ "API" AND space = DEV

# Labels
label = api
label in (api, documentation)

# Creator/Contributor
creator = john.doe
contributor = john.doe

# Space Queries
space = DEV
space in (DEV, PROJ, TEAM)

# Status
type = page AND space = DEV AND ancestor = 123456

# Ordering
ORDER BY lastModified DESC
ORDER BY created DESC

# Complex Queries
type = page AND space = DEV AND (title ~ "API*" OR text ~ "endpoint") AND lastModified >= now("-30d") ORDER BY lastModified DESC
```

---

## Changelog

### Version 0.0.1 (Current)

**Features:**

- JIRA integration with JQL query builder
- Confluence integration with CQL search
- Markdown export/import for issues and pages
- Xray test steps support
- GitHub Copilot test generation
- SSL/TLS configuration
- Multi-environment support

---

**Last Updated:** December 9, 2025  
**Extension Version:** 0.0.1  
**Minimum VS Code Version:** 1.104.0
