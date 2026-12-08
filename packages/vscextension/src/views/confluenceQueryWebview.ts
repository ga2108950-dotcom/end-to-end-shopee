import * as vscode from 'vscode';
import { Logger } from '../config/logger';

export interface ConfluenceQueryResult {
    type: 'space' | 'cql' | 'pageId';
    spaceKey?: string;
    pageTitle?: string;
    fetchAllPages?: boolean;
    fetchWithChildren?: boolean;
    cql?: string;
    pageId?: string;
}

export function createConfluenceQueryWebview(
    context: vscode.ExtensionContext,
    onSubmit: (result: ConfluenceQueryResult) => Promise<void>
) {
    const panel = vscode.window.createWebviewPanel(
        'confluenceQueryBuilder',
        'Confluence Query Builder',
        vscode.ViewColumn.One,
        {
            enableScripts: true,
            retainContextWhenHidden: true,
            localResourceRoots: [] // Restrict local resource access
        }
    );

    // Generate nonce for Content-Security-Policy
    const nonce = getNonce();
    panel.webview.html = getWebviewContent(nonce);

    panel.webview.onDidReceiveMessage(
        async (message) => {
            switch (message.command) {
                case 'submit':
                    Logger.info(`Confluence query: ${JSON.stringify(message.data)}`);
                    panel.dispose();
                    await onSubmit(message.data as ConfluenceQueryResult);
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

function getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}

function getWebviewContent(nonce: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
    <title>Confluence Query Builder</title>
    <style>
        * {
            box-sizing: border-box;
        }
        body {
            font-family: var(--vscode-font-family);
            padding: 20px;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            margin: 0;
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
            display: flex;
            align-items: center;
            gap: 10px;
        }
        
        /* Tab Navigation */
        .tab-nav {
            display: flex;
            border-bottom: 2px solid var(--vscode-panel-border);
            margin-bottom: 20px;
        }
        .tab-btn {
            padding: 12px 24px;
            border: none;
            background: none;
            color: var(--vscode-foreground);
            cursor: pointer;
            font-size: 14px;
            font-weight: 500;
            border-bottom: 2px solid transparent;
            margin-bottom: -2px;
            transition: all 0.2s;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .tab-btn:hover {
            background-color: var(--vscode-list-hoverBackground);
        }
        .tab-btn.active {
            color: var(--vscode-textLink-foreground);
            border-bottom-color: var(--vscode-textLink-foreground);
        }
        .tab-content {
            display: none;
        }
        .tab-content.active {
            display: block;
        }
        
        .section {
            margin-bottom: 20px;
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
        input[type="text"], textarea {
            width: 100%;
            padding: 10px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            font-family: var(--vscode-font-family);
            font-size: 13px;
        }
        textarea {
            font-family: 'Courier New', monospace;
            min-height: 80px;
            resize: vertical;
        }
        input[type="text"]:focus, textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        
        .radio-group {
            margin-top: 10px;
        }
        .radio-option {
            margin-bottom: 10px;
            padding: 12px;
            border: 1px solid var(--vscode-input-border);
            border-radius: 5px;
            cursor: pointer;
            transition: all 0.2s;
            display: flex;
            align-items: flex-start;
            gap: 10px;
        }
        .radio-option:hover {
            background-color: var(--vscode-list-hoverBackground);
            border-color: var(--vscode-textLink-foreground);
        }
        .radio-option.selected {
            background-color: var(--vscode-list-activeSelectionBackground);
            border-color: var(--vscode-textLink-foreground);
        }
        .radio-option input[type="radio"],
        .radio-option input[type="checkbox"] {
            margin-top: 3px;
        }
        .radio-content {
            flex: 1;
        }
        .radio-title {
            font-weight: bold;
            margin-bottom: 3px;
        }
        .radio-description {
            font-size: 0.85em;
            color: var(--vscode-descriptionForeground);
        }
        
        /* Template Grid */
        .template-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 10px;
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
            margin-bottom: 4px;
            font-size: 0.95em;
        }
        .template-cql {
            font-family: 'Courier New', monospace;
            font-size: 11px;
            color: var(--vscode-descriptionForeground);
            background-color: var(--vscode-textBlockQuote-background);
            padding: 5px;
            border-radius: 3px;
            margin-top: 5px;
            word-break: break-all;
        }
        .template-description {
            font-size: 0.8em;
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
            padding: 12px;
            background-color: var(--vscode-textBlockQuote-background);
            border-left: 4px solid var(--vscode-textLink-foreground);
            margin-bottom: 15px;
            font-size: 0.9em;
        }
        .info-box strong {
            color: var(--vscode-textLink-foreground);
        }
        
        .example {
            color: var(--vscode-descriptionForeground);
            font-style: italic;
            font-size: 0.85em;
            margin-top: 3px;
        }
        
        .checkbox-option {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-top: 10px;
            padding: 8px;
            background-color: var(--vscode-input-background);
            border-radius: 3px;
        }
        .checkbox-option label {
            margin: 0;
            font-weight: normal;
            cursor: pointer;
        }
        
        .help-link {
            color: var(--vscode-textLink-foreground);
            text-decoration: none;
            font-size: 0.9em;
        }
        .help-link:hover {
            text-decoration: underline;
        }
        
        #pageTitleGroup, #pageIdInputGroup {
            display: none;
            margin-top: 15px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🌐 Confluence Query Builder</h1>
        
        <!-- Tab Navigation -->
        <div class="tab-nav">
            <button class="tab-btn active" id="tab-btn-browse" data-tab="browse">
                📚 Browse Space
            </button>
            <button class="tab-btn" id="tab-btn-search" data-tab="search">
                🔍 CQL Search
            </button>
            <button class="tab-btn" id="tab-btn-pageId" data-tab="pageId">
                🆔 Fetch by ID
            </button>
        </div>
        
        <!-- Tab 1: Browse Space -->
        <div id="tab-browse" class="tab-content active">
            <div class="info-box">
                <strong>📖 Browse Confluence Space</strong><br>
                Fetch pages from a specific space. You can get all pages or search for specific ones by title.
            </div>
            
            <div class="section">
                <div class="section-title">1. Space Key</div>
                <div class="form-group">
                    <label for="spaceKey">Enter Space Key (Required) *</label>
                    <input 
                        type="text" 
                        id="spaceKey" 
                        placeholder="e.g., SEE, DEV, PROJ"
                    />
                    <div class="example">Example: If your space URL is https://confluence.se.com/display/SEE, the space key is "SEE"</div>
                </div>
            </div>

            <div class="section">
                <div class="section-title">2. What to Fetch</div>
                <div class="radio-group">
                    <div class="radio-option selected" id="radio-all">
                        <input type="radio" id="fetchAll" name="fetchOption" value="all" checked>
                        <div class="radio-content">
                            <div class="radio-title">📄 All Pages in Space</div>
                            <div class="radio-description">Fetch all top-level pages from the specified space</div>
                        </div>
                    </div>
                    
                    <div class="radio-option" id="radio-specific">
                        <input type="radio" id="fetchSpecific" name="fetchOption" value="specific">
                        <div class="radio-content">
                            <div class="radio-title">🔍 Specific Page by Title</div>
                            <div class="radio-description">Search for a specific page by its title</div>
                        </div>
                    </div>
                </div>

                <div id="pageTitleGroup" class="form-group">
                    <label for="pageTitle">Page Title</label>
                    <input 
                        type="text" 
                        id="pageTitle" 
                        placeholder="e.g., Requirements, API Documentation"
                    />
                    <div class="example">Enter exact or partial title to search for</div>
                </div>
                
                <div class="checkbox-option">
                    <input type="checkbox" id="fetchWithChildren">
                    <label for="fetchWithChildren">📁 Also fetch all child/sub-pages</label>
                </div>
            </div>
        </div>
        
        <!-- Tab 2: CQL Search -->
        <div id="tab-search" class="tab-content">
            <div class="info-box">
                <strong>📖 CQL (Confluence Query Language)</strong><br>
                Use powerful search queries to find content. Click a template or write your own.
                <br><br>
                <a class="help-link" href="https://confluence.atlassian.com/doc/confluence-search-syntax-158720.html" target="_blank">
                    📚 Learn more about CQL →
                </a>
            </div>
            
            <div class="section">
                <div class="section-title">⚡ Quick Templates</div>
                <div class="template-grid">
                    <div class="template-card" data-cql="id = 486976320">
                        <div class="template-title">🆔 By Page ID</div>
                        <div class="template-description">Search by exact page ID</div>
                        <div class="template-cql">id = 486976320</div>
                    </div>

                    <div class="template-card" data-cql='space = SEE AND title = "Page Title"'>
                        <div class="template-title">📄 By Title & Space</div>
                        <div class="template-description">Exact title match</div>
                        <div class="template-cql">space = SEE AND title = "Page Title"</div>
                    </div>

                    <div class="template-card" data-cql="ancestor = 486976320">
                        <div class="template-title">👨‍👧‍👦 All Descendants</div>
                        <div class="template-description">All pages under a parent</div>
                        <div class="template-cql">ancestor = 486976320</div>
                    </div>

                    <div class="template-card" data-cql="parent = 486976320">
                        <div class="template-title">📁 Direct Children</div>
                        <div class="template-description">Immediate child pages only</div>
                        <div class="template-cql">parent = 486976320</div>
                    </div>

                    <div class="template-card" data-cql='space = SEE AND title ~ "keyword*"'>
                        <div class="template-title">🔎 Title Wildcard</div>
                        <div class="template-description">Partial title match</div>
                        <div class="template-cql">title ~ "keyword*"</div>
                    </div>

                    <div class="template-card" data-cql="type = page AND space = SEE">
                        <div class="template-title">📑 All in Space</div>
                        <div class="template-description">All pages from space</div>
                        <div class="template-cql">type = page AND space = SEE</div>
                    </div>

                    <div class="template-card" data-cql='text ~ "search term" AND space = SEE'>
                        <div class="template-title">🔤 Content Search</div>
                        <div class="template-description">Search page content</div>
                        <div class="template-cql">text ~ "search term"</div>
                    </div>

                    <div class="template-card" data-cql='lastModified >= now("-7d")'>
                        <div class="template-title">📅 Recently Updated</div>
                        <div class="template-description">Last 7 days</div>
                        <div class="template-cql">lastModified >= now("-7d")</div>
                    </div>
                </div>
            </div>

            <div class="section">
                <div class="section-title">✏️ Custom CQL Query</div>
                <div class="form-group">
                    <label for="cqlInput">Enter your CQL query:</label>
                    <textarea 
                        id="cqlInput" 
                        placeholder='e.g., type = page AND space = SEE AND title ~ "Requirements*"'
                        rows="3"
                    ></textarea>
                </div>
            </div>
        </div>
        
        <!-- Tab 3: Fetch by Page ID -->
        <div id="tab-pageId" class="tab-content">
            <div class="info-box">
                <strong>🆔 Fetch by Page ID</strong><br>
                Enter a specific page ID to fetch that page directly. This is the most reliable method.
                <br><br>
                You can find the page ID in the URL: <code>/pages/486976320/Page+Title</code>
            </div>
            
            <div class="section">
                <div class="section-title">Page ID</div>
                <div class="form-group">
                    <label for="pageIdInput">Enter Page ID *</label>
                    <input 
                        type="text" 
                        id="pageIdInput" 
                        placeholder="e.g., 486976320"
                    />
                    <div class="example">The numeric ID from the page URL</div>
                </div>
                
                <div class="checkbox-option">
                    <input type="checkbox" id="fetchChildrenById" checked>
                    <label for="fetchChildrenById">📁 Also fetch all child/sub-pages</label>
                </div>
            </div>
        </div>
        
        <div class="button-group">
            <button class="btn-primary" id="submitBtn">
                🚀 <span id="submitText">Fetch Pages</span>
            </button>
            <button class="btn-secondary" id="cancelBtn">
                ❌ Cancel
            </button>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        let activeTab = 'browse';
        
        // Tab switching
        function switchTab(tabName) {
            activeTab = tabName;
            
            // Update tab buttons
            document.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tab === tabName);
            });
            
            // Update tab content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.toggle('active', content.id === 'tab-' + tabName);
            });
            
            // Update submit button text
            updateSubmitText();
        }
        
        function updateSubmitText() {
            const submitText = document.getElementById('submitText');
            switch(activeTab) {
                case 'browse':
                    submitText.textContent = 'Fetch Pages';
                    break;
                case 'search':
                    submitText.textContent = 'Execute Search';
                    break;
                case 'pageId':
                    submitText.textContent = 'Fetch Page';
                    break;
            }
        }
        
        function selectFetchOption(option) {
            const allRadio = document.getElementById('fetchAll');
            const specificRadio = document.getElementById('fetchSpecific');
            const pageTitleGroup = document.getElementById('pageTitleGroup');
            
            document.querySelectorAll('.radio-option').forEach(el => el.classList.remove('selected'));
            
            if (option === 'all') {
                allRadio.checked = true;
                document.getElementById('radio-all').classList.add('selected');
                pageTitleGroup.style.display = 'none';
            } else {
                specificRadio.checked = true;
                document.getElementById('radio-specific').classList.add('selected');
                pageTitleGroup.style.display = 'block';
                document.getElementById('pageTitle').focus();
            }
        }
        
        function useTemplate(cql) {
            const input = document.getElementById('cqlInput');
            input.value = cql;
            input.focus();
            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        
        function submit() {
            let data = {};
            
            switch(activeTab) {
                case 'browse':
                    const spaceKey = document.getElementById('spaceKey').value.trim();
                    if (!spaceKey) {
                        alert('Please enter a Space Key');
                        document.getElementById('spaceKey').focus();
                        return;
                    }
                    
                    const fetchAll = document.getElementById('fetchAll').checked;
                    const pageTitle = document.getElementById('pageTitle').value.trim();
                    
                    if (!fetchAll && !pageTitle) {
                        alert('Please enter a Page Title or select "All Pages in Space"');
                        document.getElementById('pageTitle').focus();
                        return;
                    }
                    
                    data = {
                        type: 'space',
                        spaceKey: spaceKey,
                        pageTitle: pageTitle || undefined,
                        fetchAllPages: fetchAll,
                        fetchWithChildren: document.getElementById('fetchWithChildren').checked
                    };
                    break;
                    
                case 'search':
                    const cql = document.getElementById('cqlInput').value.trim();
                    if (!cql) {
                        alert('Please enter a CQL query or select a template');
                        document.getElementById('cqlInput').focus();
                        return;
                    }
                    data = {
                        type: 'cql',
                        cql: cql
                    };
                    break;
                    
                case 'pageId':
                    const pageId = document.getElementById('pageIdInput').value.trim();
                    if (!pageId) {
                        alert('Please enter a Page ID');
                        document.getElementById('pageIdInput').focus();
                        return;
                    }
                    if (!/^\\d+$/.test(pageId)) {
                        alert('Page ID must be a number');
                        document.getElementById('pageIdInput').focus();
                        return;
                    }
                    data = {
                        type: 'pageId',
                        pageId: pageId,
                        fetchWithChildren: document.getElementById('fetchChildrenById').checked
                    };
                    break;
            }
            
            vscode.postMessage({ command: 'submit', data: data });
        }
        
        function cancel() {
            vscode.postMessage({ command: 'cancel' });
        }
        
        // Attach event listeners
        document.getElementById('tab-btn-browse').addEventListener('click', function() { switchTab('browse'); });
        document.getElementById('tab-btn-search').addEventListener('click', function() { switchTab('search'); });
        document.getElementById('tab-btn-pageId').addEventListener('click', function() { switchTab('pageId'); });
        
        document.getElementById('radio-all').addEventListener('click', function() { selectFetchOption('all'); });
        document.getElementById('radio-specific').addEventListener('click', function() { selectFetchOption('specific'); });
        
        document.querySelectorAll('.template-card').forEach(function(card) {
            card.addEventListener('click', function() {
                useTemplate(this.dataset.cql);
            });
        });
        
        document.getElementById('submitBtn').addEventListener('click', submit);
        document.getElementById('cancelBtn').addEventListener('click', cancel);
        
        // Handle keyboard shortcuts
        document.addEventListener('keydown', function(event) {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                submit();
            }
            if (event.key === 'Escape') {
                cancel();
            }
        });
        
        // Focus first input on load
        document.getElementById('spaceKey').focus();
    </script>
</body>
</html>`.replace('<script>', `<script nonce="${nonce}">`);
}
