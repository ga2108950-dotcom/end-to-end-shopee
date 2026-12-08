# Jira Cloud Support - Quick Start Guide

## 🎉 What's New

Your VS Code extension now supports **Jira Cloud** in addition to Jira Server/Data Center!

## 🚀 Quick Setup

### For Jira Cloud Users

1. **Generate API Token**:
   - Visit: https://id.atlassian.com/manage-profile/security/api-tokens
   - Click "Create API token"
   - Copy the token

2. **Configure Extension** (choose one):

   **Option A: Environment Variables** (Recommended)
   ```bash
   # In .env file or shell
   JIRA_CLOUD_ENABLED=true
   JIRA_URL=https://yourcompany.atlassian.net
   JIRA_USERNAME=your-email@company.com
   JIRA_API_TOKEN=your-api-token-here
   ```

   **Option B: VS Code Settings**
   ```json
   {
     "jiraTestAutomation.jiraCloudEnabled": true,
     "jiraTestAutomation.jiraUrl": "https://yourcompany.atlassian.net",
     "jiraTestAutomation.jiraUsername": "your-email@company.com",
     "jiraTestAutomation.jiraApiToken": "your-api-token"
   }
   ```

3. **Test Connection**:
   - Open Command Palette (Ctrl/Cmd + Shift + P)
   - Run: "JIRA Test Automation: Test JIRA Connection"
   - ✅ Success!

### For Jira Server/DC Users (No Changes Needed!)

Your existing configuration continues to work:

```bash
JIRA_URL=https://jira.company.com
JIRA_PAT_TOKEN=your-pat-token
```

## 📚 Documentation

- **Complete Guide**: [JIRA_CLOUD_SUPPORT.md](JIRA_CLOUD_SUPPORT.md)
- **Example Configs**: 
  - [.env.cloud.example](.env.cloud.example) - Jira Cloud
  - [.env.server.example](.env.server.example) - Jira Server/DC
- **Changelog**: [CHECKPOINT_JIRA_CLOUD_SUPPORT.md](CHECKPOINT_JIRA_CLOUD_SUPPORT.md)

## 🔧 Key Settings

| Setting | Description | Default |
|---------|-------------|---------|
| `jiraCloudEnabled` | Enable Jira Cloud mode | `false` |
| `jiraUrl` | Jira instance URL | - |
| `jiraUsername` | Username/Email (required for Cloud) | - |
| `jiraApiToken` | API Token (Cloud) | - |
| `jiraPersonalAccessToken` | PAT (Server/DC) | - |

## ✨ Features

All existing features work with both Cloud and Server/DC:

- ✅ Browse user stories
- ✅ Search with JQL
- ✅ Fetch Xray test steps (Server/DC only*)
- ✅ Save as Markdown
- ✅ Push updates back to Jira
- ✅ Comments support
- ✅ Confluence integration

*Note: Xray Cloud support coming in future release

## 🆘 Troubleshooting

### "Authentication failed"

**Cloud**: Check that:
- `jiraCloudEnabled` is `true`
- `jiraUsername` is your email
- `jiraApiToken` is valid (not password)

**Server/DC**: Check that:
- `jiraCloudEnabled` is `false` or not set
- PAT token is valid OR username + API token are correct

### "Connection refused"

- Verify `jiraUrl` is correct
- Remove trailing slash from URL
- Check network connectivity

### Need Help?

Run: "JIRA Test Automation: Clear Cache and Test JIRA Connection"

## 📋 Migration Checklist

### Moving to Jira Cloud?

- [ ] Set `JIRA_CLOUD_ENABLED=true`
- [ ] Update URL to `*.atlassian.net`
- [ ] Generate Cloud API token
- [ ] Update `JIRA_USERNAME` to email
- [ ] Update `JIRA_API_TOKEN` with new token
- [ ] Test connection
- [ ] ✅ Done!

## 💡 Pro Tips

1. Use `.env` files for credentials (never commit to git)
2. Generate separate tokens for dev/staging/prod
3. Enable debug logging if issues: `"logLevel": "debug"`
4. Cloud URLs always end with `.atlassian.net`
5. Server/DC typically use self-hosted domains

## 🎯 What Changed?

- ✅ Added `jiraCloudEnabled` configuration flag
- ✅ Enhanced authentication to support Cloud API tokens
- ✅ Improved logging for troubleshooting
- ✅ Created comprehensive documentation
- ✅ **No breaking changes** - existing configs still work!

## 📞 Support

- **Documentation**: See [JIRA_CLOUD_SUPPORT.md](JIRA_CLOUD_SUPPORT.md)
- **Examples**: Check `.env.cloud.example` and `.env.server.example`
- **Logs**: View → Output → "SE Test Automation"

---

**Happy Testing!** 🚀
