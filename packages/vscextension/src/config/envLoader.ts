import * as fs from 'fs';
import * as path from 'path';

import * as vscode from 'vscode';

import { Logger } from './logger';

/**
 * Lightweight .env loader (no external dependency) so users can define
 * JIRA_URL, JIRA_USERNAME, JIRA_PASSWORD, JIRA_API_TOKEN, JIRA_PAT, JIRA_PROJECT
 * in a workspace .env file. Precedence: process.env already set > parsed file.
 */
export class EnvLoader {
    /**
     * Load environment variables from one or more .env files.
     * Search order / precedence (first found variable wins):
     *  1. Existing process.env (never overwritten)
     *  2. Root workspace .env files (each workspace folder)
     *  3. Known subfolder .env locations (e.g. package-vsextension/.env for local dev)
     *  4. Extension installation folder .env (when running unpackaged)
     *  5. Current working directory .env (fallback)
     */
    static load(extensionContext?: vscode.ExtensionContext): void {
        try {
            const loadedFiles: string[] = [];
            const candidatePaths: string[] = [];

            const folders = vscode.workspace.workspaceFolders;
            if (folders && folders.length > 0) {
                for (const folder of folders) {
                    // Root .env
                    candidatePaths.push(path.join(folder.uri.fsPath, '.env'));
                    // Common local-dev nested location for this extension
                    candidatePaths.push(path.join(folder.uri.fsPath, 'package-vsextension', '.env'));
                    candidatePaths.push(path.join(folder.uri.fsPath, 'packages', 'vscextension', '.env'));
                }
            } else {
                Logger.debug('EnvLoader: No workspace folders detected via VS Code API.');
            }

            // Extension installation path (when developing with F5 this is the compiled out dir)
            if (extensionContext) {
                candidatePaths.push(path.join(extensionContext.extensionPath, '.env'));
            }

            // Fallback to CWD (useful for tests / scripts)
            candidatePaths.push(path.join(process.cwd(), '.env'));

            // De-duplicate while preserving order
            const seen = new Set<string>();
            const uniqueCandidates = candidatePaths.filter(p => {
                if (seen.has(p)) return false; seen.add(p); return true;
            });

            for (const envPath of uniqueCandidates) {
                Logger.debug(`EnvLoader: Checking for .env file at: ${envPath}`);
                if (fs.existsSync(envPath) && fs.statSync(envPath).isFile()) {
                    this.parseFile(envPath);
                    loadedFiles.push(envPath);
                    Logger.debug(`EnvLoader: Successfully loaded .env file: ${envPath}`);
                } else {
                    Logger.debug(`EnvLoader: .env file not found at: ${envPath}`);
                }
            }

            if (loadedFiles.length === 0) {
                Logger.info('EnvLoader: No .env files found. Using VS Code settings or existing environment variables.');
            } else {
                Logger.info(`EnvLoader: Loaded .env files (order matters, earlier has higher precedence for existing vars NOT overwritten):`);
                loadedFiles.forEach(f => Logger.info(`  - ${f}`));
            }
        } catch (e) {
            Logger.warn('EnvLoader: Failed loading .env files', e);
        }
    }

    private static parseFile(filePath: string) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            Logger.info(`EnvLoader: Loading variables from ${filePath}`);
            const lines = content.split(/\r?\n/);
            let loadedCount = 0;
            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line || line.startsWith('#')) continue;
                const eqIdx = line.indexOf('=');
                if (eqIdx === -1) continue;
                const key = line.slice(0, eqIdx).trim();
                let value = line.slice(eqIdx + 1).trim();
                // Strip surrounding quotes
                if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith('\'') && value.endsWith('\''))) {
                    value = value.slice(1, -1);
                }
                if (!(key in process.env) && value !== '') {
                    process.env[key] = value;
                    loadedCount++;
                    // Redact sensitive values in logs
                    const sensitivePatterns = ['TOKEN', 'PASSWORD', 'SECRET', 'KEY', 'PAT', 'CREDENTIAL', 'AUTH'];
                    const isSensitive = sensitivePatterns.some(pattern => key.toUpperCase().includes(pattern));
                    Logger.debug(`EnvLoader: Set ${key}=${isSensitive ? '***REDACTED***' : value}`);
                } else if (key in process.env) {
                    Logger.debug(`EnvLoader: Skipped ${key} (already exists in process.env)`);
                } else {
                    Logger.debug(`EnvLoader: Skipped ${key} (empty value)`);
                }
            }
            Logger.info(`EnvLoader: Loaded ${loadedCount} variables from ${filePath}`);
        } catch (e) {
            Logger.warn(`EnvLoader: Error parsing ${filePath}`, e);
        }
    }
}
