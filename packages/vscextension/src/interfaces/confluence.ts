// Confluence REST API type definitions used by the extension.

export interface ConfluenceUser {
    accountId?: string;
    displayName: string;
    email?: string;
    profilePicture?: {
        path: string;
    };
}

export interface ConfluenceSpace {
    id: string;
    key: string;
    name: string;
    type: string;
    description?: {
        plain?: { value: string };
        view?: { value: string };
    };
    _links?: {
        webui: string;
        self: string;
    };
}

export interface ConfluenceContent {
    id: string;
    type: 'page' | 'blogpost' | 'comment' | 'attachment';
    status: string;
    title: string;
    space?: ConfluenceSpace;
    body?: {
        storage?: { value: string; representation: string };
        view?: { value: string; representation: string };
        export_view?: { value: string; representation: string };
    };
    version?: {
        number: number;
        when: string;
        by?: ConfluenceUser;
    };
    ancestors?: Array<{ id: string; title: string }>;
    children?: {
        page?: { results: ConfluenceContent[] };
        comment?: { results: ConfluenceContent[] };
        attachment?: { results: ConfluenceContent[] };
    };
    _links?: {
        webui: string;
        self: string;
        tinyui?: string;
    };
    // Additional fields for search results
    excerpt?: string;
    lastModified?: string;
    // Dynamic fields
    [key: string]: unknown;
}

export interface ConfluenceSearchResult {
    results: Array<{
        content: ConfluenceContent;
        title: string;
        excerpt?: string;
        url?: string;
        lastModified?: string;
    }>;
    start: number;
    limit: number;
    size: number;
    totalSize?: number;
    _links?: {
        base: string;
        context: string;
        next?: string;
        prev?: string;
    };
}

export interface ConfluenceSpacesResult {
    results: ConfluenceSpace[];
    start: number;
    limit: number;
    size: number;
    _links?: {
        base: string;
        context: string;
        next?: string;
    };
}

export interface ConfluenceContentResult {
    results: ConfluenceContent[];
    start: number;
    limit: number;
    size: number;
    _links?: {
        base: string;
        context: string;
        next?: string;
    };
}

export interface ConfluenceConnectionTestResult {
    success: boolean;
    message: string;
    details?: unknown;
}

export interface ConfluenceConfigResolved {
    baseUrl: string;
    authMode: 'basic' | 'bearer';
    username?: string;
    tokenOrPassword?: string;
    rejectUnauthorized: boolean;
    caCertPath?: string;
    spaceKey?: string;
    // Note: isCloudMode required for buildHttpsAgent compatibility
    isCloudMode: boolean;
}

export interface ConfluenceLabel {
    id: string;
    name: string;
    prefix: string;
}

export interface ConfluenceAttachment {
    id: string;
    title: string;
    mediaType: string;
    fileSize: number;
    _links?: {
        download: string;
        webui: string;
    };
}
