import * as vscode from 'vscode';
import { Logger } from '../config/logger';

export function createConfluenceInputWebview(
    context: vscode.ExtensionContext,
    onSubmit: (spaceKey: string, pageTitle?: string, fetchAllPages?: boolean) => Promise<void>
) {
    const panel = vscode.window.createWebviewPanel(
        'confluenceQueryBuilder',
        'Confluence Query Builder',
        vscode.ViewColumn.One,
        {
            enableScripts: true,
            retainContextWhenHidden: true
        }
    );

    panel.webview.html = getWebviewContent();

    panel.webview.onDidReceiveMessage(
        async (message) => {
            switch (message.command) {
                case 'submit':
                    Logger.info(`Confluence query: Space=${message.spaceKey}, Page=${message.pageTitle || 'ALL'}, FetchAll=${message.fetchAllPages}`);
                    panel.dispose();
                    await onSubmit(message.spaceKey, message.pageTitle, message.fetchAllPages);
                    break;
                case 'cancel':
                    panel.dispose();
                    break;
            }
        },
        undefined,
        context.subscriptions
    );
}

function getWebviewContent(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Confluence Query Builder</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            padding: 20px;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
        }
        h1 {
            color: var(--vscode-foreground);
            border-bottom: 1px solid var(--vscode-panel-border);
            padding-bottom: 10px;
            margin-bottom: 20px;
        }
        .section {
            margin-bottom: 25px;
            padding: 15px;
            background-color: var(--vscode-editor-inactiveSelectionBackground);
            border-radius: 5px;
        }
        .section-title {
            font-weight: bold;
            margin-bottom: 10px;
            color: var(--vscode-textLink-foreground);
        }
        .form-group {
            margin-bottom: 15px;
        }
        label {
            display: block;
            margin-bottom: 5px;
            font-weight: 500;
        }
        input[type="text"] {
            width: 100%;
            padding: 8px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            font-family: var(--vscode-font-family);
            box-sizing: border-box;
        }
        input[type="text"]:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        .radio-group {
            margin-top: 10px;
        }
        .radio-option {
            margin-bottom: 10px;
            padding: 10px;
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            cursor: pointer;
            transition: background-color 0.2s;
        }
        .radio-option:hover {
            background-color: var(--vscode-list-hoverBackground);
        }
        .radio-option input[type="radio"] {
            margin-right: 10px;
        }
        .radio-option label {
            display: inline;
            margin: 0;
            cursor: pointer;
            font-weight: normal;
        }
        .radio-description {
            margin-left: 28px;
            font-size: 0.9em;
            color: var(--vscode-descriptionForeground);
        }
        .button-group {
            display: flex;
            gap: 10px;
            margin-top: 20px;
        }
        button {
            padding: 10px 20px;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-family: var(--vscode-font-family);
            font-size: 14px;
            flex: 1;
        }
        .btn-primary {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .btn-primary:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .btn-secondary {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-secondary:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        .info-box {
            padding: 10px;
            background-color: var(--vscode-textBlockQuote-background);
            border-left: 4px solid var(--vscode-textLink-foreground);
            margin-bottom: 15px;
            font-size: 0.9em;
        }
        .example {
            color: var(--vscode-descriptionForeground);
            font-style: italic;
            font-size: 0.85em;
            margin-top: 3px;
        }
        #pageTitleGroup {
            display: none;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🌐 Confluence Query Builder</h1>
        
        <div class="info-box">
            <strong>📚 What do you want to fetch?</strong><br>
            Choose to fetch all pages from a space or search for a specific page by title.
        </div>

        <div class="section">
            <div class="section-title">1. Confluence Space</div>
            <div class="form-group">
                <label for="spaceKey">Space Key (Required) *</label>
                <input 
                    type="text" 
                    id="spaceKey" 
                    placeholder="e.g., DEV, PROJ, TEAM, DOC"
                    required
                />
                <div class="example">Example: If your space URL is https://confluence.se.com/display/DEV, the space key is "DEV"</div>
            </div>
        </div>

        <div class="section">
            <div class="section-title">2. What to Fetch</div>
            <div class="radio-group">
                <div class="radio-option" onclick="selectOption('all')">
                    <input type="radio" id="fetchAll" name="fetchOption" value="all" checked>
                    <label for="fetchAll"><strong>📄 All Pages in Space</strong></label>
                    <div class="radio-description">Fetch all pages from the specified space (up to 50 pages)</div>
                </div>
                
                <div class="radio-option" onclick="selectOption('specific')">
                    <input type="radio" id="fetchSpecific" name="fetchOption" value="specific">
                    <label for="fetchSpecific"><strong>🔍 Specific Page by Title</strong></label>
                    <div class="radio-description">Search for a specific page by its exact or partial title</div>
                </div>
            </div>

            <div id="pageTitleGroup" class="form-group" style="margin-top: 15px;">
                <label for="pageTitle">Page Title (Optional)</label>
                <input 
                    type="text" 
                    id="pageTitle" 
                    placeholder="e.g., Requirements, API Documentation"
                />
                <div class="example">Enter the exact page title or partial title to search for</div>
            </div>
        </div>

        <div class="button-group">
            <button class="btn-primary" onclick="submit()">
                <span id="submitText">🚀 Fetch Pages</span>
            </button>
            <button class="btn-secondary" onclick="cancel()">
                ❌ Cancel
            </button>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        
        function selectOption(option) {
            const allRadio = document.getElementById('fetchAll');
            const specificRadio = document.getElementById('fetchSpecific');
            const pageTitleGroup = document.getElementById('pageTitleGroup');
            const submitText = document.getElementById('submitText');
            
            if (option === 'all') {
                allRadio.checked = true;
                pageTitleGroup.style.display = 'none';
                submitText.textContent = '🚀 Fetch All Pages';
            } else {
                specificRadio.checked = true;
                pageTitleGroup.style.display = 'block';
                submitText.textContent = '🔍 Search Page';
                document.getElementById('pageTitle').focus();
            }
        }
        
        function submit() {
            const spaceKey = document.getElementById('spaceKey').value.trim();
            const pageTitle = document.getElementById('pageTitle').value.trim();
            const fetchAll = document.getElementById('fetchAll').checked;
            
            if (!spaceKey) {
                alert('⚠️ Please enter a Space Key');
                document.getElementById('spaceKey').focus();
                return;
            }
            
            if (!fetchAll && !pageTitle) {
                alert('⚠️ Please enter a Page Title or select "All Pages in Space"');
                document.getElementById('pageTitle').focus();
                return;
            }
            
            vscode.postMessage({
                command: 'submit',
                spaceKey: spaceKey,
                pageTitle: pageTitle || undefined,
                fetchAllPages: fetchAll
            });
        }
        
        function cancel() {
            vscode.postMessage({ command: 'cancel' });
        }
        
        // Handle Enter key
        document.addEventListener('keydown', function(event) {
            if (event.key === 'Enter') {
                submit();
            }
        });
        
        // Auto-focus space key input
        document.getElementById('spaceKey').focus();
    </script>
</body>
</html>`;
}
