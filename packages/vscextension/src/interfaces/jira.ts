// Basic Jira REST API type definitions used by the extension.
// These are intentionally partial; extend as needed.

export interface JiraUser {
	accountId?: string; // Cloud
	displayName: string;
	emailAddress?: string; // Server/DC if permissions allow
}

export interface JiraStatus {
	id: string;
	name: string;
}

export interface JiraIssueFields {
	summary: string;
	description?: string;
	issuetype: { id: string; name: string; iconUrl?: string };
	status: JiraStatus;
	priority?: { id: string; name: string };
	reporter?: JiraUser;
	assignee?: JiraUser | null;
	labels?: string[];
	created?: string;
	updated?: string;
	parent?: { key: string };
	project?: { key: string; id: string; name: string };
	/** When the JIRA REST response includes the 'comment' field, it appears here */
	comment?: JiraCommentResult; // paged comments container (if requested in fields list)
	// Dynamic Xray steps custom field (array of step objects) – field id configured at runtime
	// We model it loosely as any to avoid compile errors if structure varies, but expose a helper type below.
	[key: string]: unknown; // keep index signature for un-modeled custom fields
}

// Xray test step representation (Server/DC & Cloud share similar shape when using standard REST APIs)
export interface XrayTestStep {
  id?: number | string;
  step?: string; // textual action (older versions)
  data?: string; // input data
  result?: string; // expected result
  expectedResult?: string; // some Xray APIs use 'expectedResult' instead of 'result'
  action?: string; // some Xray APIs use 'action' instead of 'step'
  // Additional arbitrary fields retained for forward compatibility
  [key: string]: unknown;
}

export interface JiraIssue {
	id: string;
	key: string;
	self?: string;
	fields: JiraIssueFields;
}

// Lightweight representation of an issue type as returned by project statuses endpoint
export interface JiraIssueType {
	id: string;
	name: string;
	description?: string;
	iconUrl?: string;
	// Some endpoints return status entries grouped under issueType -> statuses
	statuses?: Array<{
		id: string;
		name: string;
		description?: string;
		statusCategory?: { id: number; key: string; colorName: string; name: string };
	}>;
	[key: string]: unknown; // forward compatibility
}

export interface JiraCommentAuthor extends JiraUser { active?: boolean; timeZone?: string }

export interface JiraComment {
	id: string;
	body: string;
	created?: string;
	updated?: string;
	author?: JiraCommentAuthor;
	updateAuthor?: JiraCommentAuthor;
}

export interface JiraCommentResult {
	startAt: number;
	maxResults: number;
	total: number;
	comments: JiraComment[];
}

export interface JiraSearchResult {
	expand?: string;
	startAt?: number;      // Used by Server/DC
	maxResults: number;
	total?: number;        // May not be present in Cloud new API
	issues: JiraIssue[];
	warningMessages?: string[];
	errorMessages?: string[];
	nextPageToken?: string; // Used by Cloud new /search/jql API for pagination
}

export interface ConnectionTestResult {
	success: boolean;
	message: string;
	details?: unknown; // raw upstream payload (e.g., Axios error.response.data)
}

export interface JiraConfigResolved {
	baseUrl: string;
	authMode: 'basic' | 'bearer';
	username?: string; // required for basic authentication
	tokenOrPassword?: string; // API token or PAT
	rejectUnauthorized: boolean;
	caCertPath?: string;
	// Jira Cloud mode flag - when true, uses Cloud-specific API endpoints and authentication
	isCloudMode: boolean;
	// Optional custom field id for Xray manual test steps (e.g., customfield_12345)
	xrayStepsFieldId?: string;
	// Optional custom field id used to store Acceptance Criteria when pushing markdown
	acceptanceCriteriaFieldId?: string;
}
