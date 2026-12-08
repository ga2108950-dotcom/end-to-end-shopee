import * as vscode from 'vscode';

import { Logger } from '../config/logger';

interface PushPreviewOptions {
  issueKey: string;
  newMarkdown: string;
  oldDescription: string; // plain text or markdown-like
  diffText?: string;
  onConfirm: () => Promise<void> | void;
  onCancel: () => Promise<void> | void;
}

// Very lightweight markdown -> HTML (safe subset) to avoid adding dependencies.
function mdToHtml(md: string): string {
  const escape = (s: string) => s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let inCode: { lang?: string; lines: string[] } | null = null;
  let tableBuffer: string[] = [];
  const flushCode = () => {
    if (inCode) {
      html.push(`<pre class="code"><code>${escape(inCode.lines.join('\n'))}</code></pre>`);
      inCode = null;
    }
  };
  const flushTable = () => {
    if (!tableBuffer.length) return;
    const rows = tableBuffer.map(r => r.split('|').map(c => escape(c.trim())));
    const header = rows[0];
    const body = rows.slice(1);
    html.push('<table class="md-table"><thead><tr>' + header.map(h => `<th>${h}</th>`).join('') + '</tr></thead><tbody>' + body.map(r => '<tr>' + r.map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
    tableBuffer = [];
  };
  for (const raw of lines) {
    const line = raw;
    const fence = line.match(/^```(.*)$/);
    if (fence) {
      if (inCode) { flushCode(); continue; }
      flushTable();
      inCode = { lang: fence[1]?.trim() || undefined, lines: [] };
      continue;
    }
    if (inCode) { inCode.lines.push(line); continue; }
    if (/^\s*\|.*\|\s*$/.test(line)) { tableBuffer.push(line.replace(/^\s*\|/, '').replace(/\|\s*$/, '')); continue; }
    if (tableBuffer.length) flushTable();
    if (!line.trim()) { flushCode(); html.push('<p></p>'); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) { const level = heading[1].length; html.push(`<h${level}>${escape(heading[2])}</h${level}>`); continue; }
    const bullet = line.match(/^[-*+]\s+(.*)$/);
    if (bullet) { html.push(`<ul><li>${escape(bullet[1])}</li></ul>`); continue; }
    // inline code
    const processed = escape(line).replace(/`([^`]+)`/g, '<code>$1</code>');
    html.push(`<p>${processed}</p>`);
  }
  flushCode(); flushTable();
  return html.join('\n');
}

export function showPushPreview(context: vscode.ExtensionContext, opts: PushPreviewOptions) {
  const panel = vscode.window.createWebviewPanel(
    'jiraPushPreview',
    `SE JIRA Update Preview – ${opts.issueKey}`,
    vscode.ViewColumn.Active,
    { enableScripts: true, retainContextWhenHidden: false }
  );

  const newHtml = mdToHtml(opts.newMarkdown);
  const oldHtml = mdToHtml(opts.oldDescription || '');
  const diffEscaped = (opts.diffText || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const nonce = Date.now().toString();
  panel.webview.html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
<style>
body { font-family: -apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif; margin:0; padding:0; }
header { padding:8px 12px; background:#222; color:#eee; display:flex; align-items:center; gap:12px; }
button { background:#0d6efd; color:#fff; border:0; padding:6px 12px; border-radius:4px; cursor:pointer; }
button.secondary { background:#555; }
main { display:flex; height:calc(100vh - 46px); }
section { flex:1; overflow:auto; padding:12px; box-sizing:border-box; }
section h2 { margin-top:0; }
pre.code { background:#1e1e1e; color:#dcdcdc; padding:8px; border-radius:4px; overflow:auto; }
table.md-table { border-collapse:collapse; width:100%; margin:8px 0; }
table.md-table th, table.md-table td { border:1px solid #444; padding:4px 6px; }
.diff pre { background:#1e1e1e; padding:8px; white-space:pre; overflow:auto; }
.legend { font-size:12px; opacity:.8; }
code { background:#333; padding:2px 4px; border-radius:3px; }
ul { margin:4px 0 4px 16px; }
/* basic added/removed highlighting */
span.add { background:#133a13; display:inline-block; width:100%; }
span.del { background:#3a1313; display:inline-block; width:100%; }
</style></head>
<body>
 <header>
  <strong>Update Preview:</strong><span>${opts.issueKey}</span>
  <div style="flex:1"></div>
  <button id="confirm">Push</button>
  <button id="cancel" class="secondary">Cancel</button>
 </header>
 <main>
  <section>
  <h2>Current (SE JIRA)</h2>
   ${oldHtml || '<em>No existing description.</em>'}
  </section>
  <section>
   <h2>Local (Markdown)</h2>
   ${newHtml}
  </section>
  <section class="diff">
    <h2>Diff</h2>
    <div class="legend">Unified diff (context trimmed)</div>
    <pre>${diffEscaped}</pre>
  </section>
 </main>
 <script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  document.getElementById('confirm').addEventListener('click', () => { vscode.postMessage({ type:'confirm' }); });
  document.getElementById('cancel').addEventListener('click', () => { vscode.postMessage({ type:'cancel' }); });
 </script>
</body></html>`;

  panel.webview.onDidReceiveMessage(async msg => {
    if (msg.type === 'confirm') {
      try { await opts.onConfirm(); } catch (e) { Logger.error('Push confirm failed', e); }
      panel.dispose();
    } else if (msg.type === 'cancel') {
      try { await opts.onCancel(); } catch { /* ignore */ }
      vscode.window.showInformationMessage('Push cancelled.');
      panel.dispose();
    }
  }, undefined, context.subscriptions);
}
