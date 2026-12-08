import * as vscode from 'vscode';

import { ConfluenceContent, ConfluenceSpace } from '../interfaces/confluence';
import { Logger } from '../config/logger';
import { ConfluenceService } from '../services/confluenceService';

export class ConfluenceTreeItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly content?: ConfluenceContent,
        public readonly space?: ConfluenceSpace,
        public readonly itemType?: 'space' | 'page' | 'root',
        public readonly hasChildren?: boolean
    ) {
        super(label, collapsibleState);
        
        if (content) {
            this.tooltip = `${content.title} (${content.type})${hasChildren ? ' - has child pages' : ''}`;
            this.description = content.type;
            this.contextValue = content.type === 'page' ? 'confluencePage' : 'confluenceContent';
            
            // Set icon based on content type and whether it has children
            if (content.type === 'page') {
                if (hasChildren) {
                    this.iconPath = new vscode.ThemeIcon('folder-library');
                } else {
                    this.iconPath = new vscode.ThemeIcon('file-text');
                }
            } else if (content.type === 'blogpost') {
                this.iconPath = new vscode.ThemeIcon('note');
            }
        } else if (space) {
            this.tooltip = `Space: ${space.name}`;
            this.description = space.key;
            this.contextValue = 'confluenceSpace';
            this.iconPath = new vscode.ThemeIcon('folder');
        } else if (itemType === 'root') {
            this.contextValue = 'confluenceRoot';
            this.iconPath = new vscode.ThemeIcon('globe');
        }
    }
}

export class ConfluenceTreeDataProvider implements vscode.TreeDataProvider<ConfluenceTreeItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<ConfluenceTreeItem | undefined | null | void> = new vscode.EventEmitter<ConfluenceTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<ConfluenceTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

    private spaces: ConfluenceSpace[] = [];
    private contentBySpace: Map<string, ConfluenceContent[]> = new Map();
    private childrenByParent: Map<string, ConfluenceContent[]> = new Map();
    private pagesWithChildren: Set<string> = new Set();

    constructor(private confluenceService: ConfluenceService) {}

    refresh(): void {
        Logger.info('Refreshing Confluence tree view');
        this._onDidChangeTreeData.fire();
    }

    clearAll(): void {
        this.spaces = [];
        this.contentBySpace.clear();
        this.childrenByParent.clear();
        this.pagesWithChildren.clear();
        this._onDidChangeTreeData.fire();
    }

    async refreshWithSpaces(): Promise<void> {
        try {
            Logger.info('Fetching Confluence spaces...');
            this.spaces = await this.confluenceService.fetchSpaces(0, 100);
            this.contentBySpace.clear();
            this.childrenByParent.clear();
            this.pagesWithChildren.clear();
            Logger.info(`Loaded ${this.spaces.length} Confluence spaces`);
            this._onDidChangeTreeData.fire();
            
            // Update context to show items are loaded
            vscode.commands.executeCommand('setContext', 'confluenceExtension.hasSpaces', this.spaces.length > 0);
        } catch (err) {
            Logger.error('Failed to fetch Confluence spaces', err);
            vscode.window.showErrorMessage(`Failed to fetch spaces: ${(err as Error)?.message}`);
        }
    }

    async refreshWithSpace(spaceKey: string): Promise<void> {
        try {
            Logger.info(`Fetching specific Confluence space: ${spaceKey}`);
            const space = await this.confluenceService.fetchSpace(spaceKey);
            this.spaces = [space];
            this.contentBySpace.clear();
            this.childrenByParent.clear();
            this.pagesWithChildren.clear();
            
            // Immediately load content for the space
            const content = await this.confluenceService.fetchSpaceContent(spaceKey, 0, 50);
            this.contentBySpace.set(spaceKey, content);
            
            // Check which pages have children
            await this.checkForChildPages(content);
            
            Logger.info(`Loaded space ${spaceKey} with ${content.length} items`);
            this._onDidChangeTreeData.fire();
            
            // Update context to show items are loaded
            vscode.commands.executeCommand('setContext', 'confluenceExtension.hasSpaces', true);
            vscode.window.showInformationMessage(`Loaded space "${space.name}" with ${content.length} pages`);
        } catch (err) {
            Logger.error(`Failed to fetch Confluence space: ${spaceKey}`, err);
            vscode.window.showErrorMessage(`Failed to fetch space: ${(err as Error)?.message}`);
        }
    }

    /**
     * Check which pages have child pages
     */
    private async checkForChildPages(pages: ConfluenceContent[]): Promise<void> {
        for (const page of pages) {
            try {
                const children = await this.confluenceService.fetchChildPages(page.id, 0, 1);
                if (children.length > 0) {
                    this.pagesWithChildren.add(page.id);
                }
            } catch (err) {
                // Ignore errors when checking for children
                Logger.debug(`Could not check children for ${page.id}: ${(err as Error)?.message}`);
            }
        }
    }

    async refreshSpaceContent(spaceKey: string): Promise<void> {
        try {
            Logger.info(`Fetching content for space: ${spaceKey}`);
            const content = await this.confluenceService.fetchSpaceContent(spaceKey, 0, 50);
            this.contentBySpace.set(spaceKey, content);
            
            // Check which pages have children
            await this.checkForChildPages(content);
            
            Logger.info(`Loaded ${content.length} items for space ${spaceKey}`);
            this._onDidChangeTreeData.fire();
        } catch (err) {
            Logger.error(`Failed to fetch content for space ${spaceKey}`, err);
            vscode.window.showErrorMessage(`Failed to fetch content: ${(err as Error)?.message}`);
        }
    }

    /**
     * Fetch child pages for a specific content item
     */
    async fetchChildPagesForContent(contentId: string): Promise<ConfluenceContent[]> {
        try {
            Logger.info(`Fetching child pages for content: ${contentId}`);
            const children = await this.confluenceService.fetchChildPages(contentId, 0, 100);
            this.childrenByParent.set(contentId, children);
            
            // Check which children have their own children
            await this.checkForChildPages(children);
            
            Logger.info(`Loaded ${children.length} child pages for content ${contentId}`);
            this._onDidChangeTreeData.fire();
            return children;
        } catch (err) {
            Logger.error(`Failed to fetch child pages for ${contentId}`, err);
            vscode.window.showErrorMessage(`Failed to fetch child pages: ${(err as Error)?.message}`);
            return [];
        }
    }

    /**
     * Fetch a page and all its descendants, adding them to the tree
     */
    async fetchPageWithAllChildren(contentId: string): Promise<ConfluenceContent[]> {
        try {
            Logger.info(`Fetching page ${contentId} with all descendants`);
            const allPages = await this.confluenceService.fetchPageWithChildren(contentId, true, 10);
            
            if (allPages.length === 0) {
                vscode.window.showWarningMessage(`No pages found for content ID: ${contentId}`);
                return [];
            }
            
            // Get space info from the first page
            const firstPage = allPages[0];
            const spaceKey = firstPage.space?.key || 'unknown';
            const spaceName = firstPage.space?.name || spaceKey;
            
            // Create or update space in spaces list
            if (!this.spaces.find(s => s.key === spaceKey)) {
                this.spaces.push({
                    id: firstPage.space?.id || spaceKey,
                    key: spaceKey,
                    name: spaceName,
                    type: 'global',
                    _links: firstPage.space?._links
                });
            }
            
            // Store all pages
            this.contentBySpace.set(spaceKey, allPages);
            
            // Build parent-child relationships
            this.childrenByParent.clear();
            for (const page of allPages) {
                if (page.ancestors && page.ancestors.length > 0) {
                    const parentId = page.ancestors[page.ancestors.length - 1].id;
                    if (!this.childrenByParent.has(parentId)) {
                        this.childrenByParent.set(parentId, []);
                    }
                    this.childrenByParent.get(parentId)!.push(page);
                    this.pagesWithChildren.add(parentId);
                }
            }
            
            Logger.info(`Loaded page with ${allPages.length} total pages (including descendants)`);
            
            // CRITICAL: Set context to show the tree view
            vscode.commands.executeCommand('setContext', 'confluenceExtension.hasSpaces', true);
            
            // Fire tree refresh
            this._onDidChangeTreeData.fire();
            
            return allPages;
        } catch (err) {
            Logger.error(`Failed to fetch page with children: ${contentId}`, err);
            vscode.window.showErrorMessage(`Failed to fetch page with children: ${(err as Error)?.message}`);
            return [];
        }
    }

    async searchContent(cql: string): Promise<void> {
        try {
            Logger.info(`Searching Confluence with CQL: ${cql}`);
            const results = await this.confluenceService.searchContent(cql, 0, 100);
            
            if (results.length === 0) {
                vscode.window.showWarningMessage(`No results found for query: ${cql}`);
                return;
            }
            
            // Group results by space for better organization
            this.contentBySpace.clear();
            this.childrenByParent.clear();
            this.pagesWithChildren.clear();
            this.spaces = [];
            
            const spaceMap = new Map<string, { key: string; name: string; id: string }>();
            
            for (const content of results) {
                const spaceKey = content.space?.key || 'unknown';
                const spaceName = content.space?.name || spaceKey;
                const spaceId = content.space?.id || spaceKey;
                
                if (!this.contentBySpace.has(spaceKey)) {
                    this.contentBySpace.set(spaceKey, []);
                }
                this.contentBySpace.get(spaceKey)!.push(content);
                
                // Collect unique spaces
                if (!spaceMap.has(spaceKey)) {
                    spaceMap.set(spaceKey, { key: spaceKey, name: spaceName, id: spaceId });
                }
            }
            
            // Build spaces array from unique spaces
            spaceMap.forEach(space => {
                this.spaces.push({
                    id: space.id,
                    key: space.key,
                    name: space.name,
                    type: 'global'
                });
            });
            
            // Check which pages have children
            await this.checkForChildPages(results);
            
            Logger.info(`Found ${results.length} items matching search across ${this.spaces.length} space(s)`);
            
            // CRITICAL: Set context to show the tree view
            vscode.commands.executeCommand('setContext', 'confluenceExtension.hasSpaces', this.spaces.length > 0);
            
            // Fire tree refresh
            this._onDidChangeTreeData.fire();
            
            vscode.window.showInformationMessage(`Found ${results.length} items across ${this.spaces.length} space(s)`);
        } catch (err) {
            Logger.error('Failed to search Confluence', err);
            vscode.window.showErrorMessage(`Search failed: ${(err as Error)?.message}`);
        }
    }

    async searchPageInSpace(spaceKey: string, pageTitle: string): Promise<void> {
        try {
            Logger.info(`Searching for page "${pageTitle}" in space ${spaceKey}`);
            
            // Build CQL to search for page by title in specific space
            const cql = `space="${spaceKey}" AND type=page AND title~"${pageTitle}"`;
            const results = await this.confluenceService.searchContent(cql, 0, 50);
            
            if (results.length === 0) {
                vscode.window.showWarningMessage(`No pages found matching "${pageTitle}" in space ${spaceKey}`);
                return;
            }
            
            // Get the space info for display
            const space = await this.confluenceService.fetchSpace(spaceKey);
            this.spaces = [space];
            this.contentBySpace.clear();
            this.childrenByParent.clear();
            this.pagesWithChildren.clear();
            this.contentBySpace.set(spaceKey, results);
            
            // Check which pages have children
            await this.checkForChildPages(results);
            
            Logger.info(`Found ${results.length} page(s) matching "${pageTitle}" in space ${spaceKey}`);
            this._onDidChangeTreeData.fire();
            
            // Update context to show items are loaded
            vscode.commands.executeCommand('setContext', 'confluenceExtension.hasSpaces', true);
            
            if (results.length === 1) {
                vscode.window.showInformationMessage(`Found page: "${results[0].title}"`);
            } else {
                vscode.window.showInformationMessage(`Found ${results.length} pages matching "${pageTitle}"`);
            }
        } catch (err) {
            Logger.error(`Failed to search for page in space ${spaceKey}`, err);
            vscode.window.showErrorMessage(`Search failed: ${(err as Error)?.message}`);
        }
    }

    getAllContent(): ConfluenceContent[] {
        const allContent: ConfluenceContent[] = [];
        for (const contents of this.contentBySpace.values()) {
            allContent.push(...contents);
        }
        // Also include cached children
        for (const children of this.childrenByParent.values()) {
            for (const child of children) {
                if (!allContent.some(c => c.id === child.id)) {
                    allContent.push(child);
                }
            }
        }
        return allContent;
    }

    getTreeItem(element: ConfluenceTreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: ConfluenceTreeItem): Promise<ConfluenceTreeItem[]> {
        if (!element) {
            // Root level - show spaces
            if (this.spaces.length === 0) {
                return [];
            }
            return this.spaces.map(space => 
                new ConfluenceTreeItem(
                    space.name,
                    vscode.TreeItemCollapsibleState.Collapsed,
                    undefined,
                    space,
                    'space'
                )
            );
        }

        // Space level - show content
        if (element.space) {
            const spaceKey = element.space.key;
            let content = this.contentBySpace.get(spaceKey);
            
            // Lazy load content when space is expanded
            if (!content) {
                await this.refreshSpaceContent(spaceKey);
                content = this.contentBySpace.get(spaceKey);
            }
            
            if (!content || content.length === 0) {
                return [];
            }
            
            return content.map(item => {
                const hasChildren = this.pagesWithChildren.has(item.id);
                return new ConfluenceTreeItem(
                    item.title,
                    hasChildren ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None,
                    item,
                    undefined,
                    'page',
                    hasChildren
                );
            });
        }

        // Content level - show child pages
        if (element.content) {
            const contentId = element.content.id;
            let children = this.childrenByParent.get(contentId);
            
            // Lazy load children when page is expanded
            if (!children) {
                children = await this.fetchChildPagesForContent(contentId);
            }
            
            if (!children || children.length === 0) {
                return [];
            }
            
            return children.map(child => {
                const hasChildren = this.pagesWithChildren.has(child.id);
                return new ConfluenceTreeItem(
                    child.title,
                    hasChildren ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None,
                    child,
                    undefined,
                    'page',
                    hasChildren
                );
            });
        }

        return [];
    }
}
