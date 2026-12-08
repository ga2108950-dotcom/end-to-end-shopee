import * as vscode from 'vscode';

import { Logger } from '../config/logger';

function getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}

export function createInputWebview(context: vscode.ExtensionContext, onFetch: (jql: string) => void) {
    const panel = vscode.window.createWebviewPanel(
        'jiraInput',
    'SE JIRA Query Builder',
        vscode.ViewColumn.One,
        {
            enableScripts: true,
            localResourceRoots: [] // Restrict local resource access
        }
    );

    const nonce = getNonce();
    panel.webview.html = getWebviewContent(nonce);

    panel.webview.onDidReceiveMessage(
        message => {
            switch (message.command) {
                case 'fetchStories':
                    Logger.info(`Webview received fetchStories command with JQL: ${message.jql}`);
                    onFetch(message.jql);
                    panel.dispose(); // Close the webview after fetching
                    return;
            }
        },
        undefined,
        context.subscriptions
    );
}

function getWebviewContent(nonce: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
    <title>SE JIRA Query Builder</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            color: var(--vscode-editor-foreground);
            background-color: var(--vscode-editor-background);
            padding: 1em;
            margin: 0;
        }
        .container {
            display: flex;
            flex-direction: column;
            gap: 15px;
            max-width: 800px;
        }
        .form-group {
            display: flex;
            flex-direction: column;
            gap: 5px;
        }
        .form-row {
            display: flex;
            gap: 10px;
            align-items: center;
        }
        label {
            font-weight: bold;
            min-width: 120px;
        }
        input, select, textarea {
            padding: 8px;
            border-radius: 4px;
            border: 1px solid var(--vscode-input-border);
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            flex: 1;
        }
        textarea {
            min-height: 80px;
            font-family: var(--vscode-editor-font-family);
            font-size: var(--vscode-editor-font-size);
        }
        select {
            cursor: pointer;
        }
        button {
            padding: 12px 24px;
            border-radius: 5px;
            border: none;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            cursor: pointer;
            text-align: center;
            font-weight: bold;
        }
        button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .secondary-button {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .secondary-button:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        .button-group {
            display: flex;
            gap: 10px;
        }
        .section {
            border: 1px solid var(--vscode-panel-border);
            padding: 15px;
            border-radius: 5px;
            background-color: var(--vscode-panel-background);
        }
        .section-title {
            font-size: 1.1em;
            font-weight: bold;
            margin-bottom: 10px;
        }
        .help-text {
            font-size: 0.9em;
            color: var(--vscode-descriptionForeground);
            font-style: italic;
        }
        .jql-preview {
            background-color: var(--vscode-textCodeBlock-background);
            border: 1px solid var(--vscode-input-border);
            padding: 10px;
            border-radius: 4px;
            font-family: var(--vscode-editor-font-family);
            font-size: var(--vscode-editor-font-size);
            white-space: pre-wrap;
            word-break: break-all;
        }
    </style>
</head>
<body>
    <div class="container">
    <h1>SE JIRA Query Builder</h1>
        <p class="help-text">Fill out the fields below or write your own JQL.</p>
        
        <div class="section">
            <div class="section-title">Basic Filters</div>
            
            <div class="form-group">
                <div class="form-row">
                    <label for="project">Project:</label>
                    <input type="text" id="project" placeholder="e.g., POC, PROJ" />
                </div>
                <div class="help-text">Project key(s) - separate multiple with commas</div>
            </div>

            <div class="form-group">
                <div class="form-row">
                    <label for="issueType">Issue Type:</label>
                    <select id="issueType">
                        <option value="">All Types</option>
                        <option value="Story">Story</option>
                        <option value="Bug">Bug</option>
                        <option value="Task">Task</option>
                        <option value="Epic">Epic</option>
                        <option value="Sub-task">Sub-task</option>
                        <option value="Test">Test</option>
                    </select>
                </div>
            </div>

            <div class="form-group">
                <div class="form-row">
                    <label for="status">Status:</label>
                    <select id="status">
                        <option value="">All Statuses</option>
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                        <option value="Done">Done</option>
                        <option value="To Do">To Do</option>
                    </select>
                </div>
            </div>

            <div class="form-group">
                <div class="form-row">
                    <label for="priority">Priority:</label>
                    <select id="priority">
                        <option value="">All Priorities</option>
                        <option value="Highest">Highest</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                        <option value="Lowest">Lowest</option>
                    </select>
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-title">Advanced Filters</div>
            
            <div class="form-group">
                <div class="form-row">
                    <label for="issueKey">Issue Key:</label>
                    <input type="text" id="issueKey" placeholder="e.g., POC-123 or POC-123,POC-456" />
                </div>
                <div class="help-text">Separate multiple issue keys with commas</div>
            </div>

            <div class="form-group">
                <div class="form-row">
                    <label for="labels">Labels:</label>
                    <input type="text" id="labels" placeholder="e.g., urgent, backend" />
                </div>
                <div class="help-text">Separate multiple labels with commas</div>
            </div>

            <div class="form-group">
                <div class="form-row">
                    <label for="fixVersion">Fix Version:</label>
                    <input type="text" id="fixVersion" placeholder="e.g., 1.0.0" />
                </div>
            </div>

            <div class="form-group">
                <div class="form-row">
                    <label for="component">Component:</label>
                    <input type="text" id="component" placeholder="e.g., API, Frontend" />
                </div>
            </div>

            <div class="form-group">
                <div class="form-row">
                    <label for="createdDate">Created:</label>
                    <select id="createdDateType">
                        <option value="">Any time</option>
                        <option value="after">After</option>
                        <option value="before">Before</option>
                        <option value="between">Between</option>
                        <option value="lastWeek">Last week</option>
                        <option value="lastMonth">Last month</option>
                    </select>
                    <input type="date" id="createdDate" style="display:none;" />
                    <input type="date" id="createdDateEnd" style="display:none;" />
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-title">Custom JQL</div>
            <div class="form-group">
                <label for="customJql">Custom JQL Query:</label>
                <textarea id="customJql" placeholder="Enter your own JQL query here (this will override the form above)"></textarea>
                <div class="help-text">If provided, this will be used instead of the form fields above</div>
            </div>
        </div>

        <div class="section">
            <div class="section-title">Generated JQL Preview</div>
            <div id="jqlPreview" class="jql-preview">project IS NOT EMPTY</div>
        </div>

        <div class="button-group">
            <button id="fetchButton">Fetch Issues</button>
            <button id="previewButton" class="secondary-button">Update Preview</button>
        </div>
    </div>

    <script nonce="${nonce}">
        const vscode = acquireVsCodeApi();
        
        function updateJQLPreview() {
            const customJql = document.getElementById('customJql').value.trim();
            if (customJql) {
                document.getElementById('jqlPreview').textContent = customJql;
                return;
            }

            let jqlParts = [];
            
            // Issue Key
            const issueKey = document.getElementById('issueKey').value.trim();
            if (issueKey) {
                const keys = issueKey.split(',').map(k => k.trim()).filter(k => k);
                if (keys.length === 1) {
                    jqlParts.push(\`key = \${keys[0]}\`);
                } else if (keys.length > 1) {
                    jqlParts.push(\`key in (\${keys.join(', ')})\`);
                }
            }
            
            // Project
            const project = document.getElementById('project').value.trim();
            if (project) {
                const projects = project.split(',').map(p => p.trim()).filter(p => p);
                if (projects.length === 1) {
                    jqlParts.push(\`project = \${projects[0]}\`);
                } else if (projects.length > 1) {
                    jqlParts.push(\`project in (\${projects.join(', ')})\`);
                }
            }
            
            // Issue Type
            const issueType = document.getElementById('issueType').value;
            if (issueType) {
                jqlParts.push(\`issuetype = \${issueType}\`);
            }
            
            // Status
            const status = document.getElementById('status').value;
            if (status) {
                jqlParts.push(\`status = "\${status}"\`);
            }
            
            // Priority
            const priority = document.getElementById('priority').value;
            if (priority) {
                jqlParts.push(\`priority = \${priority}\`);
            }
            
            // Labels
            const labels = document.getElementById('labels').value.trim();
            if (labels) {
                const labelList = labels.split(',').map(l => l.trim()).filter(l => l);
                labelList.forEach(label => {
                    jqlParts.push(\`labels = \${label}\`);
                });
            }
            
            // Fix Version
            const fixVersion = document.getElementById('fixVersion').value.trim();
            if (fixVersion) {
                jqlParts.push(\`fixVersion = "\${fixVersion}"\`);
            }
            
            // Component
            const component = document.getElementById('component').value.trim();
            if (component) {
                jqlParts.push(\`component = "\${component}"\`);
            }
            
            // Created Date
            const createdDateType = document.getElementById('createdDateType').value;
            const createdDate = document.getElementById('createdDate').value;
            const createdDateEnd = document.getElementById('createdDateEnd').value;
            
            if (createdDateType && createdDateType !== '') {
                switch (createdDateType) {
                    case 'after':
                        if (createdDate) jqlParts.push(\`created >= "\${createdDate}"\`);
                        break;
                    case 'before':
                        if (createdDate) jqlParts.push(\`created <= "\${createdDate}"\`);
                        break;
                    case 'between':
                        if (createdDate && createdDateEnd) {
                            jqlParts.push(\`created >= "\${createdDate}" AND created <= "\${createdDateEnd}"\`);
                        }
                        break;
                    case 'lastWeek':
                        jqlParts.push('created >= -1w');
                        break;
                    case 'lastMonth':
                        jqlParts.push('created >= -1M');
                        break;
                }
            }
            
            const finalJql = jqlParts.length > 0 ? jqlParts.join(' AND ') : 'project IS NOT EMPTY';
            document.getElementById('jqlPreview').textContent = finalJql;
        }
        
        // Update preview when form changes
        document.querySelectorAll('input, select, textarea').forEach(element => {
            element.addEventListener('input', updateJQLPreview);
            element.addEventListener('change', updateJQLPreview);
        });
        
        // Show/hide date inputs based on selection
        document.getElementById('createdDateType').addEventListener('change', function() {
            const type = this.value;
            const dateInput = document.getElementById('createdDate');
            const dateEndInput = document.getElementById('createdDateEnd');
            
            if (type === 'after' || type === 'before') {
                dateInput.style.display = 'block';
                dateEndInput.style.display = 'none';
            } else if (type === 'between') {
                dateInput.style.display = 'block';
                dateEndInput.style.display = 'block';
            } else {
                dateInput.style.display = 'none';
                dateEndInput.style.display = 'none';
            }
            updateJQLPreview();
        });
        
        document.getElementById('fetchButton').addEventListener('click', () => {
            const customJql = document.getElementById('customJql').value.trim();
            const jql = customJql || document.getElementById('jqlPreview').textContent;
            
            vscode.postMessage({
                command: 'fetchStories',
                jql: jql
            });
        });
        
        document.getElementById('previewButton').addEventListener('click', updateJQLPreview);
        
        // Initialize preview
        updateJQLPreview();
    </script>
</body>
</html>`;
}
