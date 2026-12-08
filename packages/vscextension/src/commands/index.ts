
import * as vscode from 'vscode';
import * as fs from 'fs';

import { Logger } from '../config/logger';
import { UserStoryTreeDataProvider } from '../providers/userStoryTreeDataProvider';
import { JiraService } from '../services/jiraService';
import { createInputWebview } from '../views/inputWebview';
import { saveIssuesWithProgress, saveIssuesAsCSVWithProgress, showSaveResultMessage } from '../utils/commandHelpers';

export function registerCommands(
    context: vscode.ExtensionContext,
    jiraService: JiraService,
    treeDataProvider: UserStoryTreeDataProvider
) {
    const refreshCommand = vscode.commands.registerCommand('jiraTestAutomation.refreshUserStories', () => {
        Logger.info('Command: jiraTestAutomation.refreshUserStories');
        treeDataProvider.refresh();
    });

    const fetchCommand = vscode.commands.registerCommand('jiraTestAutomation.fetchUserStories', async () => {
        Logger.info('Command: jiraTestAutomation.fetchUserStories');
        createInputWebview(context, async (jql: string) => {
            Logger.info(`Fetching stories with JQL: ${jql}`);
            await treeDataProvider.refreshWithJQL(jql);
        });
    });

    const saveStoryCommand = vscode.commands.registerCommand('jiraTestAutomation.saveAsMarkdown', async (item) => {
        Logger.info('Command: jiraTestAutomation.saveAsMarkdown');
        if (item && item.issue) {
            await jiraService.saveAsMarkdown(item.issue);
            vscode.window.showInformationMessage('markdown saved.');
        }
    });

    // Save Test case to test_cases folder
    const saveTestCaseCommand = vscode.commands.registerCommand('jiraTestAutomation.saveTestCaseAsMarkdown', async (item) => {
        Logger.info('Command: jiraTestAutomation.saveTestCaseAsMarkdown');
        if (item && item.issue) {
            const issueType = item.issue.fields?.issuetype?.name?.toLowerCase();
            if (issueType === 'test') {
                await jiraService.saveAsMarkdown(item.issue, {
                    includeComments: true,
                    includeXraySteps: true,
                    outputDirName: 'test_cases',
                    overwrite: true
                });
                vscode.window.showInformationMessage(`Test case ${item.issue.key} saved to test_cases folder.`);
            } else {
                vscode.window.showWarningMessage(`Issue ${item.issue.key} is not a Test type (found: ${item.issue.fields?.issuetype?.name}). Only Test issues can be saved as test cases.`);
            }
        }
    });

    // Save Test case as CSV
    const saveTestCaseAsCSVCommand = vscode.commands.registerCommand('jiraTestAutomation.saveTestCaseAsCSV', async (item) => {
        Logger.info('Command: jiraTestAutomation.saveTestCaseAsCSV');
        if (item && item.issue) {
            try {
                await jiraService.saveAsCSV(item.issue, {
                    outputDirName: 'xray-tests',
                    overwrite: true
                });
                vscode.window.showInformationMessage(`Test case ${item.issue.key} saved as CSV to xray-tests folder.`);
            } catch (err) {
                vscode.window.showErrorMessage(`Failed to save CSV: ${(err as Error)?.message}`);
            }
        }
    });

    const testConnectionCommand = vscode.commands.registerCommand('jiraTestAutomation.testConnection', async () => {
        Logger.info('Command: jiraTestAutomation.testConnection');
        const result = await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "Testing JIRA Connection...",
            cancellable: false
        }, async (progress) => {
            progress.report({ increment: 0, message: "Connecting to JIRA server..." });
            const testResult = await jiraService.testConnection();
            progress.report({ increment: 100, message: "Complete" });
            return testResult;
        });
        if (result.success) {
            const action = await vscode.window.showInformationMessage(
                `✅ JIRA connection successful: ${result.message}`,
                'Open Query Builder',
                'Close'
            );
            vscode.commands.executeCommand('setContext', 'jiraTestAutomation.connectionTested', true);
            if (action === 'Open Query Builder') {
                createInputWebview(context, async (jql: string) => {
                    Logger.info(`Fetching stories with JQL: ${jql}`);
                    await treeDataProvider.refreshWithJQL(jql);
                });
            }
        } else {
            vscode.window.showErrorMessage(`❌ JIRA connection failed: ${result.message}`);
            vscode.commands.executeCommand('setContext', 'jiraTestAutomation.connectionTested', false);
        }
    });


    // Open Test Case Generator Panel (alias to fetch stories input webview for now)
    const openPanelCommand = vscode.commands.registerCommand('jiraTestAutomation.openTestCasePanel', async () => {
        Logger.info('Command: jiraTestAutomation.openTestCasePanel');
        createInputWebview(context, async (jql: string) => {
            Logger.info(`(openPanel) Fetching stories with JQL: ${jql}`);
            await treeDataProvider.refreshWithJQL(jql);
        });
    });

    // Save all loaded user stories as markdown
    const saveAllStoriesCommand = vscode.commands.registerCommand('jiraTestAutomation.saveAllUserStoriesAsMarkdown', async () => {
        Logger.info('Command: jiraTestAutomation.saveAllUserStoriesAsMarkdown');
        try {
            const issues = await treeDataProvider.getAllIssues();
            if (!issues.length) {
                vscode.window.showInformationMessage('No user stories loaded to save. Fetch stories first.');
                return;
            }
            
            const result = await saveIssuesWithProgress(
                jiraService,
                issues,
                { includeComments: true, includeXraySteps: true, outputDirName: 'user-stories', overwrite: true },
                `Saving ${issues.length} user stories...`
            );
            
            showSaveResultMessage(result, 'Saved user stories as markdown');
        } catch (err) {
            Logger.error('Failed to save all user stories', err);
            vscode.window.showErrorMessage(`Failed saving stories: ${(err as Error)?.message}`);
        }
    });

    // Save all Test issues to test_cases folder
    const saveAllTestCasesCommand = vscode.commands.registerCommand('jiraTestAutomation.saveAllTestCasesAsMarkdown', async () => {
        Logger.info('Command: jiraTestAutomation.saveAllTestCasesAsMarkdown');
        try {
            const issues = await treeDataProvider.getAllIssues();
            if (!issues.length) {
                vscode.window.showInformationMessage('No issues loaded to save. Fetch issues first.');
                return;
            }
            
            const result = await saveIssuesWithProgress(
                jiraService,
                issues,
                { includeComments: true, includeXraySteps: true, outputDirName: 'test_cases', overwrite: true },
                `Saving test cases to test_cases folder...`,
                (issue) => issue.fields?.issuetype?.name?.toLowerCase() === 'test'
            );
            
            if (result.savedCount === 0) {
                vscode.window.showInformationMessage('No Test issues found in the loaded set.');
            } else {
                showSaveResultMessage(result, 'Saved test cases to test_cases folder');
            }
        } catch (err) {
            Logger.error('Failed to save test cases', err);
            vscode.window.showErrorMessage(`Failed saving test cases: ${(err as Error)?.message}`);
        }
    });

    // Save all Test issues as CSV files
    const saveAllTestCasesAsCSVCommand = vscode.commands.registerCommand('jiraTestAutomation.saveAllTestCasesAsCSV', async () => {
        Logger.info('Command: jiraTestAutomation.saveAllTestCasesAsCSV');
        try {
            const issues = await treeDataProvider.getAllIssues();
            if (!issues.length) {
                vscode.window.showInformationMessage('No issues loaded to save. Fetch issues first.');
                return;
            }
            
            const result = await saveIssuesAsCSVWithProgress(
                jiraService,
                issues,
                { outputDirName: 'xray-tests', overwrite: true },
                `Saving test cases as CSV...`,
                (issue) => issue.fields?.issuetype?.name?.toLowerCase() === 'test'
            );
            
            if (result.savedCount === 0) {
                vscode.window.showInformationMessage('No Test issues found in the loaded set.');
            } else {
                showSaveResultMessage(result, 'Saved test cases as CSV to xray-tests folder');
            }
        } catch (err) {
            Logger.error('Failed to save test cases as CSV', err);
            vscode.window.showErrorMessage(`Failed saving test cases as CSV: ${(err as Error)?.message}`);
        }
    });

    // TLS diagnostics command (currently simplified)
    const diagnoseTlsCommand = vscode.commands.registerCommand('jiraTestAutomation.diagnoseTls', async () => {
        Logger.info('Command: jiraTestAutomation.diagnoseTls');
        vscode.window.showInformationMessage('TLS diagnostics disabled in simplified mode.');
    });

    // Toggle TLS verification (rejectUnauthorized)
    const toggleTlsVerificationCommand = vscode.commands.registerCommand('jiraTestAutomation.toggleTlsVerification', async () => {
        Logger.info('Command: jiraTestAutomation.toggleTlsVerification');
        try {
            const cfg = vscode.workspace.getConfiguration('jiraTestAutomation');
            const current = cfg.get<boolean>('rejectUnauthorized', true);
            await cfg.update('rejectUnauthorized', !current, vscode.ConfigurationTarget.Workspace);
            // Clear caches so new setting takes effect
            const { ConfigManager } = await import('../config/configManager.js');
            ConfigManager.clearCache();
            jiraService.clearCache();
            vscode.window.showInformationMessage(`JIRA TLS verification is now ${!current ? 'ENABLED' : 'DISABLED'} (workspace setting). Re-test connection.`);
        } catch (err) {
            Logger.error('Failed to toggle TLS verification', err);
            vscode.window.showErrorMessage(`Failed to toggle TLS verification: ${(err as Error)?.message}`);
        }
    });

    // Push test case markdown back to JIRA (Update Description + Test Steps)
    const pushTestCaseToJiraCommand = vscode.commands.registerCommand('jiraTestAutomation.pushTestCaseToJira', async (uri: vscode.Uri) => {
        Logger.info('Command: jiraTestAutomation.pushTestCaseToJira');
        try {
            if (!uri || !uri.fsPath) {
                vscode.window.showErrorMessage('No file selected. Right-click on a markdown or CSV file to push.');
                return;
            }
            
            const filePath = uri.fsPath;
            const fileContent = fs.readFileSync(filePath, 'utf8');
            const isCSV = filePath.endsWith('.csv');
            
            let issueKey: string | undefined;
            
            if (isCSV) {
                // Extract issue key from CSV filename (e.g., AP-6_Test_Case.csv)
                const fileNameMatch = filePath.match(/([A-Z]+-\d+)_/i);
                if (!fileNameMatch) {
                    issueKey = await vscode.window.showInputBox({
                        prompt: 'Enter the issue key for this test case',
                        placeHolder: 'AP-6'
                    });
                    if (!issueKey) return;
                } else {
                    issueKey = fileNameMatch[1];
                }
            } else {
                // Extract issue key from markdown title (e.g., "# AP-6: Order flow happy path")
                const titleMatch = fileContent.match(/^#\s+([A-Z]+\-\d+):/m);
                if (!titleMatch) {
                    vscode.window.showErrorMessage(`Could not extract issue key from markdown title. Expected format: # PROJ-123: Title`);
                    return;
                }
                issueKey = titleMatch[1];
            }
            
            Logger.info(`Extracted issue key: ${issueKey} from ${isCSV ? 'CSV filename' : 'markdown title'}`);
            
            // Verify this is a Test issue
            const issue = await jiraService.fetchIssues(undefined, issueKey);
            if (!issue || issue.length === 0) {
                vscode.window.showErrorMessage(`Issue ${issueKey} not found in JIRA.`);
                return;
            }
            
            const issueType = issue[0].fields?.issuetype?.name?.toLowerCase();
            if (issueType !== 'test') {
                vscode.window.showWarningMessage(`Issue ${issueKey} is not a Test type (found: ${issue[0].fields?.issuetype?.name}). Only Test issues can have test steps updated.`);
                return;
            }
            
            // Confirm with user before pushing
            const updateMessage = isCSV 
                ? `Push test steps from CSV to ${issueKey}?\n\nThis will update:\n- Test Steps (Xray)` 
                : `Push test case ${issueKey} to JIRA?\n\nThis will update:\n- Description\n- Test Steps (Xray)`;
            
            const confirm = await vscode.window.showWarningMessage(
                updateMessage,
                { modal: true },
                'Push to JIRA'
            );
            
            if (confirm !== 'Push to JIRA') {
                Logger.info('User cancelled push to JIRA');
                return;
            }
            
            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: `Pushing ${issueKey} to JIRA...`,
                cancellable: false
            }, async (progress) => {
                progress.report({ increment: 0, message: 'Updating test case...' });
                
                if (isCSV) {
                    await jiraService.updateTestCaseFromCSV(issueKey!, fileContent);
                } else {
                    await jiraService.updateTestCaseFromMarkdown(issueKey!, fileContent);
                }
                
                progress.report({ increment: 100, message: 'Complete' });
            });
            
            vscode.window.showInformationMessage(`✅ Successfully pushed test case ${issueKey} to JIRA`);
        } catch (err) {
            Logger.error('Failed to push test case to JIRA', err);
            vscode.window.showErrorMessage(`Failed to push test case: ${(err as Error)?.message}`);
        }
    });

// ...existing code...


    context.subscriptions.push(
        refreshCommand,
        fetchCommand,
        saveStoryCommand,
        saveTestCaseCommand,
        saveTestCaseAsCSVCommand,
        testConnectionCommand,
        openPanelCommand,
        saveAllStoriesCommand,
        saveAllTestCasesCommand,
        saveAllTestCasesAsCSVCommand,
        diagnoseTlsCommand,
        toggleTlsVerificationCommand,
        pushTestCaseToJiraCommand
    );
}
