// Confluence REST API endpoint templates and HTTP configuration

export const CONFLUENCE_ENDPOINTS = {
    // Authentication / User info
    SELF: '/rest/api/user/current',
    
    // Spaces
    SPACES: '/rest/api/space',
    SPACE: (spaceKey: string) => `/rest/api/space/${spaceKey}`,
    SPACE_CONTENT: (spaceKey: string) => `/rest/api/space/${spaceKey}/content`,
    
    // Content (pages, blog posts)
    CONTENT: '/rest/api/content',
    CONTENT_BY_ID: (contentId: string) => `/rest/api/content/${contentId}`,
    CONTENT_CHILDREN: (contentId: string) => `/rest/api/content/${contentId}/child`,
    CONTENT_CHILDREN_PAGE: (contentId: string) => `/rest/api/content/${contentId}/child/page`,
    CONTENT_HISTORY: (contentId: string) => `/rest/api/content/${contentId}/history`,
    CONTENT_LABELS: (contentId: string) => `/rest/api/content/${contentId}/label`,
    
    // Search
    SEARCH: '/rest/api/content/search',
    SEARCH_CQL: '/rest/api/search',
    
    // Attachments
    CONTENT_ATTACHMENTS: (contentId: string) => `/rest/api/content/${contentId}/child/attachment`,
};

export const CONFLUENCE_HTTP = {
    ACCEPT: 'application/json',
    CONTENT_TYPE: 'application/json',
    TIMEOUT_MS: 30000,
};

export const CONFLUENCE_DEFAULT_EXPAND = [
    'space',
    'body.storage',
    'body.view',
    'version',
    'ancestors',
];

export const CONFLUENCE_SEARCH_EXPAND = [
    'content.space',
    'content.body.storage',
    'content.body.view',
    'content.version',
];

export const DEFAULT_CONFLUENCE_MAX_RESULTS = 25;
export const EXTENDED_CONFLUENCE_MAX_RESULTS = 100;
