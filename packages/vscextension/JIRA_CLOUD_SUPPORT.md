# Jira Cloud Support

This extension now supports **both Jira Server/Data Center and Jira Cloud** instances.

## Overview

The extension can work with:
- **Jira Server/Data Center** (default mode): Uses PAT (Personal Access Token) or Basic Auth
- **Jira Cloud** (opt-in mode): Uses API Token with Basic Auth

## Enabling Jira Cloud Mode

### Option 1: VS Code Settings

1. Open VS Code Settings (Cmd/Ctrl + ,)
2. Search for "Jira Cloud"
3. Enable: **Jira Test Automation: Jira Cloud Enabled**

### Option 2: Environment Variable

Set the environment variable in your `.env` file or shell:

```bash
JIRA_CLOUD_ENABLED=true
```

## Authentication

### Jira Cloud Authentication

When `jiraCloudEnabled` is `true`, the extension requires:

- **Username/Email**: Your Atlassian account email
- **API Token**: Generate at [https://id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens)

#### Configuration Methods:

**VS Code Settings:**
```json
{
  "jiraTestAutomation.jiraCloudEnabled": true,
  "jiraTestAutomation.jiraUrl": "https://yourcompany.atlassian.net",
  "jiraTestAutomation.jiraUsername": "your-email@company.com",
  "jiraTestAutomation.jiraApiToken": "your-api-token-here"
}
```

**Environment Variables:**
```bash
JIRA_CLOUD_ENABLED=true
JIRA_URL=https://yourcompany.atlassian.net
JIRA_USERNAME=your-email@company.com
JIRA_API_TOKEN=your-api-token-here
```

### Jira Server/Data Center Authentication

When `jiraCloudEnabled` is `false` (default), the extension supports:

1. **PAT (Personal Access Token)** - Recommended for Server/DC
2. **API Token** with username (Basic Auth)
3. **Password** with username (Basic Auth) - Legacy

#### Configuration Methods:

**VS Code Settings (PAT - Recommended):**
```json
{
  "jiraTestAutomation.jiraUrl": "https://jira.yourcompany.com",
  "jiraTestAutomation.jiraPersonalAccessToken": "your-pat-token"
}
```

**Environment Variables (PAT):**
```bash
JIRA_URL=https://jira.yourcompany.com
JIRA_PAT_TOKEN=your-pat-token
```

**VS Code Settings (Basic Auth):**
```json
{
  "jiraTestAutomation.jiraUrl": "https://jira.yourcompany.com",
  "jiraTestAutomation.jiraUsername": "your-username",
  "jiraTestAutomation.jiraApiToken": "your-api-token"
}
```

## Authentication Priority

The extension follows this priority order when resolving credentials:

### Jira Cloud Mode (when enabled):
1. Username + API Token (Basic Auth) - **Required**
2. Username + Password (Basic Auth) - Fallback (not recommended)

### Jira Server/DC Mode (default):
1. PAT (Bearer Token) - **Recommended**
2. Username + API Token (Basic Auth)
3. Username + Password (Basic Auth)

## Configuration Reference

### Settings (package.json)

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `jiraTestAutomation.jiraCloudEnabled` | boolean | `false` | Enable Jira Cloud mode |
| `jiraTestAutomation.jiraUrl` | string | `""` | Jira instance URL |
| `jiraTestAutomation.jiraUsername` | string | `""` | Username/Email |
| `jiraTestAutomation.jiraApiToken` | string | `""` | API Token (Cloud) |
| `jiraTestAutomation.jiraPersonalAccessToken` | string | `""` | PAT (Server/DC) |
| `jiraTestAutomation.jiraPassword` | string | `""` | Password (legacy) |

### Environment Variables

| Variable | Description |
|----------|-------------|
| `JIRA_CLOUD_ENABLED` | Enable Jira Cloud mode (`true`/`false`) |
| `JIRA_URL` | Jira instance URL |
| `JIRA_USERNAME` | Username/Email |
| `JIRA_API_TOKEN` | API Token (Cloud) |
| `JIRA_PAT_TOKEN` | PAT (Server/DC) |
| `JIRA_PASSWORD` | Password (legacy) |

## Examples

### Example 1: Jira Cloud with API Token

**.env file:**
```bash
JIRA_CLOUD_ENABLED=true
JIRA_URL=https://mycompany.atlassian.net
JIRA_USERNAME=john.doe@company.com
JIRA_API_TOKEN=ATATT3xFfGF0...yourtoken...
```

### Example 2: Jira Server with PAT

**.env file:**
```bash
JIRA_URL=https://jira.company.com
JIRA_PAT_TOKEN=your-pat-token-here
```

### Example 3: Jira Server with Basic Auth

**.env file:**
```bash
JIRA_URL=https://jira.company.com
JIRA_USERNAME=john.doe
JIRA_API_TOKEN=your-api-token-here
```

## How to Generate Tokens

### Jira Cloud API Token

1. Go to [https://id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
2. Click "Create API token"
3. Give it a label (e.g., "VS Code Extension")
4. Copy the generated token
5. Use it as `JIRA_API_TOKEN`

### Jira Server/DC Personal Access Token (PAT)

1. Log into your Jira Server/Data Center instance
2. Go to Profile → Personal Access Tokens
3. Click "Create token"
4. Give it a name and set expiration
5. Copy the generated token
6. Use it as `JIRA_PAT_TOKEN`

## Troubleshooting

### Connection Test Failed

Run the command: **JIRA Test Automation: Test JIRA Connection**

Common issues:

1. **Wrong Mode**: Ensure `jiraCloudEnabled` matches your Jira type
   - Cloud: `*.atlassian.net` → Set `jiraCloudEnabled: true`
   - Server/DC: Self-hosted → Set `jiraCloudEnabled: false`

2. **Authentication Error**:
   - Cloud: Verify API token is correct and username is your email
   - Server/DC: Verify PAT is valid or username/password are correct

3. **URL Issues**:
   - Remove trailing slash from URL
   - Cloud: Must be `https://*.atlassian.net`
   - Server: Use your organization's Jira URL

### Clear Cache

If you change configuration, run: **JIRA Test Automation: Clear Cache and Test JIRA Connection**

## Migration Guide

### Migrating from Server/DC to Cloud

1. Set `jiraCloudEnabled: true`
2. Update `jiraUrl` to your `*.atlassian.net` domain
3. Generate an API token (see above)
4. Set `jiraApiToken` to the new API token
5. Set `jiraUsername` to your Atlassian account email
6. Test connection

### Migrating from Cloud to Server/DC

1. Set `jiraCloudEnabled: false` (or remove the setting)
2. Update `jiraUrl` to your self-hosted Jira URL
3. Generate a PAT from your Jira Server/DC instance
4. Set `jiraPersonalAccessToken` to the new PAT
5. Remove `jiraApiToken` setting
6. Test connection

## API Endpoint Compatibility

The extension uses Jira REST API v2 endpoints which are compatible with both Cloud and Server/DC:

- `/rest/api/2/myself` - User authentication
- `/rest/api/2/issue/{issueKey}` - Issue operations
- `/rest/api/2/search` - JQL search
- `/rest/api/2/project/{projectKey}/statuses` - Project metadata

For Xray test management, the extension supports:
- Xray Server/DC v1 API: `/rest/raven/1.0/api/`
- Xray Cloud API: Different endpoints (future enhancement)

## Best Practices

1. **Use Environment Variables** for sensitive credentials (tokens, passwords)
2. **Cloud**: Always use API tokens, never passwords
3. **Server/DC**: Prefer PAT over Basic Auth for better security
4. **Test Connection** after any configuration change
5. **Clear Cache** if authentication fails after credential updates

## Security Notes

- Never commit API tokens or PATs to version control
- Use `.env` files and add them to `.gitignore`
- Rotate tokens periodically
- Use separate tokens for different environments (dev, staging, prod)
- Grant minimum required permissions to tokens

## Support

For issues or questions:
1. Check the extension logs: View → Output → "SE Test Automation"
2. Run diagnostics: **JIRA Test Automation: Diagnose JIRA TLS / Certificate**
3. Review this documentation
4. Check your Jira instance documentation for API details
