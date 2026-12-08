import * as fs from 'fs';
import * as https from 'https';

import * as vscode from 'vscode';

import { JiraConfigResolved } from '../interfaces/jira';
import { ConfluenceConfigResolved } from '../interfaces/confluence';

import { CONFIG_KEYS, ENV_KEYS } from './constants';
import { Logger } from './logger';
import { PRELOADED_CONFIG } from './preloadedConfig';

export class ConfigManager {
	private static resolvedCache: JiraConfigResolved | null = null;
	private static resolvedCacheHash: string | null = null;
	private static confluenceResolvedCache: ConfluenceConfigResolved | null = null;
	private static confluenceResolvedCacheHash: string | null = null;

	/**
	 * Clear the configuration file cache to force reloading from disk
	 */
	static clearCache(): void {
		this.resolvedCache = null;
		this.resolvedCacheHash = null;
		this.confluenceResolvedCache = null;
		this.confluenceResolvedCacheHash = null;
	}

	/**
	 * Resolve the effective Jira configuration, with precedence:
	 *  1. Environment variables
	 *  2. VS Code settings
	 *  3. Preloaded embedded defaults
	 * Result is cached and invalidated when clearCache() is called.
	 * 
	 * Supports both Jira Server/Data Center (PAT) and Jira Cloud (API token) authentication.
	 */
	static resolveJiraConfig(): JiraConfigResolved {
		const vscodeCfg = vscode.workspace.getConfiguration();

		const snapshotHash = JSON.stringify({ env: this.pickEnvSnapshot(), pre: PRELOADED_CONFIG });
		if (this.resolvedCache && this.resolvedCacheHash === snapshotHash) {
			return this.resolvedCache;
		}

		const pick = (envKey: string, settingKey: string): string | undefined => {
			return this.firstNonEmpty([
				process.env[envKey],
				vscodeCfg.get<string>(settingKey)
			]);
		};

		const baseUrlRaw = pick(ENV_KEYS.JIRA_URL, CONFIG_KEYS.JIRA_URL) || PRELOADED_CONFIG.jiraUrl;
		const baseUrl = (baseUrlRaw || '').replace(/\/$/, '');
		if (!baseUrl) {
			throw new Error('JIRA base URL not configured. Provide via settings or env var.');
		}

		// Check if Jira Cloud mode is enabled (disabled by default)
		const isCloudMode = this.parseBoolean(
			process.env[ENV_KEYS.JIRA_CLOUD_ENABLED],
			vscodeCfg.get<boolean>(CONFIG_KEYS.JIRA_CLOUD_ENABLED),
			undefined,
			false // Default: Cloud mode disabled
		);

		// Check if Jira Server/Data Center mode is enabled (enabled by default)
		const isServerMode = this.parseBoolean(
			process.env[ENV_KEYS.JIRA_SERVER_ENABLED],
			vscodeCfg.get<boolean>(CONFIG_KEYS.JIRA_SERVER_ENABLED),
			undefined,
			true // Default: Server/DC mode enabled
		);

		// Validate that both modes are not enabled simultaneously
		if (isCloudMode && isServerMode) {
			throw new Error('Cannot enable both JIRA Cloud and JIRA Server modes simultaneously. Please enable only one mode.');
		}

		// Cloud mode takes priority if explicitly enabled, otherwise use Server mode
		const effectiveIsCloudMode = isCloudMode;

		const username = pick(ENV_KEYS.JIRA_USERNAME, CONFIG_KEYS.JIRA_USERNAME);
		const password = pick(ENV_KEYS.JIRA_PASSWORD, CONFIG_KEYS.JIRA_PASSWORD);
		const apiToken = pick(ENV_KEYS.JIRA_API_TOKEN, CONFIG_KEYS.JIRA_API_TOKEN);
		const pat = pick(ENV_KEYS.JIRA_PAT, CONFIG_KEYS.JIRA_PAT);

		const rejectUnauthorized = this.parseBoolean(
			process.env[ENV_KEYS.REJECT_UNAUTHORIZED],
			vscodeCfg.get<boolean>(CONFIG_KEYS.REJECT_UNAUTHORIZED),
			undefined,
			PRELOADED_CONFIG.rejectUnauthorized !== false
		);

		const caCertPath = pick(ENV_KEYS.CA_CERT_PATH, CONFIG_KEYS.CA_CERT_PATH) || PRELOADED_CONFIG.caCertPath;
		const xrayStepsFieldId = pick(ENV_KEYS.XRAY_STEPS_FIELD, CONFIG_KEYS.XRAY_STEPS_FIELD) || undefined;
		const acceptanceCriteriaFieldId = vscodeCfg.get<string>('jiraTestAutomation.acceptanceCriteriaFieldId') || undefined;

		let authMode: JiraConfigResolved['authMode'];
		let tokenOrPassword: string | undefined;

		// Authentication precedence depends on whether Cloud mode is enabled
		if (effectiveIsCloudMode) {
			// Jira Cloud: API token + username (Basic Auth) is required
			Logger.info('Jira Cloud mode enabled');
			if (apiToken && username) {
				authMode = 'basic';
				tokenOrPassword = apiToken;
				Logger.debug('Using Jira Cloud authentication with API token');
			} else if (password && username) {
				// Fallback to password (not recommended for Cloud)
				authMode = 'basic';
				tokenOrPassword = password;
				Logger.warn('Using password authentication for Jira Cloud (API token recommended)');
			} else {
				throw new Error('Jira Cloud requires username + API token. Generate an API token at: https://id.atlassian.com/manage-profile/security/api-tokens');
			}
		} else {
			// Jira Server/Data Center: PAT (Bearer) is preferred, or Basic Auth with API token/password
			Logger.info('Jira Server/Data Center mode enabled');
			if (pat) {
				authMode = 'bearer';
				tokenOrPassword = pat;
				Logger.debug('Using Bearer token (PAT) authentication for Server/DC');
			} else if (apiToken && username) {
				authMode = 'basic';
				tokenOrPassword = apiToken;
				Logger.debug('Using Basic authentication with API token for Server/DC');
			} else if (password && username) {
				authMode = 'basic';
				tokenOrPassword = password;
				Logger.debug('Using Basic authentication with password for Server/DC');
			} else {
				throw new Error('No authentication credentials provided. For Server/DC: Provide PAT (preferred) or username + api token/password.');
			}
		}

		this.resolvedCache = {
			baseUrl,
			authMode,
			username,
			tokenOrPassword,
			rejectUnauthorized,
			caCertPath,
			isCloudMode: effectiveIsCloudMode,
			xrayStepsFieldId,
			acceptanceCriteriaFieldId
		};
		this.resolvedCacheHash = snapshotHash;
		return this.resolvedCache;
	}

	static buildHttpsAgent(config: JiraConfigResolved): https.Agent | undefined {
		if (config.rejectUnauthorized && !config.caCertPath) {
			return undefined; // default agent fine
		}

		try {
			let ca: Buffer | undefined;
			if (config.caCertPath && fs.existsSync(config.caCertPath)) {
				ca = fs.readFileSync(config.caCertPath);
			}
			
			Logger.debug(`HTTPS Agent created (rejectUnauthorized=${config.rejectUnauthorized}) CA provided=${!!ca}`);
			return new https.Agent({
				rejectUnauthorized: config.rejectUnauthorized,
				ca
			});
		} catch (err) {
			Logger.warn('Failed to build custom HTTPS agent, falling back to default.', err);
			return undefined;
		}
	}

	/**
	 * Parse boolean from environment or config, handling string conversions
	 */
	private static parseBoolean(envValue?: string, settingValue?: boolean, fileValue?: unknown, defaultValue?: boolean): boolean {
		// Environment variable (string) has highest priority
		if (envValue !== undefined) {
			return this.normalizeBoolean(envValue, defaultValue);
		}
		if (settingValue !== undefined) return settingValue;
		if (fileValue !== undefined) {
			if (typeof fileValue === 'boolean') return fileValue;
			if (typeof fileValue === 'string') return this.normalizeBoolean(fileValue, defaultValue);
			if (typeof fileValue === 'number') return fileValue !== 0;
		}
		return defaultValue ?? true;
	}

	private static normalizeBoolean(value: string, fallback?: boolean): boolean {
		const v = value.trim().toLowerCase();
		if (['true', '1', 'yes', 'y', 'on'].includes(v)) return true;
		if (['false', '0', 'no', 'n', 'off'].includes(v)) return false;
		return fallback ?? false;
	}

	private static firstNonEmpty(values: (string | undefined)[]): string | undefined {
		for (const v of values) {
			if (v !== undefined && v !== null && typeof v === 'string' && v.trim() !== '') {
				return v.trim();
			}
		}
		return undefined;
	}

	/**
	 * Resolve Confluence configuration with precedence:
	 *  1. Environment variables
	 *  2. VS Code settings
	 */
	static resolveConfluenceConfig(): ConfluenceConfigResolved {
		const vscodeCfg = vscode.workspace.getConfiguration();

		const snapshotHash = JSON.stringify({ env: this.pickConfluenceEnvSnapshot() });
		if (this.confluenceResolvedCache && this.confluenceResolvedCacheHash === snapshotHash) {
			return this.confluenceResolvedCache;
		}

		const pick = (envKey: string, settingKey: string): string | undefined => {
			return this.firstNonEmpty([
				process.env[envKey],
				vscodeCfg.get<string>(settingKey)
			]);
		};

		const baseUrlRaw = pick(ENV_KEYS.CONFLUENCE_URL, CONFIG_KEYS.CONFLUENCE_URL);
		const baseUrl = (baseUrlRaw || '').replace(/\/$/, '');
		if (!baseUrl) {
			throw new Error('Confluence base URL not configured. Provide via settings or CONFLUENCE_URL env var.');
		}

		const username = pick(ENV_KEYS.CONFLUENCE_USERNAME, CONFIG_KEYS.CONFLUENCE_USERNAME);
		const pat = pick(ENV_KEYS.CONFLUENCE_PAT, CONFIG_KEYS.CONFLUENCE_PAT);

		const rejectUnauthorized = this.parseBoolean(
			process.env[ENV_KEYS.REJECT_UNAUTHORIZED],
			vscodeCfg.get<boolean>(CONFIG_KEYS.REJECT_UNAUTHORIZED),
			undefined,
			true
		);

		const caCertPath = pick(ENV_KEYS.CA_CERT_PATH, CONFIG_KEYS.CA_CERT_PATH);
		const spaceKey = pick(ENV_KEYS.CONFLUENCE_SPACE_KEY, CONFIG_KEYS.CONFLUENCE_SPACE_KEY);

		let authMode: ConfluenceConfigResolved['authMode'];
		let tokenOrPassword: string | undefined;

		// PAT is preferred for Confluence
		if (pat) {
			authMode = 'bearer';
			tokenOrPassword = pat;
		} else if (username) {
			// Basic auth fallback (username would need password/token)
			authMode = 'basic';
			tokenOrPassword = pat; // Could be empty, will fail if not provided
		} else {
			throw new Error('No Confluence authentication credentials provided. Provide CONFLUENCE_PAT_TOKEN (preferred).');
		}

		this.confluenceResolvedCache = {
			baseUrl,
			authMode,
			username,
			tokenOrPassword,
			rejectUnauthorized,
			caCertPath,
			spaceKey,
			isCloudMode: false // Confluence doesn't need Cloud mode flag currently
		};
		this.confluenceResolvedCacheHash = snapshotHash;
		return this.confluenceResolvedCache;
	}

	/**
	 * Check if Confluence integration is enabled
	 */
	static isConfluenceEnabled(): boolean {
		const vscodeCfg = vscode.workspace.getConfiguration();
		const envEnabled = process.env[ENV_KEYS.CONFLUENCE_ENABLED];
		const settingEnabled = vscodeCfg.get<boolean>(CONFIG_KEYS.CONFLUENCE_ENABLED);
		
		if (envEnabled !== undefined) {
			return this.normalizeBoolean(envEnabled, false);
		}
		
		return settingEnabled ?? false;
	}

	private static pickEnvSnapshot(): Record<string, string | undefined> {
		return {
			JIRA_URL: process.env[ENV_KEYS.JIRA_URL],
			JIRA_USERNAME: process.env[ENV_KEYS.JIRA_USERNAME],
			JIRA_PASSWORD: process.env[ENV_KEYS.JIRA_PASSWORD],
			JIRA_API_TOKEN: process.env[ENV_KEYS.JIRA_API_TOKEN],
			JIRA_PAT: process.env[ENV_KEYS.JIRA_PAT],
			JIRA_REJECT_UNAUTHORIZED: process.env[ENV_KEYS.REJECT_UNAUTHORIZED],
			JIRA_CA_CERT_PATH: process.env[ENV_KEYS.CA_CERT_PATH]
		};
	}

	private static pickConfluenceEnvSnapshot(): Record<string, string | undefined> {
		return {
			CONFLUENCE_URL: process.env[ENV_KEYS.CONFLUENCE_URL],
			CONFLUENCE_USERNAME: process.env[ENV_KEYS.CONFLUENCE_USERNAME],
			CONFLUENCE_PAT: process.env[ENV_KEYS.CONFLUENCE_PAT],
			CONFLUENCE_ENABLED: process.env[ENV_KEYS.CONFLUENCE_ENABLED],
			CONFLUENCE_REJECT_UNAUTHORIZED: process.env[ENV_KEYS.REJECT_UNAUTHORIZED],
			CONFLUENCE_PASSWORD: process.env[ENV_KEYS.JIRA_PASSWORD],
			JIRA_API_TOKEN: process.env[ENV_KEYS.JIRA_API_TOKEN],
			JIRA_PAT: process.env[ENV_KEYS.JIRA_PAT],
			JIRA_REJECT_UNAUTHORIZED: process.env[ENV_KEYS.REJECT_UNAUTHORIZED],
			JIRA_CA_CERT_PATH: process.env[ENV_KEYS.CA_CERT_PATH]
		};
	}
}
