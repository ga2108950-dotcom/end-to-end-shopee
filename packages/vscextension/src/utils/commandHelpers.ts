import * as vscode from 'vscode';

import { JiraIssue } from '../interfaces/jira';
import { Logger } from '../config/logger';
import { JiraService, SaveMarkdownOptions } from '../services/jiraService';

export interface SaveResult {
    savedCount: number;
    skippedCount: number;
    errors: string[];
}

/**
 * Helper to save multiple issues with progress notification
 */
export async function saveIssuesWithProgress(
    jiraService: JiraService,
    issues: JiraIssue[],
    options: SaveMarkdownOptions,
    progressTitle: string,
    filterPredicate?: (issue: JiraIssue) => boolean
): Promise<SaveResult> {
    const filtered = filterPredicate ? issues.filter(filterPredicate) : issues;
    
    let savedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];
    
    await vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: progressTitle,
            cancellable: false
        },
        async (progress) => {
            for (let i = 0; i < filtered.length; i++) {
                const issue = filtered[i];
                progress.report({
                    increment: (100 / filtered.length),
                    message: `Processing ${issue.key} (${i + 1}/${filtered.length})...`
                });
                
                try {
                    await jiraService.saveAsMarkdown(issue, options);
                    savedCount++;
                } catch (err) {
                    const errorMsg = (err as Error)?.message || String(err);
                    if (errorMsg.includes('No test steps found')) {
                        skippedCount++;
                        Logger.warn(`Skipped ${issue.key}: No test steps`);
                    } else {
                        errors.push(`${issue.key}: ${errorMsg}`);
                        Logger.error(`Failed to save ${issue.key}`, err);
                    }
                }
            }
        }
    );
    
    return { savedCount, skippedCount, errors };
}

/**
 * Helper to save multiple issues as CSV with progress notification
 */
export async function saveIssuesAsCSVWithProgress(
    jiraService: JiraService,
    issues: JiraIssue[],
    options: { outputDirName?: string; overwrite?: boolean },
    progressTitle: string,
    filterPredicate?: (issue: JiraIssue) => boolean
): Promise<SaveResult> {
    const filtered = filterPredicate ? issues.filter(filterPredicate) : issues;
    
    let savedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];
    
    await vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: progressTitle,
            cancellable: false
        },
        async (progress) => {
            for (let i = 0; i < filtered.length; i++) {
                const issue = filtered[i];
                progress.report({
                    increment: (100 / filtered.length),
                    message: `Processing ${issue.key} (${i + 1}/${filtered.length})...`
                });
                
                try {
                    await jiraService.saveAsCSV(issue, options);
                    savedCount++;
                } catch (err) {
                    const errorMsg = (err as Error)?.message || String(err);
                    if (errorMsg.includes('No test steps found')) {
                        skippedCount++;
                        Logger.warn(`Skipped ${issue.key}: No test steps`);
                    } else {
                        errors.push(`${issue.key}: ${errorMsg}`);
                        Logger.error(`Failed to save ${issue.key} as CSV`, err);
                    }
                }
            }
        }
    );
    
    return { savedCount, skippedCount, errors };
}

/**
 * Display result message after batch save operation
 */
export function showSaveResultMessage(
    result: SaveResult,
    successMessage: string
): void {
    let message = `${successMessage} (${result.savedCount} saved)`;
    
    if (result.skippedCount > 0) {
        message += `, ${result.skippedCount} skipped`;
    }
    
    if (result.errors.length > 0) {
        message += `, ${result.errors.length} failed`;
        vscode.window.showWarningMessage(message);
        Logger.error('Save errors:', result.errors.join('\\n'));
    } else {
        vscode.window.showInformationMessage(message);
    }
}
