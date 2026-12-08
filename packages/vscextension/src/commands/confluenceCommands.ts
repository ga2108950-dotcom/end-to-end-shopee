import * as vscode from 'vscode';

import { Logger } from '../config/logger';
import { ConfluenceService } from '../services/confluenceService';
import { ConfluenceTreeDataProvider, ConfluenceTreeItem } from '../providers/confluenceTreeDataProvider';
import { createConfluenceQueryWebview, ConfluenceQueryResult } from '../views/confluenceQueryWebview';

export function registerConfluenceCommands(
    context: vscode.ExtensionContext,
    confluenceService: ConfluenceService,
    treeDataProvider: ConfluenceTreeDataProvider
) {
    // Test Confluence connection
    const testConnectionCommand = vscode.commands.registerCommand('confluenceExtension.testConnection', async () => {
        Logger.info('Command: confluenceExtension.testConnection');
        const result = await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "Testing Confluence Connection...",
            cancellable: false
        }, async (progress) => {
            progress.report({ increment: 0, message: "Connecting to Confluence server..." });
            const testResult = await confluenceService.testConnection();
            progress.report({ increment: 100, message: "Complete" });
            return testResult;
        });
        
        if (result.success) {
            const action = await vscode.window.showInformationMessage(
                `✅ Confluence connection successful: ${result.message}`,
                'Fetch Spaces',
                'Close'
            );
            vscode.commands.executeCommand('setContext', 'confluenceExtension.connectionTested', true);
            if (action === 'Fetch Spaces') {
                await vscode.commands.executeCommand('confluenceExtension.fetchSpaces');
            }
        } else {
            vscode.window.showErrorMessage(`❌ Confluence connection failed: ${result.message}`);
            vscode.commands.executeCommand('setContext', 'confluenceExtension.connectionTested', false);
        }
    });

    // Unified Confluence Query Builder (combines space browse, CQL search, and page ID fetch)
    const queryBuilderCommand = vscode.commands.registerCommand('confluenceExtension.queryBuilder', async () => {
        Logger.info('Command: confluenceExtension.queryBuilder');
        
        createConfluenceQueryWebview(context, async (result: ConfluenceQueryResult) => {
            Logger.info(`Confluence query result: ${JSON.stringify(result)}`);
            
            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: "Fetching Confluence content...",
                cancellable: false
            }, async (progress) => {
                try {
                    switch (result.type) {
                        case 'space':
                            if (result.fetchAllPages) {
                                progress.report({ increment: 0, message: `Loading space ${result.spaceKey}...` });
                                await treeDataProvider.refreshWithSpace(result.spaceKey!);
                            } else if (result.pageTitle) {
                                progress.report({ increment: 0, message: `Searching for "${result.pageTitle}"...` });
                                await treeDataProvider.searchPageInSpace(result.spaceKey!, result.pageTitle);
                            }
                            break;
                            
                        case 'cql':
                            progress.report({ increment: 0, message: "Executing CQL search..." });
                            await treeDataProvider.searchContent(result.cql!);
                            break;
                            
                        case 'pageId':
                            progress.report({ increment: 0, message: `Fetching page ${result.pageId}...` });
                            if (result.fetchWithChildren) {
                                const pages = await treeDataProvider.fetchPageWithAllChildren(result.pageId!);
                                if (pages.length > 1) {
                                    vscode.window.showInformationMessage(`✅ Loaded ${pages.length} pages (1 parent + ${pages.length - 1} children)`);
                                }
                            } else {
                                // Fetch single page by ID using CQL
                                await treeDataProvider.searchContent(`id = ${result.pageId}`);
                            }
                            break;
                    }
                    
                    progress.report({ increment: 100, message: "Complete" });
                } catch (err) {
                    Logger.error('Query failed', err);
                    vscode.window.showErrorMessage(`Query failed: ${(err as Error)?.message}`);
                }
            });
        });
    });

    // Legacy command - redirect to unified query builder
    const fetchSpacesCommand = vscode.commands.registerCommand('confluenceExtension.fetchSpaces', async () => {
        Logger.info('Command: confluenceExtension.fetchSpaces (redirecting to queryBuilder)');
        await vscode.commands.executeCommand('confluenceExtension.queryBuilder');
    });

    // Legacy command - redirect to unified query builder
    const searchCommand = vscode.commands.registerCommand('confluenceExtension.searchContent', async () => {
        Logger.info('Command: confluenceExtension.searchContent (redirecting to queryBuilder)');
        await vscode.commands.executeCommand('confluenceExtension.queryBuilder');
    });

    // Refresh tree view
    const refreshCommand = vscode.commands.registerCommand('confluenceExtension.refresh', () => {
        Logger.info('Command: confluenceExtension.refresh');
        treeDataProvider.refresh();
    });

    // Save page as markdown
    const savePageCommand = vscode.commands.registerCommand('confluenceExtension.saveAsMarkdown', async (item: ConfluenceTreeItem) => {
        Logger.info('Command: confluenceExtension.saveAsMarkdown');
        if (item && item.content) {
            await confluenceService.saveAsMarkdown(item.content);
            vscode.window.showInformationMessage(`Page "${item.content.title}" saved as markdown.`);
        }
    });

    // Refresh and save page with full content
    const refreshAndSavePageCommand = vscode.commands.registerCommand('confluenceExtension.refreshAndSaveAsMarkdown', async (item: ConfluenceTreeItem) => {
        Logger.info('Command: confluenceExtension.refreshAndSaveAsMarkdown');
        if (item && item.content) {
            try {
                await vscode.window.withProgress({
                    location: vscode.ProgressLocation.Notification,
                    title: `Refreshing page content...`,
                    cancellable: false
                }, async (progress) => {
                    progress.report({ increment: 0, message: "Fetching full content..." });
                    
                    // Fetch fresh content with full body
                    const fullContent = await confluenceService.fetchContentById(item.content!.id);
                    
                    progress.report({ increment: 50, message: "Saving..." });
                    
                    // Save with full content
                    await confluenceService.saveAsMarkdown(fullContent);
                    
                    progress.report({ increment: 100, message: "Complete" });
                });
                
                vscode.window.showInformationMessage(`✅ Page "${item.content.title}" refreshed and saved with full content.`);
            } catch (err) {
                Logger.error('Failed to refresh and save page', err);
                vscode.window.showErrorMessage(`Failed to refresh page: ${(err as Error)?.message}`);
            }
        }
    });

    // Fetch child pages for a specific page
    const fetchChildPagesCommand = vscode.commands.registerCommand('confluenceExtension.fetchChildPages', async (item: ConfluenceTreeItem) => {
        Logger.info('Command: confluenceExtension.fetchChildPages');
        if (item && item.content) {
            try {
                await vscode.window.withProgress({
                    location: vscode.ProgressLocation.Notification,
                    title: `Fetching child pages...`,
                    cancellable: false
                }, async (progress) => {
                    progress.report({ increment: 0, message: "Loading child pages..." });
                    const children = await treeDataProvider.fetchChildPagesForContent(item.content!.id);
                    progress.report({ increment: 100, message: "Complete" });
                    return children;
                }).then(children => {
                    if (children.length === 0) {
                        vscode.window.showInformationMessage(`No child pages found for "${item.content!.title}".`);
                    } else {
                        vscode.window.showInformationMessage(`✅ Found ${children.length} child pages for "${item.content!.title}".`);
                    }
                });
            } catch (err) {
                Logger.error('Failed to fetch child pages', err);
                vscode.window.showErrorMessage(`Failed to fetch child pages: ${(err as Error)?.message}`);
            }
        }
    });

    // Fetch page with all descendants
    const fetchPageWithChildrenCommand = vscode.commands.registerCommand('confluenceExtension.fetchPageWithChildren', async (item: ConfluenceTreeItem) => {
        Logger.info('Command: confluenceExtension.fetchPageWithChildren');
        if (item && item.content) {
            try {
                const allPages = await vscode.window.withProgress({
                    location: vscode.ProgressLocation.Notification,
                    title: `Fetching page and all descendants...`,
                    cancellable: false
                }, async (progress) => {
                    progress.report({ increment: 0, message: "Loading page hierarchy..." });
                    const pages = await treeDataProvider.fetchPageWithAllChildren(item.content!.id);
                    progress.report({ increment: 100, message: "Complete" });
                    return pages;
                });
                
                if (allPages.length <= 1) {
                    vscode.window.showInformationMessage(`Page "${item.content.title}" has no child pages.`);
                } else {
                    vscode.window.showInformationMessage(`✅ Loaded ${allPages.length} pages (1 parent + ${allPages.length - 1} descendants).`);
                }
            } catch (err) {
                Logger.error('Failed to fetch page with children', err);
                vscode.window.showErrorMessage(`Failed to fetch page hierarchy: ${(err as Error)?.message}`);
            }
        }
    });

    // Save page and all child pages as markdown
    const savePageWithChildrenCommand = vscode.commands.registerCommand('confluenceExtension.savePageWithChildren', async (item: ConfluenceTreeItem) => {
        Logger.info('Command: confluenceExtension.savePageWithChildren');
        if (item && item.content) {
            try {
                await vscode.window.withProgress({
                    location: vscode.ProgressLocation.Notification,
                    title: `Saving page and all descendants...`,
                    cancellable: false
                }, async (progress) => {
                    progress.report({ increment: 0, message: "Fetching page hierarchy..." });
                    
                    // Fetch page with all descendants
                    const allPages = await confluenceService.fetchPageWithChildren(item.content!.id, true, 10);
                    
                    progress.report({ increment: 30, message: `Saving ${allPages.length} pages...` });
                    
                    let saved = 0;
                    for (const page of allPages) {
                        try {
                            await confluenceService.saveAsMarkdown(page);
                            saved++;
                            progress.report({ 
                                increment: (70 / allPages.length), 
                                message: `Saved ${saved}/${allPages.length}` 
                            });
                        } catch (err) {
                            Logger.warn(`Failed to save ${page.title}`, err);
                        }
                    }
                    
                    progress.report({ increment: 100, message: "Complete" });
                    return saved;
                }).then(saved => {
                    vscode.window.showInformationMessage(`✅ Saved ${saved} pages (parent + descendants) as markdown.`);
                });
            } catch (err) {
                Logger.error('Failed to save page with children', err);
                vscode.window.showErrorMessage(`Failed to save pages: ${(err as Error)?.message}`);
            }
        }
    });

    // Save all pages as markdown
    const saveAllPagesCommand = vscode.commands.registerCommand('confluenceExtension.saveAllPagesAsMarkdown', async () => {
        Logger.info('Command: confluenceExtension.saveAllPagesAsMarkdown');
        try {
            const allContent = treeDataProvider.getAllContent();
            if (!allContent.length) {
                vscode.window.showInformationMessage('No pages loaded to save. Fetch spaces first.');
                return;
            }
            
            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: `Saving ${allContent.length} pages...`,
                cancellable: false
            }, async (progress) => {
                let saved = 0;
                for (const content of allContent) {
                    try {
                        await confluenceService.saveAsMarkdown(content);
                        saved++;
                        progress.report({ 
                            increment: (100 / allContent.length), 
                            message: `Saved ${saved}/${allContent.length}` 
                        });
                    } catch (err) {
                        Logger.warn(`Failed to save ${content.title}`, err);
                    }
                }
                return saved;
            }).then(saved => {
                vscode.window.showInformationMessage(`✅ Saved ${saved} of ${allContent.length} pages as markdown.`);
            });
        } catch (err) {
            Logger.error('Failed to save all pages', err);
            vscode.window.showErrorMessage(`Failed saving pages: ${(err as Error)?.message}`);
        }
    });

    // Clear cache
    const clearCacheCommand = vscode.commands.registerCommand('confluenceExtension.clearCache', () => {
        Logger.info('Command: confluenceExtension.clearCache');
        confluenceService.clearCache();
        vscode.window.showInformationMessage('Confluence cache cleared.');
    });

    context.subscriptions.push(
        testConnectionCommand,
        queryBuilderCommand,
        fetchSpacesCommand,
        searchCommand,
        refreshCommand,
        savePageCommand,
        refreshAndSavePageCommand,
        fetchChildPagesCommand,
        fetchPageWithChildrenCommand,
        savePageWithChildrenCommand,
        saveAllPagesCommand,
        clearCacheCommand
    );
}
