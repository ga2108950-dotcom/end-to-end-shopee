import * as fs from 'fs';
import * as path from 'path';

import * as vscode from 'vscode';

import { Logger } from '../config/logger';

export function createUserStoriesViewerWebview(context: vscode.ExtensionContext) {
    const panel = vscode.window.createWebviewPanel(
        'userStoriesViewer',
        'User Stories Viewer',
        vscode.ViewColumn.One,
        {
            enableScripts: true,
            retainContextWhenHidden: true
        }
    );

    // Get the user stories from the user-stories folder
    const userStoriesFolder = path.join(vscode.workspace.rootPath || '', 'user-stories');
    const stories = loadUserStories(userStoriesFolder);

    panel.webview.html = getWebviewContent(stories);

    panel.webview.onDidReceiveMessage(
        message => {
            switch (message.command) {
                case 'copyContent': {
                    vscode.env.clipboard.writeText(message.content);
                    vscode.window.showInformationMessage('Content copied to clipboard!');
                    return;
                }
                case 'openFile': {
                    const filePath = path.join(userStoriesFolder, message.fileName);
                    vscode.workspace.openTextDocument(filePath).then(doc => {
                        vscode.window.showTextDocument(doc);
                    });
                    return;
                }
                case 'refreshFiles': {
                    const refreshedStories = loadUserStories(userStoriesFolder);
                    panel.webview.html = getWebviewContent(refreshedStories);
                    return;
                }
            }
        },
        undefined,
        context.subscriptions
    );
}

interface UserStory {
    fileName: string;
    title: string;
    content: string;
    lastModified: string;
}

function loadUserStories(folderPath: string): UserStory[] {
    const stories: UserStory[] = [];
    
    try {
        if (!fs.existsSync(folderPath)) {
            Logger.info(`User stories folder not found: ${folderPath}`);
            return stories;
        }

        const files = fs.readdirSync(folderPath);
        const mdFiles = files.filter(file => file.endsWith('.md'));

        for (const file of mdFiles) {
            const filePath = path.join(folderPath, file);
            const content = fs.readFileSync(filePath, 'utf8');
            const stats = fs.statSync(filePath);
            
            // Extract title from the first line or use filename
            const lines = content.split('\n');
            const title = lines[0]?.replace(/^#+\s*/, '') || file.replace('.md', '');

            stories.push({
                fileName: file,
                title: title,
                content: content,
                lastModified: stats.mtime.toLocaleString()
            });
        }

        // Sort by last modified (newest first)
        stories.sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());
        
    } catch (error) {
        Logger.error('Error loading user stories:', error);
    }

    return stories;
}

function getWebviewContent(stories: UserStory[]): string {
    const storiesHtml = stories.map(story => `
        <div class="story-card">
            <div class="story-header">
                <h3 class="story-title">${escapeHtml(story.title)}</h3>
                <div class="story-meta">
                    <span class="file-name">${escapeHtml(story.fileName)}</span>
                    <span class="last-modified">Modified: ${escapeHtml(story.lastModified)}</span>
                </div>
            </div>
            <div class="story-content">
                <pre>${escapeHtml(story.content)}</pre>
            </div>
            <div class="story-actions">
                <button onclick="copyContent('${escapeHtml(story.content).replace(/'/g, "\\'")}')">📋 Copy Content</button>
                <button onclick="openFile('${escapeHtml(story.fileName)}')">📝 Open File</button>
            </div>
        </div>
    `).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>User Stories Viewer</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            color: var(--vscode-editor-foreground);
            background-color: var(--vscode-editor-background);
            padding: 1em;
            margin: 0;
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
            border-bottom: 1px solid var(--vscode-panel-border);
            padding-bottom: 15px;
        }
        .header h1 {
            margin: 0;
        }
        .refresh-btn {
            padding: 8px 16px;
            border-radius: 4px;
            border: none;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            cursor: pointer;
        }
        .refresh-btn:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .story-card {
            border: 1px solid var(--vscode-panel-border);
            border-radius: 8px;
            margin-bottom: 20px;
            background-color: var(--vscode-panel-background);
            overflow: hidden;
        }
        .story-header {
            padding: 15px;
            border-bottom: 1px solid var(--vscode-panel-border);
            background-color: var(--vscode-textBlockQuote-background);
        }
        .story-title {
            margin: 0 0 8px 0;
            font-size: 1.2em;
            font-weight: bold;
        }
        .story-meta {
            display: flex;
            justify-content: space-between;
            font-size: 0.9em;
            color: var(--vscode-descriptionForeground);
        }
        .story-content {
            padding: 15px;
            max-height: 300px;
            overflow-y: auto;
            background-color: var(--vscode-textCodeBlock-background);
        }
        .story-content pre {
            margin: 0;
            white-space: pre-wrap;
            word-wrap: break-word;
            font-family: var(--vscode-editor-font-family);
            font-size: var(--vscode-editor-font-size);
        }
        .story-actions {
            padding: 15px;
            display: flex;
            gap: 10px;
        }
        .story-actions button {
            padding: 8px 16px;
            border-radius: 4px;
            border: none;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            cursor: pointer;
            font-size: 0.9em;
        }
        .story-actions button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .empty-state {
            text-align: center;
            padding: 40px;
            color: var(--vscode-descriptionForeground);
        }
        .empty-state h2 {
            margin-bottom: 10px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>📚 Saved User Stories</h1>
        <button class="refresh-btn" onclick="refreshFiles()">🔄 Refresh</button>
    </div>
    
    ${stories.length > 0 ? storiesHtml : `
        <div class="empty-state">
            <h2>No saved user stories found</h2>
            <p>Save some user stories first using the "Save Stories to MD" button in the sidebar.</p>
        </div>
    `}

    <script>
        const vscode = acquireVsCodeApi();
        
        function copyContent(content) {
            vscode.postMessage({
                command: 'copyContent',
                content: content
            });
        }
        
        function openFile(fileName) {
            vscode.postMessage({
                command: 'openFile',
                fileName: fileName
            });
        }
        
        function refreshFiles() {
            vscode.postMessage({
                command: 'refreshFiles'
            });
        }
    </script>
</body>
</html>`;
}

function escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
