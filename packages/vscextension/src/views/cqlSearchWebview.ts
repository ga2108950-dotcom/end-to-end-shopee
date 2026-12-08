import * as vscode from 'vscode';
import { Logger } from '../config/logger';

export function createCQLSearchWebview(
    context: vscode.ExtensionContext,
    onSubmit: (cql: string) => Promise<void>
) {
    const panel = vscode.window.createWebviewPanel(
        'confluenceCQLSearch',
        'Confluence CQL Search',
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
                    Logger.info(`Executing CQL: ${message.cql}`);
                    panel.dispose();
                    await onSubmit(message.cql);
                    break;
                case 'useTemplate':
                    panel.webview.postMessage({
                        command: 'setQuery',
                        cql: message.cql
                    });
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
    <title>Confluence CQL Search</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            padding: 20px;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
        }
        .container {
            max-width: 900px;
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
            font-size: 1.1em;
        }
        .form-group {
            margin-bottom: 15px;
        }
        label {
            display: block;
            margin-bottom: 5px;
            font-weight: 500;
        }
        textarea {
            width: 100%;
            min-height: 100px;
            padding: 10px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            font-family: 'Courier New', monospace;
            font-size: 13px;
            box-sizing: border-box;
            resize: vertical;
        }
        textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        .template-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 12px;
            margin-top: 10px;
        }
        .template-card {
            padding: 12px;
            border: 1px solid var(--vscode-input-border);
            border-radius: 5px;
            cursor: pointer;
            transition: all 0.2s;
            background-color: var(--vscode-input-background);
        }
        .template-card:hover {
            background-color: var(--vscode-list-hoverBackground);
            border-color: var(--vscode-textLink-foreground);
            transform: translateY(-2px);
        }
        .template-title {
            font-weight: bold;
            color: var(--vscode-textLink-foreground);
            margin-bottom: 5px;
        }
        .template-cql {
            font-family: 'Courier New', monospace;
            font-size: 11px;
            color: var(--vscode-descriptionForeground);
            background-color: var(--vscode-textBlockQuote-background);
            padding: 6px;
            border-radius: 3px;
            margin-top: 5px;
            word-break: break-all;
        }
        .template-description {
            font-size: 0.85em;
            color: var(--vscode-descriptionForeground);
            margin-top: 5px;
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
            padding: 12px;
            background-color: var(--vscode-textBlockQuote-background);
            border-left: 4px solid var(--vscode-textLink-foreground);
            margin-bottom: 15px;
            font-size: 0.9em;
        }
        .info-box strong {
            color: var(--vscode-textLink-foreground);
        }
        .help-link {
            color: var(--vscode-textLink-foreground);
            text-decoration: none;
            font-size: 0.9em;
        }
        .help-link:hover {
            text-decoration: underline;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🔍 Confluence CQL Search</h1>
        
        <div class="info-box">
            <strong>📖 What is CQL?</strong><br>
            CQL (Confluence Query Language) is a powerful search syntax for finding Confluence content.
            Click any template below to use it, or write your own custom query.
            <br><br>
            <a class="help-link" href="https://confluence.atlassian.com/doc/confluence-search-syntax-158720.html" target="_blank">
                📚 Learn more about CQL →
            </a>
        </div>

        <div class="section">
            <div class="section-title">⚡ Quick Templates</div>
            <div class="template-grid">
                <div class="template-card" onclick="useTemplate('id = 486976320')">
                    <div class="template-title">🆔 By Page ID</div>
                    <div class="template-description">Most reliable - search by exact page ID</div>
                    <div class="template-cql">id = 486976320</div>
                </div>

                <div class="template-card" onclick="useTemplate('space = SEE AND title = \\"Scope of US MVP Epic level\\"')">
                    <div class="template-title">📄 By Title and Space</div>
                    <div class="template-description">Exact title match in specific space</div>
                    <div class="template-cql">space = SEE AND title = "Scope of US MVP Epic level"</div>
                </div>

                <div class="template-card" onclick="useTemplate('space = SEE AND title ~ \\"Scope of US MVP*\\"')">
                    <div class="template-title">🔎 Title with Wildcard</div>
                    <div class="template-description">Partial title match with wildcard</div>
                    <div class="template-cql">space = SEE AND title ~ "Scope of US MVP*"</div>
                </div>

                <div class="template-card" onclick="useTemplate('ancestor = 486976320')">
                    <div class="template-title">👨‍👧‍👦 Child Pages (by Parent ID)</div>
                    <div class="template-description">Get all descendant pages under a parent</div>
                    <div class="template-cql">ancestor = 486976320</div>
                </div>

                <div class="template-card" onclick="useTemplate('parent = 486976320')">
                    <div class="template-title">📁 Direct Children Only</div>
                    <div class="template-description">Get only immediate child pages</div>
                    <div class="template-cql">parent = 486976320</div>
                </div>

                <div class="template-card" onclick="useTemplate('type = page AND space = SEE')">
                    <div class="template-title">📑 All Pages in Space</div>
                    <div class="template-description">Get all pages from a specific space</div>
                    <div class="template-cql">type = page AND space = SEE</div>
                </div>

                <div class="template-card" onclick="useTemplate('type = page AND lastModified >= now(\\"-7d\\")')">
                    <div class="template-title">📅 Recently Updated</div>
                    <div class="template-description">Pages modified in last 7 days</div>
                    <div class="template-cql">type = page AND lastModified >= now("-7d")</div>
                </div>

                <div class="template-card" onclick="useTemplate('text ~ \\"API\\" AND space = SEE')">
                    <div class="template-title">🔤 Text Search</div>
                    <div class="template-description">Search page content for text</div>
                    <div class="template-cql">text ~ "API" AND space = SEE</div>
                </div>

                <div class="template-card" onclick="useTemplate('creator = currentUser() AND type = page')">
                    <div class="template-title">👤 My Pages</div>
                    <div class="template-description">Pages created by current user</div>
                    <div class="template-cql">creator = currentUser() AND type = page</div>
                </div>

                <div class="template-card" onclick="useTemplate('label = \\"important\\" AND space = SEE')">
                    <div class="template-title">🏷️ By Label</div>
                    <div class="template-description">Pages with specific label</div>
                    <div class="template-cql">label = "important" AND space = SEE</div>
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-title">✏️ Custom CQL Query</div>
            <div class="form-group">
                <label for="cqlInput">Enter your CQL query:</label>
                <textarea 
                    id="cqlInput" 
                    placeholder="e.g., type = page AND space = SEE AND title ~ \\"Requirements*\\""
                    rows="4"
                ></textarea>
            </div>
        </div>

        <div class="button-group">
            <button class="btn-primary" onclick="submit()">
                🚀 Execute Search
            </button>
            <button class="btn-secondary" onclick="cancel()">
                ❌ Cancel
            </button>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        
        function useTemplate(cql) {
            const input = document.getElementById('cqlInput');
            input.value = cql;
            input.focus();
            // Scroll to the input
            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        
        function submit() {
            const cql = document.getElementById('cqlInput').value.trim();
            
            if (!cql) {
                alert('⚠️ Please enter a CQL query or select a template');
                document.getElementById('cqlInput').focus();
                return;
            }
            
            vscode.postMessage({
                command: 'submit',
                cql: cql
            });
        }
        
        function cancel() {
            vscode.postMessage({ command: 'cancel' });
        }
        
        // Handle message from extension
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
                case 'setQuery':
                    document.getElementById('cqlInput').value = message.cql;
                    break;
            }
        });
        
        // Handle Ctrl/Cmd+Enter to submit
        document.getElementById('cqlInput').addEventListener('keydown', function(event) {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                submit();
            }
        });
        
        // Auto-focus CQL input
        document.getElementById('cqlInput').focus();
    </script>
</body>
</html>`;
}
