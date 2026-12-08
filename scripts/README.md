# Jira Test Case Uploader - Setup Guide

This automation script uploads test cases from CSV files to Jira and organizes them in Xray Test Repository.

## 🚀 Quick Setup for New Projects

### 1. Environment Configuration

Copy the example environment file and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your Jira credentials:
- `JIRA_BASE_URL`: Your Jira instance URL
- `JIRA_USERNAME`: Your Jira email/username  
- `JIRA_API_TOKEN`: Generate from [Atlassian API Tokens](https://id.atlassian.com/manage-profile/security/api-tokens)

### 2. Xray Folder Configuration

Copy the config example and update with your project's Xray folder name:

```bash
cd scripts
cp config.example.js config.js
```

Edit `config.js` and set:
- `xrayFolderName`: The name of your Xray Test Repository folder (e.g., 'ciamAutomation', 'ShoppingCart')

**Important**: The folder must already exist in Xray Test Repository for your project.

### 3. Verify Custom Field ID (Optional)

If test steps are not appearing in Jira, discover the correct field ID:

```bash
node scripts/discover-fields.cjs
```

Look for "Manual Test Steps" or similar Xray field and update `testStepsFieldId` in `config.js`.

## 📝 CSV Format

Your CSV file must have these columns:

| Column | Required | Description |
|--------|----------|-------------|
| Summary | ✅ | Test case title |
| Issue Type | ✅ | Should be "Test" |
| Priority | ✅ | High/Medium/Low |
| Labels | ❌ | Comma-separated (e.g., "AUTOMATION,REGRESSION") |
| Description | ❌ | Test case description |
| Test Steps | ✅ | Step-by-step actions (use \n for new lines) |
| Expected Result | ✅ | Expected outcome |
| Preconditions | ❌ | Setup requirements |

**Example CSV:**
```csv
Summary,Issue Type,Priority,Labels,Description,Test Steps,Expected Result,Preconditions
"TC1: Login Test",Test,High,"AUTOMATION,SMOKE","Verify user login","1. Go to login page\n2. Enter credentials\n3. Click login","User is logged in","Valid test account"
```

## 🎯 Usage

Run the uploader with your story ID:

```bash
node scripts/jira-test-uploader.cjs <STORY-ID>
```

**Example:**
```bash
node scripts/jira-test-uploader.cjs CN-3059
```

The script will:
1. Auto-detect project key from story ID (e.g., CN-3059 → CN)
2. Parse CSV from `test-cases/<STORY-ID>_Test_Cases_Jira_Import.csv`
3. Create Test issues in Jira with:
   - Summary, Priority, Labels
   - Manual Test Steps (Action, Data, Expected Result)
4. Link tests to the story
5. Organize tests in your Xray Test Repository folder

## ⚠️ Common Issues

### Error: "Folder 'YourFolderName' not found in Xray Test Repository"
- Update `scripts/config.js` with the correct folder name
- Verify the folder exists in Xray Test Repository for your project
- Folder names are case-sensitive

### Test Steps Not Appearing
- Run `node scripts/discover-fields.cjs` to find the correct field ID
- Update `testStepsFieldId` in `scripts/config.js`

### 403 Forbidden Error
- Verify your API token is correct in `.env`
- Check you have permissions to create issues in the project

### Priority/Labels Not Set
- Ensure CSV has exact column names: "Priority", "Labels"
- Priority values must match Jira values (High/Medium/Low)

## 📁 Files to Commit

**Push to Git:**
- ✅ `scripts/*.cjs` - All script files
- ✅ `scripts/README.md` - This documentation
- ✅ `scripts/config.example.js` - Config template
- ✅ `.env.example` - Environment template

**Do NOT Push (keep in .gitignore):**
- ❌ `.env` - Contains sensitive credentials
- ❌ `scripts/config.js` - Project-specific config
- ❌ `test-cases/*.csv` - Project-specific test data
- ❌ `test-cases/*.json` - Project-specific data
- ❌ `test-cases/*.md` - Project-specific documentation

## 🔧 Advanced

### Discover All Jira Fields
```bash
node scripts/discover-fields.cjs
```

### Manual Field Discovery
To find custom fields for your Jira instance:
```bash
curl -u your.email@company.com:your-api-token \
  https://jira.yourcompany.com/rest/api/2/field
```

## 📞 Support

If you encounter issues:
1. Check `.env` credentials are correct
2. Verify `scripts/config.js` folder name matches Xray
3. Run field discovery to verify custom field IDs
4. Check Jira permissions for your user account
