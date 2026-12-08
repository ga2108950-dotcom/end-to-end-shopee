import * as vscode from 'vscode';

import { Logger } from '../config/logger';
import { JiraIssue } from '../interfaces/jira';
import { JiraService } from '../services/jiraService';

export class UserStoryTreeItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly issue?: JiraIssue
    ) {
        super(label, collapsibleState);
        this.tooltip = this.label;
        
        if (issue) {
            // Show both status and issue type in description (compact)
            this.description = `${issue.fields.status.name} · ${issue.fields.issuetype.name}`;
            this.id = issue.key;
            this.iconPath = this.getIconForStatus(issue.fields.status.name);
            // Set contextValue based on issue type
            const issueType = issue.fields.issuetype.name?.toLowerCase();
            this.contextValue = issueType === 'test' ? 'testIssue' : 'storyIssue';
            // Rich tooltip with key, type, status
            this.tooltip = `${issue.key}\nType: ${issue.fields.issuetype.name}\nStatus: ${issue.fields.status.name}`;
        }
    }
    
    private getIconForStatus(status: string): vscode.ThemeIcon {
        const lowercaseStatus = status.toLowerCase();
        if (lowercaseStatus.includes('done') || lowercaseStatus.includes('complete')) {
            return new vscode.ThemeIcon('check');
        } else if (lowercaseStatus.includes('progress') || lowercaseStatus.includes('review')) {
            return new vscode.ThemeIcon('sync');
        } else {
            return new vscode.ThemeIcon('circle-outline');
        }
    }
}

export class UserStoryTreeDataProvider implements vscode.TreeDataProvider<UserStoryTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<UserStoryTreeItem | undefined | null | void> = new vscode.EventEmitter<UserStoryTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<UserStoryTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;
    
    private issues: JiraIssue[] = [];
    
    constructor(private jiraService: JiraService) {}
    
    async refresh(projectKey?: string, issueId?: string): Promise<JiraIssue[]> {
        try {
            Logger.info('Refreshing user stories tree view...');
            this.issues = await this.jiraService.fetchIssues(projectKey, issueId);
            vscode.commands.executeCommand('setContext', 'jiraTestAutomation.hasIssues', this.issues.length > 0);
            this._onDidChangeTreeData.fire();
            return this.issues;
        } catch (error) {
            Logger.error('Refresh user stories error:', error);
            vscode.commands.executeCommand('setContext', 'jiraTestAutomation.hasIssues', false);
            this._onDidChangeTreeData.fire();
            throw error;
        }
    }

    async refreshWithJQL(jql: string): Promise<JiraIssue[]> {
        try {
            Logger.info('Refreshing user stories tree view with JQL...');
            this.issues = await this.jiraService.fetchIssuesByJQL(jql);
            vscode.commands.executeCommand('setContext', 'jiraTestAutomation.hasIssues', this.issues.length > 0);
            this._onDidChangeTreeData.fire();
            return this.issues;
        } catch (error) {
            Logger.error('Refresh user stories with JQL error:', error);
            vscode.commands.executeCommand('setContext', 'jiraTestAutomation.hasIssues', false);
            this._onDidChangeTreeData.fire();
            throw error;
        }
    }

    getTreeItem(element: UserStoryTreeItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: UserStoryTreeItem): Thenable<UserStoryTreeItem[]> {
        if (element) {
            // We don't have child items for now
            return Promise.resolve([]);
        } else {
            return Promise.resolve(this.getIssues());
        }
    }
    
    private getIssues(): UserStoryTreeItem[] {
        if (this.issues.length === 0) {
            // Return empty array to let the welcome view show
            return [];
        }
        
        return this.issues.map(issue => new UserStoryTreeItem(
            // Include issue type short tag before summary for quick scanning
            `[${issue.fields.issuetype.name}] ${issue.key}: ${issue.fields.summary}`,
            vscode.TreeItemCollapsibleState.None,
            issue
        ));
    }

    getAllIssues(): Promise<JiraIssue[]> {
        return Promise.resolve(this.issues);
    }
}
