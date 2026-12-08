import * as fs from 'fs';
import * as path from 'path';

import * as vscode from 'vscode';

import axios, { AxiosInstance } from 'axios';

import { ConfigManager } from '../config/configManager';
import { getJiraEndpoints, JIRA_DEFAULT_FIELDS, JIRA_HTTP, DEFAULT_MAX_RESULTS, EXTENDED_MAX_RESULTS } from '../config/jiraConstants';
// ---- Minimal Atlassian Document Format (ADF) subset types used for description updates ----
export interface AdfTextNode { type: 'text'; text: string; marks?: { type: string }[] }
export interface AdfParagraph { type: 'paragraph'; content: AdfTextNode[] }
export interface AdfHeading { type: 'heading'; attrs: { level: number }; content: AdfTextNode[] }
export interface AdfListItem { type: 'listItem'; content: AdfParagraph[] }
export interface AdfBulletList { type: 'bulletList'; content: AdfListItem[] }
export interface AdfDoc { type: 'doc'; version: 1; content: (AdfParagraph | AdfHeading | AdfBulletList)[] }
import { Logger } from '../config/logger';
import { JiraIssue, JiraSearchResult, ConnectionTestResult, XrayTestStep, JiraComment, JiraCommentResult, JiraIssueType } from '../interfaces/jira';
import { JiraErrorHandler } from '../utils/errorHandler';
import { XrayTransformer } from './xrayTransformer';

export interface SaveMarkdownOptions {
    includeComments?: boolean; // default true
    includeXraySteps?: boolean; // default true
    outputDirName?: string; // default 'user-stories'
    overwrite?: boolean; // default true (overwrite existing file)
}

export class JiraService {
    private client: AxiosInstance | null = null;
    private lastConfigHash: string | null = null;
    private isCloudMode: boolean = true; // Default to cloud, updated on ensureClient()

    /**
     * Get the appropriate Jira endpoints based on current configuration (Cloud vs Server/DC)
     */
    private getEndpoints() {
        return getJiraEndpoints(this.isCloudMode);
    }

    /**
     * Returns a catalog of Jira REST endpoints used by this service.
     * Helpful for auditing and documentation.
     */
    getUsedApiEndpoints(): Array<{ name: string; method: string; template: string; purpose: string }> {
        const endpoints = this.getEndpoints();
        return [
            { name: 'SELF', method: 'GET', template: endpoints.SELF, purpose: 'Verify authentication / identify current user' },
            { name: 'ISSUE', method: 'GET', template: endpoints.ISSUE(':issueIdOrKey'), purpose: 'Fetch a single issue by id or key' },
            { name: 'SEARCH', method: 'POST', template: endpoints.SEARCH, purpose: 'Search for issues via JQL' },
            { name: 'ISSUE_COMMENTS', method: 'GET', template: endpoints.ISSUE_COMMENTS(':issueIdOrKey'), purpose: 'List comments for an issue (paginated)' },
            { name: 'PROJECT_ISSUE_TYPES', method: 'GET', template: endpoints.PROJECT_ISSUE_TYPES(':projectKey'), purpose: 'List issue types & statuses for a project' },
            { name: 'XRAY_TEST', method: 'GET', template: endpoints.XRAY_TEST(':issueIdOrKey'), purpose: 'Fetch Xray test details' },
            { name: 'XRAY_TEST_STEPS', method: 'GET', template: endpoints.XRAY_TEST_STEPS(':issueIdOrKey'), purpose: 'Fetch Xray test steps' },
            { name: 'XRAY_CUSTOM_FIELDS', method: 'POST', template: endpoints.XRAY_CUSTOM_FIELDS, purpose: 'Create/update Xray test steps via custom fields' }
        ];
    }

    /**
     * Clear the client cache to force reinitialization with fresh configuration
     */
    clearCache(): void {
        this.client = null;
        this.lastConfigHash = null;
        this.isCloudMode = true; // Reset to default
        Logger.debug('JiraService: Client cache cleared');
    }

    private ensureClient(): AxiosInstance {
        try {
            const cfg = ConfigManager.resolveJiraConfig();
            const hash = JSON.stringify(cfg);
            if (!this.client || hash !== this.lastConfigHash) {
                const headers: Record<string, string> = { 'Accept': JIRA_HTTP.ACCEPT };
                
                // Store cloud mode for endpoint selection
                this.isCloudMode = cfg.isCloudMode;
                
                // Log the mode for debugging
                Logger.info(`Jira ${cfg.isCloudMode ? 'Cloud' : 'Server/DC'} mode active (API: ${cfg.isCloudMode ? 'v3' : 'v2'})`);
                
                // Simplified authentication - always use Bearer token for PAT
                if (cfg.authMode === 'bearer') {
                    headers['Authorization'] = `Bearer ${cfg.tokenOrPassword}`;
                    Logger.debug(`Using Bearer token authentication (${cfg.isCloudMode ? 'Cloud' : 'Server/DC'})`);
                } else if (cfg.authMode === 'basic') {
                    // Basic auth: username + API token (Cloud) or password (Server/DC)
                    const user = cfg.username || '';
                    const pw = cfg.tokenOrPassword || '';
                    const token = Buffer.from(`${user}:${pw}`).toString('base64');
                    headers['Authorization'] = `Basic ${token}`;
                    Logger.debug(`Using Basic authentication (${cfg.isCloudMode ? 'Cloud with API token' : 'Server/DC with API token/password'})`);
                } else {
                    throw new Error('Invalid authentication mode. Expected bearer or basic.');
                }
                
                // Use ConfigManager's HTTPS agent (handles TLS configuration)
                const httpsAgent = ConfigManager.buildHttpsAgent(cfg);
                this.client = axios.create({
                    baseURL: cfg.baseUrl.replace(/\/$/, ''),
                    headers,
                    httpsAgent,
                    timeout: JIRA_HTTP.TIMEOUT_MS,
                    validateStatus: s => s >= 200 && s < 400, // treat 3xx as ok for auth check
                    // Additional options to handle various network issues
                    maxRedirects: 5,
                    // Retry logic can be added here if needed
                    transitional: {
                        clarifyTimeoutError: true
                    }
                });
                this.lastConfigHash = hash;
                Logger.info('JiraService: HTTP client (re)initialized.');
            }
            return this.client;
        } catch (err) {
            Logger.error('Failed to initialize Jira client', err);
            throw err;
        }
    }

    async testConnection(): Promise<ConnectionTestResult> {
        try {
            const cfg = ConfigManager.resolveJiraConfig();
            Logger.debug(`Testing connection to: ${cfg.baseUrl}`);
            
            const client = this.ensureClient();
            const endpoints = this.getEndpoints();
            const resp = await client.get(endpoints.SELF);
            if (resp.status === 200) {
                Logger.info('JIRA connection test successful');
                const instanceType = this.isCloudMode ? 'Jira Cloud' : 'Jira Server/DC';
                return { success: true, message: `Authenticated as ${resp.data?.displayName || 'Unknown User'} (${instanceType})` };
            }
            return { success: false, message: `Unexpected status ${resp.status}` };
        } catch (err: unknown) {
            Logger.error('JIRA connection test failed', err);
            
            const errorMessage = JiraErrorHandler.extractMessage(err);
            const e = err as { code?: string; response?: { data?: unknown } };
            
            // Enhanced SSL certificate error handling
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
     * Fetch issue types for a specific project with pagination support
     * @param projectIdOrKey - Project ID or key
     * @param startAt - Starting index for pagination (default 0)
     * @param maxResults - Maximum number of results per page (default 50)
     * @returns Array of JiraIssueType
     */
    async fetchIssueTypes(projectIdOrKey: string, startAt = 0, maxResults = 100): Promise<JiraIssueType[]> {
        try {
            const client = this.ensureClient();
            const endpoints = this.getEndpoints();
            const url = `${endpoints.PROJECT_ISSUE_TYPES(projectIdOrKey)}?startAt=${startAt}&maxResults=${maxResults}`;
            const resp = await client.get(url);
            return resp.data as JiraIssueType[];
        } catch (err: unknown) {
            Logger.error('fetchIssueTypes failed', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Fetch all issue types for a specific project with automatic pagination
     * Automatically handles pagination when count exceeds 100
     * @param projectIdOrKey - Project ID or key
     * @returns Array of all JiraIssueType
     */
    async fetchAllIssueTypes(projectIdOrKey: string): Promise<JiraIssueType[]> {
        const allIssueTypes: JiraIssueType[] = [];
        const pageSize = 100;
        let startAt = 0;
        let hasMore = true;

        try {
            while (hasMore) {
                Logger.debug(`Fetching issue types: startAt=${startAt}, maxResults=${pageSize}`);
                const issueTypes = await this.fetchIssueTypes(projectIdOrKey, startAt, pageSize);
                
                if (!issueTypes || issueTypes.length === 0) {
                    hasMore = false;
                    break;
                }

                allIssueTypes.push(...issueTypes);
                
                // Check if we've received less than the page size, meaning we're done
                if (issueTypes.length < pageSize) {
                    hasMore = false;
                } else {
                    startAt += pageSize;
                }
            }

            Logger.info(`Fetched total of ${allIssueTypes.length} issue types for project ${projectIdOrKey}`);
            return allIssueTypes;
        } catch (err: unknown) {
            Logger.error('fetchAllIssueTypes failed', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    async fetchIssues(projectKey?: string, issueId?: string): Promise<JiraIssue[]> {
        // For now support either direct issue fetch or JQL search by project.
        if (issueId) {
            try {
                const client = this.ensureClient();
                const endpoints = this.getEndpoints();
                const issueResp = await client.get(endpoints.ISSUE(issueId));
                return [issueResp.data as JiraIssue];
            } catch (err: unknown) {
                Logger.error('fetchIssues (single) failed', err);
                throw new Error(JiraErrorHandler.extractMessage(err));
            }
        }

        const jqlParts: string[] = [];
        if (projectKey) {
            jqlParts.push(`project = "${projectKey}"`);
        }
        // Default fallback query to avoid returning entire instance
        if (jqlParts.length === 0) {
            jqlParts.push('order by created desc');
        }
        const jql = jqlParts.join(' AND ');
        return this.searchIssues(jql, 0, 50);
    }

    async searchIssues(jql: string, startAt = 0, maxResults = DEFAULT_MAX_RESULTS, nextPageToken?: string): Promise<JiraIssue[]> {
        try {
            const client = this.ensureClient();
            Logger.info(`JiraService: Executing JQL: ${jql}`);
            // Dynamically include Xray steps field if configured
            const fields = [...JIRA_DEFAULT_FIELDS];
            try {
                const cfg = ConfigManager.resolveJiraConfig();
                if (cfg.xrayStepsFieldId && !fields.includes(cfg.xrayStepsFieldId)) {
                    fields.push(cfg.xrayStepsFieldId);
                }
            } catch (e) {
                Logger.warn('Unable to resolve config for Xray steps field – continuing without it.', e);
            }
            const endpoints = this.getEndpoints();
            
            // Build request body based on Cloud vs Server
            // Cloud uses nextPageToken, Server uses startAt
            const requestBody: Record<string, unknown> = { jql, maxResults, fields };
            if (this.isCloudMode) {
                // Jira Cloud new API uses nextPageToken for pagination
                if (nextPageToken) {
                    requestBody.nextPageToken = nextPageToken;
                }
            } else {
                // Jira Server/DC uses startAt for pagination
                requestBody.startAt = startAt;
            }
            
            const resp = await client.post(endpoints.SEARCH, requestBody);
            const data: JiraSearchResult = resp.data;
            if (data.errorMessages && data.errorMessages.length) {
                throw new Error(data.errorMessages.join('; '));
            }
            return data.issues || [];
        } catch (err: unknown) {
            Logger.error('searchIssues failed', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Internal method that returns full search result including pagination info
     * Used by searchAllIssues for proper pagination handling
     */
    private async searchIssuesWithPagination(jql: string, startAt: number, maxResults: number, nextPageToken?: string): Promise<JiraSearchResult> {
        try {
            const client = this.ensureClient();
            // Dynamically include Xray steps field if configured
            const fields = [...JIRA_DEFAULT_FIELDS];
            try {
                const cfg = ConfigManager.resolveJiraConfig();
                if (cfg.xrayStepsFieldId && !fields.includes(cfg.xrayStepsFieldId)) {
                    fields.push(cfg.xrayStepsFieldId);
                }
            } catch (e) {
                Logger.warn('Unable to resolve config for Xray steps field – continuing without it.', e);
            }
            const endpoints = this.getEndpoints();
            
            // Build request body based on Cloud vs Server
            const requestBody: Record<string, unknown> = { jql, maxResults, fields };
            if (this.isCloudMode) {
                if (nextPageToken) {
                    requestBody.nextPageToken = nextPageToken;
                }
            } else {
                requestBody.startAt = startAt;
            }
            
            const resp = await client.post(endpoints.SEARCH, requestBody);
            const data: JiraSearchResult = resp.data;
            if (data.errorMessages && data.errorMessages.length) {
                throw new Error(data.errorMessages.join('; '));
            }
            return data;
        } catch (err: unknown) {
            Logger.error('searchIssuesWithPagination failed', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Search all issues matching a JQL query with automatic pagination
     * Automatically handles pagination when count exceeds 100
     * @param jql - JQL query string
     * @param maxTotalResults - Maximum total results to fetch (default 1000, prevents infinite loops)
     * @returns Array of all matching JiraIssue
     */
    async searchAllIssues(jql: string, maxTotalResults = 1000): Promise<JiraIssue[]> {
        const allIssues: JiraIssue[] = [];
        const pageSize = 100;
        let startAt = 0;
        let nextPageToken: string | undefined;
        let hasMore = true;

        try {
            while (hasMore && allIssues.length < maxTotalResults) {
                Logger.debug(`Searching issues: ${this.isCloudMode ? `nextPageToken=${nextPageToken || 'initial'}` : `startAt=${startAt}`}, maxResults=${pageSize}`);
                
                // Use the internal search method that returns full response for pagination
                const result = await this.searchIssuesWithPagination(jql, startAt, pageSize, nextPageToken);
                
                if (!result.issues || result.issues.length === 0) {
                    hasMore = false;
                    break;
                }

                allIssues.push(...result.issues);
                
                // Handle pagination based on Cloud vs Server
                if (this.isCloudMode) {
                    // Cloud uses nextPageToken
                    if (result.nextPageToken) {
                        nextPageToken = result.nextPageToken;
                    } else {
                        hasMore = false;
                    }
                } else {
                    // Server uses startAt
                    if (result.issues.length < pageSize) {
                        hasMore = false;
                    } else {
                        startAt += pageSize;
                    }
                }

                // Safety check to prevent fetching too many results
                if (allIssues.length >= maxTotalResults) {
                    Logger.warn(`Reached maximum total results limit: ${maxTotalResults}`);
                    hasMore = false;
                }
            }

            Logger.info(`Fetched total of ${allIssues.length} issues matching query: ${jql}`);
            return allIssues;
        } catch (err: unknown) {
            Logger.error('searchAllIssues failed', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    async fetchIssuesByJQL(jql: string): Promise<JiraIssue[]> { 
        // Check if the query is likely to return more than 100 results
        // For safety, use searchAllIssues with pagination support
        return this.searchAllIssues(jql, EXTENDED_MAX_RESULTS * 10); // Up to 1000 results
    }

    /**
     * Update an issue description from a markdown string. Attempts to convert to Atlassian Document Format (ADF).
     * If ADF update fails (400), falls back to sending plain text.
     * @param issueKey Jira issue key (e.g. PROJ-123)
     * @param markdown Full markdown content to push
     * @param opts Optional extraction options
     */
    async updateIssueDescriptionFromMarkdown(issueKey: string, markdown: string, opts?: { extractDescriptionSection?: boolean }): Promise<void> {
        if (!issueKey) throw new Error('issueKey required');
        const client = this.ensureClient();
        let workingMd = markdown;
        if (opts?.extractDescriptionSection) {
            // Try to isolate section after a heading '## Description'
            const match = markdown.match(/##\s+Description\n+([\s\S]*)/i);
            if (match) {
                workingMd = match[1].trim();
            }
        }
        const adf = this.convertMarkdownToAdf(workingMd);
        const endpoints = this.getEndpoints();
        const url = endpoints.ISSUE(issueKey);
        try {
            await client.put(url, { fields: { description: adf } });
            Logger.info(`Updated issue ${issueKey} description using ADF.`);
        } catch (err) {
            const status = (axios.isAxiosError(err) ? err.response?.status : undefined);
            if (status === 400) {
                Logger.warn(`ADF update failed for ${issueKey}; retrying with plain text. Error: ${JiraErrorHandler.extractMessage(err)}`);
                // Fallback plain text
                await client.put(url, { fields: { description: workingMd } });
                Logger.info(`Updated issue ${issueKey} description using plain text fallback.`);
                return;
            }
            throw err;
        }
    }

    /**
     * Extended update including optional labels & acceptance criteria custom field.
     * Provide sections map already extracted from markdown.
     */
    async updateIssueFromSections(issueKey: string, sections: { description?: string; acceptanceCriteria?: string; labels?: string[] }, cfg?: { acceptanceCriteriaFieldId?: string }): Promise<void> {
        if (!issueKey) throw new Error('issueKey required');
        const client = this.ensureClient();
        const fields: Record<string, unknown> = {};
        if (sections.description) {
            const adf = this.convertMarkdownToAdf(sections.description);
            fields.description = adf;
        }
        if (sections.acceptanceCriteria && cfg?.acceptanceCriteriaFieldId) {
            // Store acceptance criteria as simple paragraph list under custom field.
            fields[cfg.acceptanceCriteriaFieldId] = this.convertMarkdownToAdf(sections.acceptanceCriteria);
        }
        if (sections.labels && sections.labels.length) {
            fields.labels = sections.labels;
        }
        if (!Object.keys(fields).length) return;
        const endpoints = this.getEndpoints();
        const url = endpoints.ISSUE(issueKey);
        try {
            await client.put(url, { fields });
            Logger.info(`Updated issue ${issueKey} with fields: ${Object.keys(fields).join(', ')} (ADF primary attempt)`);
        } catch (err) {
            const status = (axios.isAxiosError(err) ? err.response?.status : undefined);
            if (status === 400) {
                // Capture diagnostics for the 400 to help user refine content
                const diagnostics = axios.isAxiosError(err) ? JiraErrorHandler.getDiagnostics(err) : undefined;
                Logger.warn(`ADF update failed for ${issueKey} (400). Falling back to plain text fields. Error: ${JiraErrorHandler.extractMessage(err)}`);
                if (diagnostics?.data) {
                    Logger.warn('Jira 400 response body (truncated JSON): ' + JSON.stringify(diagnostics.data).slice(0, 1000));
                }
                // Rebuild fields using raw markdown strings instead of ADF for description & acceptance criteria
                const fallbackFields: Record<string, unknown> = { ...fields };
                if (sections.description) {
                    fallbackFields.description = sections.description;
                }
                if (sections.acceptanceCriteria && cfg?.acceptanceCriteriaFieldId) {
                    fallbackFields[cfg.acceptanceCriteriaFieldId] = sections.acceptanceCriteria;
                }
                try {
                    await client.put(url, { fields: fallbackFields });
                    Logger.info(`Updated issue ${issueKey} with plain text fallback fields: ${Object.keys(fallbackFields).join(', ')}`);
                    return;
                } catch (fallbackErr) {
                    Logger.error('Fallback plain text update also failed', fallbackErr);
                    throw new Error(JiraErrorHandler.extractMessage(fallbackErr));
                }
            }
            Logger.error('Failed to update issue with sections (non-400 error, no fallback)', err);
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    /**
     * Parse test steps from markdown table and update issue with both description and test steps
     * @param issueKey - The test issue key
     * @param markdown - Full markdown content including test steps table
     */
    async updateTestCaseFromMarkdown(issueKey: string, markdown: string): Promise<void> {
        if (!issueKey) throw new Error('issueKey required');
        
        try {
            // Extract description section
            const descMatch = markdown.match(/##\s+Description\s*\n+([\s\S]*?)(?=\n##|$)/i);
            const description = descMatch ? descMatch[1].trim() : undefined;
            
            // Parse test steps using the transformer
            const steps = XrayTransformer.parseMarkdownTable(markdown);
            
            if (steps.length > 0) {
                Logger.info(`Parsed ${steps.length} test steps from markdown for ${issueKey}`);
                
                // Update test steps via Xray API
                await this.updateXrayTestSteps(issueKey, steps);
            } else {
                Logger.warn(`No test steps found in markdown for ${issueKey}`);
            }
            
            // Update description if present
            if (description) {
                await this.updateIssueDescriptionFromMarkdown(issueKey, description);
            }
            
            Logger.info(`Successfully updated test case ${issueKey} from markdown`);
        } catch (err) {
            Logger.error(`Failed to update test case ${issueKey} from markdown`, err);
            throw new Error(`Failed to update test case: ${JiraErrorHandler.extractMessage(err)}`);
        }
    }

    /**
     * Update test case from CSV file
     * Uses the same approach as jira-test-uploader.cjs orchestrator
     * @param issueKey - The test issue key
     * @param csvContent - CSV content with test steps
     */
    async updateTestCaseFromCSV(issueKey: string, csvContent: string): Promise<void> {
        if (!issueKey) throw new Error('issueKey required');
        
        try {
            Logger.info(`Updating test case ${issueKey} from CSV...`);
            
            // Parse test steps from CSV
            const steps = XrayTransformer.parseCSV(csvContent);
            
            if (steps.length === 0) {
                throw new Error('No test steps found in CSV file');
            }
            
            Logger.info(`Parsed ${steps.length} test steps from CSV for ${issueKey}`);
            
            // First, try to update via Xray REST API (most reliable for Server/DC)
            try {
                await this.updateXrayTestSteps(issueKey, steps);
                Logger.info(`Successfully updated test case ${issueKey} via Xray API`);
                return;
            } catch (xrayErr) {
                Logger.warn(`Xray API update failed: ${JiraErrorHandler.extractMessage(xrayErr)}`);
                Logger.warn('Will try updating via custom field (customfield_11320)');
            }
            
            // Fallback: Try updating via custom field customfield_11320 (Xray Manual Test Steps)
            // This is how the orchestrator script creates test steps
            try {
                const client = this.ensureClient();
                const endpoints = this.getEndpoints();
                const issueUpdateUrl = endpoints.ISSUE(issueKey);
                
                // Format steps for customfield_11320 (Xray Manual Test Steps field)
                const manualTestSteps = steps.map((step, index) => ({
                    index: index + 1,
                    fields: {
                        "Action": step.step || step.action || '',
                        "Data": step.data || '',
                        "Expected Result": step.result || step.expectedResult || ''
                    }
                }));
                
                const updatePayload = {
                    fields: {
                        customfield_11320: {
                            steps: manualTestSteps
                        }
                    }
                };
                
                Logger.debug('Updating via customfield_11320:', JSON.stringify(updatePayload, null, 2));
                
                const resp = await client.put(issueUpdateUrl, updatePayload);
                
                if (resp.status === 200 || resp.status === 204) {
                    Logger.info(`Successfully updated ${steps.length} test steps via customfield_11320`);
                    return;
                }
            } catch (customFieldErr) {
                Logger.error(`Custom field update also failed: ${JiraErrorHandler.extractMessage(customFieldErr)}`);
                Logger.error('Error details:', JiraErrorHandler.getDiagnostics(customFieldErr));
                throw new Error(`All update methods failed. Last error: ${JiraErrorHandler.extractMessage(customFieldErr)}`);
            }
            
            Logger.info(`Successfully updated test case ${issueKey} from CSV`);
        } catch (err) {
            Logger.error(`Failed to update test case ${issueKey} from CSV`, err);
            throw new Error(`Failed to update test case: ${JiraErrorHandler.extractMessage(err)}`);
        }
    }

    /** Fetch current issue description (ADF) and return plain text approximation for diff purposes */
    async fetchIssueDescription(issueKey: string): Promise<string | undefined> {
        try {
            const client = this.ensureClient();
            const endpoints = this.getEndpoints();
            const resp = await client.get(endpoints.ISSUE(issueKey));
            const issue = resp.data as JiraIssue & { fields: { description?: unknown } };
            const desc = issue.fields.description;
            if (!desc) return undefined;
            if (typeof desc === 'string') return desc; // plain text already
            // Minimal ADF to text
            return this.adfToPlainText(desc);
        } catch (e) {
            Logger.warn(`fetchIssueDescription failed for ${issueKey}: ${JiraErrorHandler.extractMessage(e)}`);
            return undefined;
        }
    }

    /**
     * Fetch all comments for an issue using pagination. Works for any issue type including User Story and Test.
     * For Test issues with Xray, comments can include test-related discussions.
     * @param issueKey - The key of the issue (e.g., PROJ-123)
     * @param pageSize - Number of comments per page (default 50)
     * @returns Array of JiraComment
     */
    async fetchAllIssueComments(issueKey: string, pageSize = 50): Promise<JiraComment[]> {
        if (!issueKey) throw new Error('issueKey required');
        const results: JiraComment[] = [];
        let startAt = 0;
        const client = this.ensureClient();
        const endpoints = this.getEndpoints();
        while (true) {
            try {
                const url = `${endpoints.ISSUE_COMMENTS(issueKey)}?startAt=${startAt}&maxResults=${pageSize}`;
                const resp = await client.get(url);
                const data = resp.data as JiraCommentResult;
                if (!data || !Array.isArray(data.comments)) break;
                results.push(...data.comments);
                startAt += data.comments.length;
                if (results.length >= (data.total || results.length)) break;
                if (data.comments.length === 0) break; // safety
            } catch (err) {
                Logger.warn(`Failed during paginated comment fetch for ${issueKey}: ${JiraErrorHandler.extractMessage(err)}`);
                break; // return what we have
            }
        }
        return results;
    }

    /**
     * Get Xray test details including parentEntityId needed for updates
     * @param issueKey - The test issue key  
     * @returns Object with test metadata
     */
    async getXrayTestMetadata(issueKey: string): Promise<{ parentEntityId: number; testVersionId: number; projectId: number } | null> {
        try {
            const client = this.ensureClient();
            const endpoints = this.getEndpoints();
            
            // First, get the issue to extract internal ID and project
            const issueResp = await client.get(endpoints.ISSUE(issueKey));
            const issue = issueResp.data as JiraIssue;
            const parentEntityId = parseInt(issue.id); // This is the internal Jira ID
            const projectId = issue.fields.project?.id ? parseInt(issue.fields.project.id) : 0;
            
            Logger.debug(`Issue ${issueKey}: parentEntityId=${parentEntityId}, projectId=${projectId}`);
            
            // Try to get test version ID from Xray
            let testVersionId = 0;
            try {
                const xrayResp = await client.get(`/rest/raven/1.0/api/test/${issueKey}`);
                if (xrayResp.data && xrayResp.data.testVersionId) {
                    testVersionId = xrayResp.data.testVersionId;
                } else if (xrayResp.data && xrayResp.data.latestVersion) {
                    testVersionId = xrayResp.data.latestVersion.id;
                }
            } catch (xrayErr) {
                Logger.debug(`Could not fetch test version from Xray: ${JiraErrorHandler.extractMessage(xrayErr)}`);
                // testVersionId will remain 0 or we can try to fetch from existing steps
            }
            
            // If still no testVersionId, try to get it from existing test steps
            if (!testVersionId) {
                try {
                    const stepsResp = await client.get(`/rest/raven/1.0/api/test/${issueKey}/step`);
                    if (stepsResp.data && Array.isArray(stepsResp.data) && stepsResp.data.length > 0) {
                        testVersionId = stepsResp.data[0].testVersionId || 0;
                    }
                } catch (stepsErr) {
                    Logger.debug(`Could not fetch test steps: ${JiraErrorHandler.extractMessage(stepsErr)}`);
                }
            }
            
            Logger.info(`Resolved metadata: parentEntityId=${parentEntityId}, testVersionId=${testVersionId}, projectId=${projectId}`);
            
            return {
                parentEntityId,
                testVersionId,
                projectId
            };
        } catch (err) {
            Logger.error(`Failed to get Xray test metadata for ${issueKey}`, err);
            Logger.error('Error details:', JiraErrorHandler.getDiagnostics(err));
            return null;
        }
    }

    /**
     * Fetch Xray test details including steps for a Test issue
     * @param issueKey - The test issue key
     * @returns XrayTestStep[] or null if not available
     */
    async fetchXrayTestSteps(issueKey: string): Promise<XrayTestStep[] | null> {
        try {
            const client = this.ensureClient();
            Logger.info(`Fetching Xray test steps for ${issueKey}...`);
            
            // Try Xray v1 API (Server/DC)
            try {
                const v1Url = `/rest/raven/1.0/api/test/${issueKey}/step`;
                Logger.debug(`Trying Xray v1 API: ${v1Url}`);
                const resp = await client.get(v1Url);
                if (resp.data && Array.isArray(resp.data)) {
                    Logger.info(`Successfully fetched ${resp.data.length} test steps from Xray v1 API`);
                    return resp.data as XrayTestStep[];
                }
            } catch (v1Err) {
                Logger.debug(`Xray v1 API failed: ${JiraErrorHandler.extractMessage(v1Err)}`);
            }
            
            // Try custom field approach as last resort
            Logger.debug(`Trying to fetch test steps from custom field...`);
            const cfg = ConfigManager.resolveJiraConfig();
            const endpoints = this.getEndpoints();
            if (cfg.xrayStepsFieldId) {
                const issueResp = await client.get(endpoints.ISSUE(issueKey), {
                    params: { fields: cfg.xrayStepsFieldId }
                });
                const issue = issueResp.data as JiraIssue;
                if (issue.fields && issue.fields[cfg.xrayStepsFieldId]) {
                    const fieldData = issue.fields[cfg.xrayStepsFieldId];
                    if (Array.isArray(fieldData)) {
                        Logger.info(`Successfully fetched ${fieldData.length} test steps from custom field ${cfg.xrayStepsFieldId}`);
                        return fieldData as XrayTestStep[];
                    }
                }
            }
            
            Logger.warn(`No test steps found for ${issueKey} - tried Xray v1 API and custom field approaches`);
            return null;
        } catch (err) {
            Logger.error(`Failed to fetch Xray test steps for ${issueKey}`, err);
            Logger.error('Error details:', JiraErrorHandler.getDiagnostics(err));
            return null;
        }
    }

    /**
     * Update Xray test steps for a Test issue
     * @param issueKey - The test issue key
     * @param steps - Array of test steps to update
     * @returns boolean indicating success
     */
    /**
     * Update Xray test steps for a Test issue
     * @param issueKey - The test issue key
     * @param steps - Array of test steps to update
     * @returns boolean indicating success
     */
    /**
     * Check if Xray REST API is available
     * @param issueKey - Test issue key to check
     * @returns Object with availability info
     */
    private async checkXrayAvailability(issueKey: string): Promise<{
        v1Available: boolean;
        canFetch: boolean;
    }> {
        const client = this.ensureClient();
        const result = { v1Available: false, canFetch: false };
        
        // Check Xray v1 API (Server/DC)
        try {
            const v1Url = `/rest/raven/1.0/api/test/${issueKey}/step`;
            Logger.debug(`Checking Xray v1 API: ${v1Url}`);
            const resp = await client.get(v1Url);
            if (resp.status === 200) {
                result.v1Available = true;
                result.canFetch = true;
                Logger.info('Xray v1 API is available');
            }
        } catch (err) {
            Logger.debug(`Xray v1 API check failed: ${JiraErrorHandler.extractMessage(err)}`);
        }
        
        return result;
    }

    /**
     * Update Xray test steps for a Test issue
     * Tries multiple API formats based on what's available
     * Based on https://docs.getxray.app/display/XRAY/Tests+-+REST
     * @param issueKey - The test issue key
     * @param steps - Array of test steps to update
     * @returns boolean indicating success
     */
    async updateXrayTestSteps(issueKey: string, steps: XrayTestStep[]): Promise<boolean> {
        try {
            // Validate steps before sending
            const validationErrors = XrayTransformer.validateSteps(steps);
            if (validationErrors.length > 0) {
                const errorMsg = XrayTransformer.formatValidationErrors(validationErrors);
                Logger.error(errorMsg);
                throw new Error(errorMsg);
            }

            const client = this.ensureClient();
            
            // Check if Xray v1 API is available (Server/DC)
            Logger.info(`Checking Xray API availability for ${issueKey}...`);
            const availability = await this.checkXrayAvailability(issueKey);
            Logger.info(`Xray API availability: v1=${availability.v1Available}`);
            
            if (!availability.v1Available) {
                throw new Error(
                    `Xray REST API is not available on your JIRA instance.\n` +
                    `Please verify:\n` +
                    `1. Xray plugin is installed\n` +
                    `2. REST API is enabled in Xray settings\n` +
                    `3. You have permission to access test steps\n` +
                    `4. Issue ${issueKey} is a Test issue type`
                );
            }
            
            // Use Xray v1 API (Server/DC)
            if (availability.v1Available) {
                // Xray Server/DC v1 API - try multiple approaches
                const v1Payload = steps.map((step) => ({
                    step: step.step || step.action || '',
                    data: step.data || '',
                    result: step.result || step.expectedResult || ''
                }));
                
                Logger.info(`Attempting Xray v1 API update for ${issueKey}`);
                Logger.debug('Xray v1 payload:', JSON.stringify(v1Payload, null, 2));
                
                // Strategy 1: Try PUT to replace all steps (works if steps already exist)
                try {
                    const url = `/rest/raven/1.0/api/test/${issueKey}/step`;
                    Logger.debug(`Strategy 1: PUT to ${url} with ${v1Payload.length} steps`);
                    
                    const resp = await client.put(url, v1Payload);
                    
                    if (resp.status === 200 || resp.status === 201 || resp.status === 204) {
                        Logger.info(`Successfully updated ${steps.length} test steps using Xray v1 PUT API`);
                        return true;
                    }
                } catch (putErr) {
                    const errorMsg = JiraErrorHandler.extractMessage(putErr);
                    Logger.warn(`PUT failed (${errorMsg}), will try alternative approaches`);
                }
                
                // Strategy 2: Try POST to create steps (works if no steps exist yet)
                try {
                    const url = `/rest/raven/1.0/api/test/${issueKey}/step`;
                    Logger.debug(`Strategy 2: POST individual steps to ${url}`);
                    
                    // First, try to delete any existing steps
                    try {
                        const existingSteps = await this.fetchXrayTestSteps(issueKey);
                        if (existingSteps && existingSteps.length > 0) {
                            Logger.debug(`Found ${existingSteps.length} existing steps, attempting to delete`);
                            // Try DELETE on each step if they have IDs
                            for (const existingStep of existingSteps) {
                                if (existingStep.id) {
                                    try {
                                        await client.delete(`${url}/${existingStep.id}`);
                                        Logger.debug(`Deleted step ${existingStep.id}`);
                                    } catch (delErr) {
                                        Logger.debug(`Could not delete step ${existingStep.id}: ${JiraErrorHandler.extractMessage(delErr)}`);
                                    }
                                }
                            }
                        }
                    } catch (fetchErr) {
                        Logger.debug('Could not fetch existing steps to delete');
                    }
                    
                    // POST each step individually
                    const createdSteps = [];
                    for (let i = 0; i < v1Payload.length; i++) {
                        try {
                            const stepResp = await client.post(url, v1Payload[i]);
                            createdSteps.push(stepResp.data);
                            Logger.debug(`Created step ${i + 1}/${v1Payload.length}`);
                        } catch (postErr) {
                            Logger.error(`Failed to POST step ${i + 1}: ${JiraErrorHandler.extractMessage(postErr)}`);
                            throw postErr;
                        }
                    }
                    
                    Logger.info(`Successfully created ${createdSteps.length} test steps using POST API`);
                    return true;
                } catch (postErr) {
                    const errorMsg = JiraErrorHandler.extractMessage(postErr);
                    Logger.warn(`POST approach failed: ${errorMsg}`);
                }
                
                // Strategy 3: Try using Xray's internal test step management
                try {
                    Logger.info('Strategy 3: Trying Xray internal test step endpoint...');
                    
                    // Get test metadata
                    const metadata = await this.getXrayTestMetadata(issueKey);
                    if (!metadata) {
                        throw new Error('Could not fetch Xray test metadata');
                    }
                    
                    Logger.debug('Test metadata:', metadata);
                    
                    // Use the Xray graphql or alternative endpoint
                    // Try the test repository endpoint
                    const repoUrl = `/rest/raven/1.0/api/testrepository/test/${issueKey}/step`;
                    
                    try {
                        Logger.debug(`Trying repository endpoint: PUT ${repoUrl}`);
                        const resp = await client.put(repoUrl, v1Payload);
                        if (resp.status === 200 || resp.status === 201 || resp.status === 204) {
                            Logger.info(`Successfully updated test steps via repository endpoint`);
                            return true;
                        }
                    } catch (repoErr) {
                        Logger.debug(`Repository endpoint failed: ${JiraErrorHandler.extractMessage(repoErr)}`);
                    }
                    
                    // Try creating via custom field update
                    const endpoints = this.getEndpoints();
                    const issueUpdateUrl = endpoints.ISSUE(issueKey);
                    const cfg = ConfigManager.resolveJiraConfig();
                    
                    if (cfg.xrayStepsFieldId) {
                        Logger.debug(`Trying custom field update with field ${cfg.xrayStepsFieldId}`);
                        
                        const updatePayload = {
                            fields: {
                                [cfg.xrayStepsFieldId]: v1Payload.map((step, index) => ({
                                    index: index + 1,
                                    step: step.step,
                                    data: step.data,
                                    result: step.result
                                }))
                            }
                        };
                        
                        const resp = await client.put(issueUpdateUrl, updatePayload);
                        if (resp.status === 200 || resp.status === 204) {
                            Logger.info(`Successfully updated test steps via custom field`);
                            return true;
                        }
                    }
                } catch (customFieldErr) {
                    Logger.error(`All strategies failed. Last error: ${JiraErrorHandler.extractMessage(customFieldErr)}`);
                    Logger.error('Error details:', JiraErrorHandler.getDiagnostics(customFieldErr));
                }
            }
            
            throw new Error('All Xray API update methods failed');
        } catch (err) {
            Logger.error(`Failed to update Xray test steps for ${issueKey}`, err);
            const diagnostics = JiraErrorHandler.getDiagnostics(err);
            Logger.error('Full error diagnostics:', JSON.stringify(diagnostics, null, 2));
            throw new Error(JiraErrorHandler.extractMessage(err));
        }
    }

    async saveAsMarkdown(issue: JiraIssue, opts?: SaveMarkdownOptions): Promise<void> {
        const options: Required<SaveMarkdownOptions> = {
            includeComments: true,
            includeXraySteps: true,
            outputDirName: 'user-stories',
            overwrite: true,
            ...(opts || {})
        } as Required<SaveMarkdownOptions>;
        try {
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
            if (!workspaceFolder) throw new Error('No workspace folder open.');
            const storiesDir = this.getStoriesDirectory(workspaceFolder, options.outputDirName);
            const safeSummary = this.sanitizeSummary(issue.fields.summary);
            const filePath = path.join(storiesDir, `${issue.key}_${safeSummary}.md`);
            if (!options.overwrite && fs.existsSync(filePath)) {
                Logger.info(`Skipping write (overwrite disabled): ${filePath}`);
                return;
            }
            let comments: JiraComment[] = [];
            if (options.includeComments) {
                comments = await this.fetchAllIssueComments(issue.key);
            }
            // Fetch Xray test steps if this is a Test issue
            let xraySteps: XrayTestStep[] | null = null;
            if (options.includeXraySteps && issue.fields.issuetype?.name?.toLowerCase() === 'test') {
                xraySteps = await this.fetchXrayTestSteps(issue.key);
            }
            const baseMd = this.renderIssueMarkdown(issue, { includeXraySteps: options.includeXraySteps, xraySteps });
            const md = comments.length ? `${baseMd}\n## Comments (${comments.length})\n\n${this.renderCommentsMarkdown(comments)}` : baseMd;
            fs.writeFileSync(filePath, md, 'utf8');
            Logger.info(`Saved issue markdown${comments.length ? ` (with ${comments.length} comments)` : ''}${xraySteps ? ` with ${xraySteps.length} Xray steps` : ''}: ${filePath}`);
        } catch (err) {
            Logger.error('Failed to save issue markdown', err);
            vscode.window.showErrorMessage(`Failed to save issue: ${JiraErrorHandler.extractMessage(err)}`);
        }
    }

    /**
     * Save test case steps as CSV file
     * @param issue - Jira Test issue
     * @param opts - Save options (outputDirName, overwrite)
     */
    async saveAsCSV(issue: JiraIssue, opts?: { outputDirName?: string; overwrite?: boolean }): Promise<void> {
        const options = {
            outputDirName: 'test_cases',
            overwrite: true,
            ...(opts || {})
        };
        
        try {
            // Verify this is a Test issue
            const issueType = issue.fields.issuetype?.name?.toLowerCase();
            if (issueType !== 'test') {
                throw new Error(`Issue ${issue.key} is not a Test type (found: ${issue.fields.issuetype?.name}). Only Test issues can be saved as CSV.`);
            }

            const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
            if (!workspaceFolder) throw new Error('No workspace folder open.');
            
            const csvDir = this.getStoriesDirectory(workspaceFolder, options.outputDirName);
            const safeSummary = this.sanitizeSummary(issue.fields.summary);
            const filePath = path.join(csvDir, `${issue.key}_${safeSummary}.csv`);
            
            if (!options.overwrite && fs.existsSync(filePath)) {
                Logger.info(`Skipping write (overwrite disabled): ${filePath}`);
                return;
            }
            
            // Fetch Xray test steps
            const xraySteps = await this.fetchXrayTestSteps(issue.key);
            
            if (!xraySteps || xraySteps.length === 0) {
                throw new Error(`No test steps found for issue ${issue.key}. Cannot generate CSV.`);
            }
            
            // Convert to CSV
            const csv = XrayTransformer.toCSV(xraySteps);
            
            // Save CSV file
            fs.writeFileSync(filePath, csv, 'utf8');
            Logger.info(`Saved test case CSV with ${xraySteps.length} steps: ${filePath}`);
        } catch (err) {
            Logger.error('Failed to save test case as CSV', err);
            throw err;
        }
    }

    private renderIssueMarkdown(issue: JiraIssue, opts?: { includeXraySteps?: boolean; xraySteps?: XrayTestStep[] | null }): string {
        const f = issue.fields;
        const desc = f.description || 'No description provided.';
        let md = `# ${issue.key}: ${f.summary}\n\n` +
            `**Status:** ${f.status?.name}  \n` +
            (f.priority ? `**Priority:** ${f.priority.name}  \n` : '') +
            (f.issuetype ? `**Type:** ${f.issuetype.name}  \n` : '') +
            (f.labels && f.labels.length ? `**Labels:** ${f.labels.join(', ')}  \n` : '') +
            (f.assignee ? `**Assignee:** ${f.assignee.displayName}  \n` : '') +
            (f.reporter ? `**Reporter:** ${f.reporter.displayName}  \n` : '') +
            (f.created ? `**Created:** ${f.created}  \n` : '') +
            (f.updated ? `**Updated:** ${f.updated}  \n` : '') +
            `\n## Description\n\n${desc}\n`;

        if (opts?.includeXraySteps && f.issuetype?.name?.toLowerCase() === 'test') {
            try {
                // Use provided xraySteps from API call, or fall back to custom field
                let steps: XrayTestStep[] | undefined = opts.xraySteps || undefined;
                
                // Fallback: try to get from custom field if not provided
                if (!steps) {
                    const cfg = ConfigManager.resolveJiraConfig();
                    if (cfg.xrayStepsFieldId && f[cfg.xrayStepsFieldId]) {
                        const rawSteps = f[cfg.xrayStepsFieldId];
                        steps = Array.isArray(rawSteps) ? rawSteps as XrayTestStep[] : undefined;
                    }
                }
                
                if (steps && steps.length) {
                    md += `\n## Test Steps (Xray)\n\n`;
                    md += `| # | Action | Data | Expected Result |\n|---|--------|------|-----------------|\n`;
                    steps.forEach((s, idx) => {
                        // Handle both string and object values for Xray fields
                        const extractText = (field: unknown): string => {
                            if (!field) return '';
                            if (typeof field === 'string') return field;
                            if (typeof field === 'object' && field !== null) {
                                // Handle rich text objects (plain or raw)
                                const obj = field as { plain?: string; raw?: string; content?: unknown };
                                if (obj.plain) return obj.plain;
                                if (obj.raw) return obj.raw;
                                // Try to extract content if it's a nested structure
                                if (obj.content) {
                                    if (typeof obj.content === 'string') return obj.content;
                                    // Handle array of content blocks
                                    if (Array.isArray(obj.content)) {
                                        return obj.content.map(item => {
                                            if (typeof item === 'string') return item;
                                            if (item && typeof item === 'object') {
                                                const contentItem = item as { text?: string; plain?: string };
                                                return contentItem.text || contentItem.plain || '';
                                            }
                                            return '';
                                        }).filter(Boolean).join(' ');
                                    }
                                }
                                // Fallback: try to stringify and clean up
                                return JSON.stringify(field).replace(/[{}"]/g, '').slice(0, 100);
                            }
                            return String(field);
                        };
                        
                        const action = extractText(s.action || s.step).replace(/\n/g, ' ').trim();
                        const data = extractText(s.data).replace(/\n/g, ' ').trim();
                        const expected = extractText(s.result || s.expectedResult).replace(/\n/g, ' ').trim();
                        
                        md += `| ${idx + 1} | ${this.escapePipes(action)} | ${this.escapePipes(data)} | ${this.escapePipes(expected)} |\n`;
                    });
                } else {
                    md += `\n## Test Steps\n\nNo test steps defined.\n`;
                }
            } catch (e) {
                Logger.warn('Failed to append Xray steps to markdown', e);
            }
        }

        return md;
    }

    // -------- Helper utilities (internal) --------
    private getStoriesDirectory(workspace: string, dirName: string): string {
        const full = path.join(workspace, dirName);
        if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
        return full;
    }

    private sanitizeSummary(summary: string): string {
        return summary.replace(/[^a-z0-9-]+/gi, '_').slice(0, 80);
    }

    private renderCommentsMarkdown(comments: JiraComment[]): string {
        return comments
            .sort((a, b) => (a.created || '').localeCompare(b.created || ''))
            .map(c => {
                const author = c.author?.displayName || 'Unknown';
                const created = c.created ? new Date(c.created).toISOString() : '';
                const body = (c.body || '').replace(/\r?\n/g, ' ');
                return `- **${this.escapeMarkdown(author)}** (${created}) - ${this.escapeMarkdown(body)}`;
            })
            .join('\n');
    }

    private escapeMarkdown(text: string): string { 
        return text.replace(/[|*_`]/g, m => `\\${m}`); 
    }

    private escapePipes(text: string): string { 
        return text.replace(/\|/g, '\\|'); 
    }

    /**
     * Super-lightweight markdown -> ADF converter for simple paragraphs & bullet lists.
     * Does not attempt full fidelity; safe for basic descriptions.
     */
    private convertMarkdownToAdf(markdown: string): AdfDoc {
        const lines = markdown.replace(/\r\n/g, '\n').split('\n');
        const doc: AdfDoc = { type: 'doc', version: 1, content: [] };
        let bulletBuffer: string[] = [];
        let codeBlock: { language?: string; lines: string[] } | null = null;
        let tableMode: { header: string[]; rows: string[][] } | null = null;
        const flushBullets = () => {
            if (bulletBuffer.length) {
                doc.content.push({
                    type: 'bulletList',
                    content: bulletBuffer.map(item => ({
                        type: 'listItem',
                        content: [{ type: 'paragraph', content: this.textNodes(item) }]
                    }))
                });
                bulletBuffer = [];
            }
        };
        const flushCode = () => {
            if (codeBlock) {
                const text = codeBlock.lines.join('\n');
                const codeNode = {
                    type: 'codeBlock' as const,
                    attrs: codeBlock.language ? { language: codeBlock.language } : undefined,
                    content: [{ type: 'text' as const, text }]
                };
                // @ts-expect-error extended node allowed by Jira
                doc.content.push(codeNode);
                codeBlock = null;
            }
        };
        const flushTable = () => {
            if (tableMode) {
                const tableNode = {
                    type: 'table',
                    content: [
                        { type: 'tableRow', content: tableMode.header.map(h => ({ type: 'tableHeader', content: [{ type: 'paragraph', content: this.textNodes(h) }] })) },
                        ...tableMode.rows.map(r => ({ type: 'tableRow', content: r.map(c => ({ type: 'tableCell', content: [{ type: 'paragraph', content: this.textNodes(c) }] })) }))
                    ]
                };
                // @ts-expect-error extended node
                doc.content.push(tableNode);
                tableMode = null;
            }
        };
        const pushParagraph = (text: string) => {
            if (!text.trim()) return;
            doc.content.push({ type: 'paragraph', content: this.textNodes(text) });
        };
        for (const rawLine of lines) {
            const line = rawLine.trimEnd();
            const fenceMatch = line.match(/^```(?:(\w+))?\s*$/);
            if (fenceMatch) {
                if (codeBlock) { flushBullets(); flushCode(); flushTable(); }
                else { flushBullets(); flushTable(); codeBlock = { language: fenceMatch[1], lines: [] }; }
                continue;
            }
            if (codeBlock) { codeBlock.lines.push(rawLine); continue; }
            // Table parsing
            if (/^\|.*\|$/.test(line)) {
                const cells = line.slice(1, -1).split(/\|/).map(c => c.trim());
                if (!tableMode) tableMode = { header: cells, rows: [] }; else {
                    // skip pure separator lines
                    if (!/^:?-{3,}:?(\|:?-{3,}:?)*$/.test(cells.join('|'))) tableMode.rows.push(cells);
                }
                continue;
            } else if (tableMode) { flushBullets(); flushCode(); flushTable(); }
            if (!line.trim()) { flushBullets(); flushCode(); flushTable(); continue; }
            const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
            if (headingMatch) {
                flushBullets(); flushCode(); flushTable();
                const level = headingMatch[1].length; const text = headingMatch[2].trim();
                doc.content.push({ type: 'heading', attrs: { level }, content: this.textNodes(text) });
                continue;
            }
            const bulletMatch = line.match(/^[-*+]\s+(.*)$/); if (bulletMatch) { bulletBuffer.push(bulletMatch[1]); continue; }
            const imageMatch = line.match(/^!\[(.*?)\]\((.*?)\)/); if (imageMatch) {
                flushBullets(); flushCode(); flushTable();
                const [, alt, src] = imageMatch; const imageNode = { type: 'mediaSingle', content: [{ type: 'media', attrs: { type: 'file', url: src, alt } }] };
                // @ts-expect-error extended node
                doc.content.push(imageNode); continue;
            }
            flushBullets(); flushCode(); flushTable();
            pushParagraph(line);
        }
        flushBullets(); flushCode(); flushTable();
        if (!doc.content.length) doc.content.push({ type: 'paragraph', content: this.textNodes(markdown) });
        return doc;
    }

    private textNodes(text: string): { type: 'text'; text: string; marks?: { type: string }[] }[] {
        if (!text) return [];
        // Basic inline code highlighting: `code`
        const nodes: { type: 'text'; text: string; marks?: { type: string }[] }[] = [];
        const parts = text.split(/(`[^`]+`)/g);
        for (const part of parts) {
            if (!part) continue;
            if (part.startsWith('`') && part.endsWith('`')) {
                nodes.push({ type: 'text', text: part.slice(1, -1), marks: [{ type: 'code' }] });
            } else {
                nodes.push({ type: 'text', text: part });
            }
        }
        return nodes.length ? nodes : [{ type: 'text', text: text }];
    }

    private adfToPlainText(adf: unknown): string {
        if (!adf || typeof adf !== 'object') return '';
        const node = adf as { type?: string; text?: string; content?: unknown[] };
        if (node.type === 'text' && typeof node.text === 'string') return node.text;
        if (Array.isArray(node.content)) {
            return node.content.map(child => this.adfToPlainText(child)).join('\n');
        }
        return '';
    }
}
