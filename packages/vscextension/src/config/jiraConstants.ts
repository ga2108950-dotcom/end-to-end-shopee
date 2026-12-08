// Centralized Jira related constants and helpers
// Keep lightweight & environment agnostic.

/**
 * Jira Cloud API endpoints (API v3)
 * Uses /rest/api/3/ prefix
 */
export const JIRA_CLOUD_ENDPOINTS = {
  SELF: '/rest/api/3/myself',
  ISSUE: (idOrKey: string) => `/rest/api/3/issue/${idOrKey}`,
  SEARCH: '/rest/api/3/search/jql',  // POST endpoint - new JQL search API (migrated from /search)
  ISSUE_COMMENTS: (idOrKey: string) => `/rest/api/3/issue/${idOrKey}/comment`,
  PROJECT_ISSUE_TYPES: (projectKey: string) => `/rest/api/3/project/${projectKey}/statuses`,
  // Xray Cloud endpoints
  XRAY_TEST: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}`,
  XRAY_TEST_STEPS: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}/step`,
  XRAY_UPDATE_TEST: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}`,
  XRAY_UPDATE_TEST_STEPS: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}/step`,
  XRAY_CUSTOM_FIELDS: '/rest/raven/1.0/customFields/values'
};

/**
 * Jira Server/Data Center API endpoints (API v2)
 * Uses /rest/api/2/ prefix
 */
export const JIRA_SERVER_ENDPOINTS = {
  SELF: '/rest/api/2/myself',
  ISSUE: (idOrKey: string) => `/rest/api/2/issue/${idOrKey}`,
  SEARCH: '/rest/api/2/search',  // POST endpoint - accepts JQL in request body
  ISSUE_COMMENTS: (idOrKey: string) => `/rest/api/2/issue/${idOrKey}/comment`,
  PROJECT_ISSUE_TYPES: (projectKey: string) => `/rest/api/2/project/${projectKey}/statuses`,
  // Xray Server/DC endpoints
  XRAY_TEST: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}`,
  XRAY_TEST_STEPS: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}/step`,
  XRAY_UPDATE_TEST: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}`,
  XRAY_UPDATE_TEST_STEPS: (idOrKey: string) => `/rest/raven/2.0/api/test/${idOrKey}/step`,
  XRAY_CUSTOM_FIELDS: '/rest/raven/1.0/customFields/values'
};

/**
 * Get the appropriate Jira endpoints based on deployment type
 * @param isCloudMode - true for Jira Cloud, false for Jira Server/DC
 */
export function getJiraEndpoints(isCloudMode: boolean) {
  return isCloudMode ? JIRA_CLOUD_ENDPOINTS : JIRA_SERVER_ENDPOINTS;
}

/**
 * @deprecated Use getJiraEndpoints(isCloudMode) instead for proper Cloud/Server support
 * Default to Cloud endpoints for backward compatibility
 */
export const JIRA_ENDPOINTS = JIRA_CLOUD_ENDPOINTS;

export const JIRA_DEFAULT_FIELDS: string[] = [
  'summary',
  'issuetype',
  'status',
  'priority',
  'reporter',
  'assignee',
  'labels',
  'created',
  'updated',
  'parent',
  'project',
  'description'

];

export const JIRA_HTTP = {
  TIMEOUT_MS: 15000,
  ACCEPT: 'application/json'
};

export const DEFAULT_MAX_RESULTS = 50;
export const EXTENDED_MAX_RESULTS = 100;
