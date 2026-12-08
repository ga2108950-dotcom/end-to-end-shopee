import * as fs from 'fs';
import * as path from 'path';

import * as vscode from 'vscode';
import axios, { AxiosInstance } from 'axios';

import { ConfigManager } from '../config/configManager';
import { CONFLUENCE_ENDPOINTS, CONFLUENCE_HTTP, CONFLUENCE_DEFAULT_EXPAND, DEFAULT_CONFLUENCE_MAX_RESULTS } from '../config/confluenceConstants';
import { Logger } from '../config/logger';
import {
    ConfluenceContent,
    ConfluenceSearchResult,
    ConfluenceSpacesResult,
    ConfluenceConnectionTestResult,
    ConfluenceSpace,
    ConfluenceContentResult,
} from '../interfaces/confluence';
import { JiraErrorHandler } from '../utils/errorHandler';

export interface SaveConfluenceOptions {
    outputDirName?: string;
    overwrite?: boolean;
}

export class ConfluenceService {
    private client: AxiosInstance | null = null;
    private lastConfigHash: string | null = null;

    /**
     * Returns a catalog of Confluence REST endpoints used by this service.
     */
    getUsedApiEndpoints(): Array<{ name: string; method: string; template: string; purpose: string }> {
        return [
            { name: 'SELF', method: 'GET', template: CONFLUENCE_ENDPOINTS.SELF, purpose: 'Verify authentication / identify current user' },
            { name: 'SPACES', method: 'GET', template: CONFLUENCE_ENDPOINTS.SPACES, purpose: 'List all spaces' },
            { name: 'SPACE', method: 'GET', template: CONFLUENCE_ENDPOINTS.SPACE(':spaceKey'), purpose: 'Get a single space by key' },
            { name: 'CONTENT', method: 'GET', template: CONFLUENCE_ENDPOINTS.CONTENT, purpose: 'List content (pages, blog posts)' },
            { name: 'CONTENT_BY_ID', method: 'GET', template: CONFLUENCE_ENDPOINTS.CONTENT_BY_ID(':contentId'), purpose: 'Get a single content item by ID' },
            { name: 'SEARCH_CQL', method: 'GET', template: CONFLUENCE_ENDPOINTS.SEARCH_CQL, purpose: 'Search content using CQL' },
        ];
    }

    /**
     * Clear the client cache to force reinitialization
     */
    clearCache(): void {
        this.client = null;
        this.lastConfigHash = null;
        Logger.debug('ConfluenceService: Client cache cleared');
    }

    /**
     * Get the current resolved Confluence configuration
     */
    getConfig() {
        return ConfigManager.resolveConfluenceConfig();
    }

    private ensureClient(): AxiosInstance {
        try {
            const cfg = ConfigManager.resolveConfluenceConfig();
            const hash = JSON.stringify(cfg);
            
            if (!this.client || hash !== this.lastConfigHash) {
                const headers: Record<string, string> = { 
                    'Accept': CONFLUENCE_HTTP.ACCEPT,
                    'Content-Type': CONFLUENCE_HTTP.CONTENT_TYPE
                };
                
                // Bearer token authentication for PAT
                if (cfg.authMode === 'bearer') {
                    headers['Authorization'] = `Bearer ${cfg.tokenOrPassword}`;
                    Logger.debug('Using Bearer token authentication for Confluence');
                } else if (cfg.authMode === 'basic') {
                    const user = cfg.username || '';
                    const token = cfg.tokenOrPassword || '';
                    const encodedToken = Buffer.from(`${user}:${token}`).toString('base64');
                    headers['Authorization'] = `Basic ${encodedToken}`;
                    Logger.debug('Using Basic authentication for Confluence');
                } else {
                    throw new Error('Invalid authentication mode. Expected bearer or basic.');
                }
                
                const httpsAgent = ConfigManager.buildHttpsAgent(cfg);
                
                this.client = axios.create({
                    baseURL: cfg.baseUrl.replace(/\/$/, ''),
                    headers,
                    httpsAgent,
                    timeout: CONFLUENCE_HTTP.TIMEOUT_MS,
                    validateStatus: s => s >= 200 && s < 400,
                    maxRedirects: 5,
                    transitional: {
                        clarifyTimeoutError: true
                    }
                });
                
                this.lastConfigHash = hash;
                Logger.info('ConfluenceService: HTTP client initialized.');
            }
            
            return this.client;
        } catch (err) {
            Logger.error('Failed to initialize Confluence client', err);
            throw err;
        }
    }

    /**
     * Test Confluence connection
     */
    async testConnection(): Promise<ConfluenceConnectionTestResult> {
        try {
            const cfg = ConfigManager.resolveConfluenceConfig();
            Logger.debug(`Testing Confluence connection to: ${cfg.baseUrl}`);
            
            const client = this.ensureClient();
            const resp = await client.get(CONFLUENCE_ENDPOINTS.SELF);
            
            if (resp.status === 200) {
                Logger.info('Confluence connection test successful');
                return { 
                    success: true, 
                    message: `Authenticated as ${resp.data?.displayName || resp.data?.username || 'Unknown User'}` 
                };
            }
            
            return { success: false, message: `Unexpected status ${resp.status}` };
        } catch (err: unknown) {
            Logger.error('Confluence connection test failed', err);
            
            const errorMessage = JiraErrorHandler.extractMessage(err);
            const e = err as { code?: string; response?: { data?: unknown } };
            
            if (JiraErrorHandler.isSSLError(err)) {
                return { 
                    success: false, 
                    message: `${errorMessage}\n\nTo fix: Set "rejectUnauthorized": false in settings or .env file`, 
                    details: e.response?.data 
                };
            }
            
            return { success: false, message: errorMessage, details: e.response?.data };
        }
    }

    /**
     * Fetch all spaces
     */
    async fetchSpaces(start = 0, limit = DEFAULT_CONFLUENCE_MAX_RESULTS): Promise<ConfluenceSpace[]> {
        try {
            const client = this.ensureClient();
            Logger.info(`Fetching Confluence spaces (start=${start}, limit=${limit})`);
            
            const resp = await client.get(CONFLUENCE_ENDPOINTS.SPACES, {
                params: { start, limit, expand: 'description' }
            });
            
            const data: ConfluenceSpacesResult = resp.data;
            return data.results || [];
        } catch (err: unknown) {
            Logger.error('fetchSpaces failed', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Fetch a single space by key
     */
    async fetchSpace(spaceKey: string): Promise<ConfluenceSpace> {
        try {
            const client = this.ensureClient();
            Logger.info(`Fetching Confluence space: ${spaceKey}`);
            
            const resp = await client.get(CONFLUENCE_ENDPOINTS.SPACE(spaceKey), {
                params: { expand: 'description' }
            });
            
            return resp.data as ConfluenceSpace;
        } catch (err: unknown) {
            Logger.error(`fetchSpace failed for ${spaceKey}`, err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Fetch content from a specific space
     */
    async fetchSpaceContent(spaceKey: string, start = 0, limit = DEFAULT_CONFLUENCE_MAX_RESULTS): Promise<ConfluenceContent[]> {
        try {
            const client = this.ensureClient();
            Logger.info(`Fetching content for space ${spaceKey} (start=${start}, limit=${limit})`);
            
            // First get the list of content IDs
            const resp = await client.get(CONFLUENCE_ENDPOINTS.SPACE_CONTENT(spaceKey), {
                params: {
                    start,
                    limit,
                    expand: 'page.id,page.title,page.type'
                }
            });
            
            const data: ConfluenceContentResult = resp.data;
            const contentList = data.results || [];
            
            if (contentList.length === 0) {
                return [];
            }
            
            Logger.info(`Found ${contentList.length} items in space, fetching full content with body...`);
            
            // Then fetch full content for each to ensure body is included
            const fullContents: ConfluenceContent[] = [];
            for (const item of contentList) {
                try {
                    const fullContent = await this.fetchContentById(item.id);
                    fullContents.push(fullContent);
                } catch (err) {
                    Logger.warn(`Failed to fetch full content for ${item.id}, using partial data`, err);
                    fullContents.push(item);
                }
            }
            
            return fullContents;
        } catch (err: unknown) {
            Logger.error(`fetchSpaceContent failed for ${spaceKey}`, err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Fetch a single content item by ID with full body content
     */
    async fetchContentById(contentId: string): Promise<ConfluenceContent> {
        try {
            const client = this.ensureClient();
            Logger.debug(`Fetching Confluence content by ID: ${contentId}`);
            
            const expandParams = CONFLUENCE_DEFAULT_EXPAND.join(',');
            Logger.debug(`Using expand parameters: ${expandParams}`);
            
            const resp = await client.get(CONFLUENCE_ENDPOINTS.CONTENT_BY_ID(contentId), {
                params: { expand: expandParams }
            });
            
            const content = resp.data as ConfluenceContent;
            Logger.debug(`Fetched content ${contentId}: title="${content.title}", has body=${!!content.body}`);
            
            return content;
        } catch (err: unknown) {
            Logger.error(`fetchContentById failed for ${contentId}`, err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Search Confluence content using CQL (Confluence Query Language)
     * Example CQL: "type=page and space=DEV and title~'test'"
     * Note: This method fetches full content for each result to ensure body content is included
     */
    async searchContent(cql: string, start = 0, limit = DEFAULT_CONFLUENCE_MAX_RESULTS): Promise<ConfluenceContent[]> {
        try {
            const client = this.ensureClient();
            Logger.info(`Searching Confluence with CQL: ${cql}`);
            
            // First, search to get IDs
            const resp = await client.get(CONFLUENCE_ENDPOINTS.SEARCH_CQL, {
                params: {
                    cql,
                    start,
                    limit,
                    expand: 'content.id,content.type,content.title,content.space'
                }
            });
            
            const data: ConfluenceSearchResult = resp.data;
            const searchResults = data.results || [];
            
            if (searchResults.length === 0) {
                Logger.info('No search results found');
                return [];
            }
            
            Logger.info(`Found ${searchResults.length} items, fetching full content...`);
            
            // Then fetch full content for each result to ensure body is included
            const fullContents: ConfluenceContent[] = [];
            for (const result of searchResults) {
                try {
                    const fullContent = await this.fetchContentById(result.content.id);
                    fullContents.push(fullContent);
                    
                    Logger.debug(`Fetched content ${fullContent.id}: has body.storage=${!!fullContent.body?.storage?.value}, has body.view=${!!fullContent.body?.view?.value}`);
                } catch (err) {
                    Logger.warn(`Failed to fetch full content for ${result.content.id}, using search result`, err);
                    fullContents.push(result.content);
                }
            }
            
            return fullContents;
        } catch (err: unknown) {
            Logger.error('searchContent failed', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Fetch child pages of a content item with full body content
     */
    async fetchChildPages(contentId: string, start = 0, limit = DEFAULT_CONFLUENCE_MAX_RESULTS): Promise<ConfluenceContent[]> {
        try {
            const client = this.ensureClient();
            Logger.info(`Fetching child pages for content ${contentId}`);
            
            const resp = await client.get(CONFLUENCE_ENDPOINTS.CONTENT_CHILDREN_PAGE(contentId), {
                params: {
                    start,
                    limit,
                    expand: 'page.id,page.title,page.type'
                }
            });
            
            const data: ConfluenceContentResult = resp.data;
            const childList = data.results || [];
            
            if (childList.length === 0) {
                return [];
            }
            
            Logger.info(`Found ${childList.length} child pages, fetching full content...`);
            
            // Fetch full content for each child
            const fullChildren: ConfluenceContent[] = [];
            for (const child of childList) {
                try {
                    const fullContent = await this.fetchContentById(child.id);
                    fullChildren.push(fullContent);
                } catch (err) {
                    Logger.warn(`Failed to fetch full content for child ${child.id}`, err);
                    fullChildren.push(child);
                }
            }
            
            return fullChildren;
        } catch (err: unknown) {
            Logger.error(`fetchChildPages failed for ${contentId}`, err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Recursively fetch all descendant pages of a content item
     * @param contentId The parent content ID
     * @param maxDepth Maximum depth to traverse (default: 10)
     * @param currentDepth Current depth in recursion
     */
    async fetchAllDescendants(
        contentId: string, 
        maxDepth = 10, 
        currentDepth = 0
    ): Promise<ConfluenceContent[]> {
        if (currentDepth >= maxDepth) {
            Logger.warn(`Max depth ${maxDepth} reached, stopping recursion`);
            return [];
        }
        
        try {
            const children = await this.fetchChildPages(contentId, 0, 100);
            
            if (children.length === 0) {
                return [];
            }
            
            Logger.info(`Found ${children.length} children at depth ${currentDepth} for page ${contentId}`);
            
            // Collect all descendants recursively
            const allDescendants: ConfluenceContent[] = [...children];
            
            for (const child of children) {
                const grandchildren = await this.fetchAllDescendants(child.id, maxDepth, currentDepth + 1);
                allDescendants.push(...grandchildren);
            }
            
            return allDescendants;
        } catch (err: unknown) {
            Logger.error(`fetchAllDescendants failed for ${contentId}`, err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Fetch a page and all its child/descendant pages
     * @param contentId The parent page ID
     * @param includeParent Whether to include the parent page in results
     * @param maxDepth Maximum depth to traverse
     */
    async fetchPageWithChildren(
        contentId: string, 
        includeParent = true,
        maxDepth = 10
    ): Promise<ConfluenceContent[]> {
        try {
            Logger.info(`Fetching page ${contentId} with all children (maxDepth=${maxDepth})`);
            
            const results: ConfluenceContent[] = [];
            
            // Fetch the parent page if requested
            if (includeParent) {
                const parent = await this.fetchContentById(contentId);
                results.push(parent);
            }
            
            // Fetch all descendants
            const descendants = await this.fetchAllDescendants(contentId, maxDepth);
            results.push(...descendants);
            
            Logger.info(`Total pages fetched: ${results.length} (parent + ${descendants.length} descendants)`);
            
            return results;
        } catch (err: unknown) {
            Logger.error(`fetchPageWithChildren failed for ${contentId}`, err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Save Confluence content as markdown file
     */
    async saveAsMarkdown(content: ConfluenceContent, opts?: SaveConfluenceOptions): Promise<void> {
        const options: Required<SaveConfluenceOptions> = {
            outputDirName: 'confluence-pages',
            overwrite: true,
            ...(opts || {})
        } as Required<SaveConfluenceOptions>;

        try {
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
            if (!workspaceFolder) {
                throw new Error('No workspace folder open.');
            }

            const pagesDir = this.getPagesDirectory(workspaceFolder, options.outputDirName);
            const safeTitle = this.sanitizeTitle(content.title);
            const filePath = path.join(pagesDir, `${content.id}_${safeTitle}.md`);

            if (!options.overwrite && fs.existsSync(filePath)) {
                Logger.info(`Skipping write (overwrite disabled): ${filePath}`);
                return;
            }

            const markdown = this.renderContentMarkdown(content);
            fs.writeFileSync(filePath, markdown, 'utf8');
            
            Logger.info(`Saved Confluence page markdown: ${filePath}`);
        } catch (err) {
            Logger.error('Failed to save Confluence page markdown', err);
            vscode.window.showErrorMessage(`Failed to save page: ${JiraErrorHandler.extractMessage(err)}`);
        }
    }

    /**
     * Render Confluence content as markdown
     */
    private renderContentMarkdown(content: ConfluenceContent): string {
        const space = content.space;
        const version = content.version;
        
        let md = `# ${content.title}\n\n`;
        
        if (space) {
            md += `**Space:** ${space.name} (${space.key})  \n`;
        }
        
        md += `**Type:** ${content.type}  \n`;
        md += `**Status:** ${content.status}  \n`;
        
        if (version) {
            md += `**Version:** ${version.number}  \n`;
            md += `**Last Updated:** ${version.when}  \n`;
            if (version.by) {
                md += `**Updated By:** ${version.by.displayName}  \n`;
            }
        }
        
        if (content._links?.webui) {
            const baseUrl = ConfigManager.resolveConfluenceConfig().baseUrl;
            md += `**URL:** ${baseUrl}${content._links.webui}  \n`;
        }
        
        md += `\n---\n\n`;
        
        // Debug logging
        Logger.debug(`Rendering content ${content.id}: has body=${!!content.body}, has body.view=${!!content.body?.view}, has body.storage=${!!content.body?.storage}`);
        
        // Add content body
        if (content.body?.storage?.value) {
            md += `## Content\n\n`;
            const htmlContent = content.body.storage.value;
            const plainText = this.htmlToMarkdown(htmlContent);
            md += plainText;
            Logger.debug(`Rendered ${plainText.length} characters from body.storage`);
        } else if (content.body?.view?.value) {
            md += `## Content\n\n`;
            const htmlContent = content.body.view.value;
            const plainText = this.htmlToMarkdown(htmlContent);
            md += plainText;
            Logger.debug(`Rendered ${plainText.length} characters from body.view`);
        } else if (content.body?.export_view?.value) {
            md += `## Content\n\n`;
            const htmlContent = content.body.export_view.value;
            const plainText = this.htmlToMarkdown(htmlContent);
            md += plainText;
            Logger.debug(`Rendered ${plainText.length} characters from body.export_view`);
        } else {
            Logger.warn(`No body content available for page ${content.id} (${content.title})`);
            md += `*No content body available*\n\n`;
            md += `> **Note:** This page may be empty, or the content was not included in the API response.\n`;
            md += `> Try fetching this page directly by ID using CQL: \`id = ${content.id}\`\n`;
        }
        
        return md;
    }

    /**
     * Simple HTML to Markdown converter
     */
    private htmlToMarkdown(html: string): string {
        let md = html;
        
        // Remove HTML tags but preserve some structure
        md = md.replace(/<br\s*\/?>/gi, '\n');
        md = md.replace(/<\/p>/gi, '\n\n');
        md = md.replace(/<p>/gi, '');
        md = md.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n');
        md = md.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n');
        md = md.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n');
        md = md.replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n');
        md = md.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
        md = md.replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**');
        md = md.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
        md = md.replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*');
        md = md.replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`');
        md = md.replace(/<a[^>]*href=["'](.*?)["'][^>]*>(.*?)<\/a>/gi, '[$2]($1)');
        md = md.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');
        md = md.replace(/<ul[^>]*>/gi, '\n');
        md = md.replace(/<\/ul>/gi, '\n');
        md = md.replace(/<ol[^>]*>/gi, '\n');
        md = md.replace(/<\/ol>/gi, '\n');
        
        // Remove remaining HTML tags
        md = md.replace(/<[^>]+>/g, '');
        
        // Decode HTML entities
        md = md.replace(/&nbsp;/g, ' ');
        md = md.replace(/&amp;/g, '&');
        md = md.replace(/&lt;/g, '<');
        md = md.replace(/&gt;/g, '>');
        md = md.replace(/&quot;/g, '"');
        md = md.replace(/&#39;/g, "'");
        
        // Clean up excessive newlines
        md = md.replace(/\n{3,}/g, '\n\n');
        
        return md.trim();
    }

    private getPagesDirectory(workspace: string, dirName: string): string {
        const full = path.join(workspace, dirName);
        if (!fs.existsSync(full)) {
            fs.mkdirSync(full, { recursive: true });
        }
        return full;
    }

    private sanitizeTitle(title: string): string {
        return title.replace(/[^a-z0-9-]+/gi, '_').slice(0, 80);
    }
}
