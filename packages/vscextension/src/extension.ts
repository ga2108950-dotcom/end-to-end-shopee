import * as vscode from 'vscode';

import { registerCommands } from './commands';
import { registerConfluenceCommands } from './commands/confluenceCommands';
import { ConfigManager } from './config/configManager';
import { EnvLoader } from './config/envLoader';
import { Logger } from './config/logger';
import { UserStoryTreeDataProvider } from './providers/userStoryTreeDataProvider';
import { ConfluenceTreeDataProvider } from './providers/confluenceTreeDataProvider';
import { JiraService } from './services/jiraService';
import { ConfluenceService } from './services/confluenceService';


export function activate(context: vscode.ExtensionContext) {
    // Initialize logger first
    Logger.initialize(context);
    Logger.info('SE JIRA extension is now active.');

    // Provide context so loader can also check extension install dir
    EnvLoader.load(context);
    
    // Initialize JIRA service and tree view
    const jiraService = new JiraService();
    Logger.info('Using environment variables / VS Code settings only (file-based jira.config disabled).');
    const userStoryTreeDataProvider = new UserStoryTreeDataProvider(jiraService);

    // Set initial context - no issues loaded yet, connection not tested
    vscode.commands.executeCommand('setContext', 'jiraTestAutomation.hasIssues', false);
    vscode.commands.executeCommand('setContext', 'jiraTestAutomation.connectionTested', false);

    vscode.window.registerTreeDataProvider('jiraUserStories', userStoryTreeDataProvider);
    vscode.window.registerTreeDataProvider('jiraWelcome', userStoryTreeDataProvider);

    // Create JIRA status bar item
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.text = "$(search) Fetch SE JIRA Stories";
    statusBarItem.tooltip = "Open SE JIRA extension for Automation Query Builder";
    statusBarItem.command = 'jiraTestAutomation.fetchUserStories';
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);

    registerCommands(context, jiraService, userStoryTreeDataProvider);

    // Initialize Confluence integration if enabled
    const isConfluenceEnabled = ConfigManager.isConfluenceEnabled();
    Logger.info(`Confluence integration enabled: ${isConfluenceEnabled}`);
    
    if (isConfluenceEnabled) {
        try {
            const confluenceService = new ConfluenceService();
            const confluenceTreeDataProvider = new ConfluenceTreeDataProvider(confluenceService);

            // Set initial context for Confluence
            vscode.commands.executeCommand('setContext', 'confluenceExtension.enabled', true);
            vscode.commands.executeCommand('setContext', 'confluenceExtension.hasSpaces', false);
            vscode.commands.executeCommand('setContext', 'confluenceExtension.connectionTested', false);

            vscode.window.registerTreeDataProvider('confluenceSpaces', confluenceTreeDataProvider);
            vscode.window.registerTreeDataProvider('confluenceWelcome', confluenceTreeDataProvider);

            // Create Confluence status bar item
            const confluenceStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 99);
            confluenceStatusBarItem.text = "$(globe) Confluence";
            confluenceStatusBarItem.tooltip = "Fetch Confluence Spaces";
            confluenceStatusBarItem.command = 'confluenceExtension.fetchSpaces';
            confluenceStatusBarItem.show();
            context.subscriptions.push(confluenceStatusBarItem);

            registerConfluenceCommands(context, confluenceService, confluenceTreeDataProvider);
            Logger.info('Confluence integration initialized successfully.');
        } catch (err) {
            Logger.error('Failed to initialize Confluence integration', err);
            vscode.window.showWarningMessage('Confluence integration is enabled but failed to initialize. Check your settings.');
        }
    } else {
        // Register placeholder commands that show a message when Confluence is disabled
        Logger.info('Confluence integration is disabled. Registering placeholder commands.');
        vscode.commands.executeCommand('setContext', 'confluenceExtension.enabled', false);
        
        const showDisabledMessage = () => {
            vscode.window.showWarningMessage(
                'Confluence integration is disabled. Enable it by setting CONFLUENCE_ENABLED=true in your .env file.',
                'Enable Now'
            ).then(action => {
                if (action === 'Enable Now') {
                    vscode.window.showInformationMessage(
                        'Add "CONFLUENCE_ENABLED=true" to your .env file and reload the window.',
                        'Open Settings'
                    ).then(settingsAction => {
                        if (settingsAction === 'Open Settings') {
                            vscode.commands.executeCommand('workbench.action.openSettings', 'confluenceEnabled');
                        }
                    });
                }
            });
        };
        
        context.subscriptions.push(
            vscode.commands.registerCommand('confluenceExtension.testConnection', showDisabledMessage),
            vscode.commands.registerCommand('confluenceExtension.fetchSpaces', showDisabledMessage),
            vscode.commands.registerCommand('confluenceExtension.searchContent', showDisabledMessage)
        );
    }
}

export function deactivate() {
    
    Logger.info('JIRA Test Automation extension is now deactivated.');
}
