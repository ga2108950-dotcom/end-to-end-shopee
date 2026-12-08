import * as vscode from 'vscode';

// Narrowing for log argument types – restrict to JSON-serialisable or safe fallbacks
type JSONPrimitive = string | number | boolean | null;
type JSONLike = JSONPrimitive | JSONLike[] | { [k: string]: JSONLike };
export type LogPayload = unknown; // External surface kept loose; internally we validate

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

export class Logger {
    private static outputChannel: vscode.OutputChannel;
    private static logLevel: LogLevel = 'info';

    public static initialize(context: vscode.ExtensionContext) {
        this.outputChannel = vscode.window.createOutputChannel('JIRA Test Automation');
        context.subscriptions.push(this.outputChannel);
        this.updateLogLevel();

        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('jiraTestAutomation.logLevel')) {
                this.updateLogLevel();
            }
        });
    }

    private static updateLogLevel() {
        const config = vscode.workspace.getConfiguration('jiraTestAutomation');
        this.logLevel = config.get<LogLevel>('logLevel') || 'info';
        this.info(`Log level set to: ${this.logLevel}`);
    }

    private static log(level: LogLevel, message: string, ...args: LogPayload[]) {
        if (this.logLevel === 'none' || this.getLogLevelOrder(level) < this.getLogLevelOrder(this.logLevel)) {
            return;
        }

        const timestamp = new Date().toISOString();
        const formattedMessage = `[${level.toUpperCase()}] [${timestamp}] ${message}`;
        
        this.outputChannel.appendLine(formattedMessage);
        if (args.length > 0) {
            args.forEach(arg => {
                try {
                    if (isJSONLike(arg)) {
                        this.outputChannel.appendLine(JSON.stringify(arg, null, 2));
                    } else if (arg instanceof Error) {
                        this.outputChannel.appendLine(`Error: ${arg.message}`);
                        if (arg.stack) this.outputChannel.appendLine(arg.stack);
                    } else {
                        this.outputChannel.appendLine(String(arg));
                    }
                } catch (err) {
                    this.outputChannel.appendLine(`(log serialization failed: ${String(err)})`);
                }
            });
        }
    }

    private static getLogLevelOrder(level: LogLevel): number {
        switch (level) {
            case 'debug': return 1;
            case 'info': return 2;
            case 'warn': return 3;
            case 'error': return 4;
            case 'none': return 5;
            default: return 0;
        }
    }

    public static debug(message: string, ...args: LogPayload[]) {
        this.log('debug', message, ...args);
    }

    public static info(message: string, ...args: LogPayload[]) {
        this.log('info', message, ...args);
    }

    public static warn(message: string, ...args: LogPayload[]) {
        this.log('warn', message, ...args);
    }

    public static error(message: string, error?: unknown, ...args: LogPayload[]) {
        this.log('error', message, ...args);
        if (!error) return;
        if (error instanceof Error) {
            this.outputChannel.appendLine(`Error: ${error.message}`);
            if (error.stack) this.outputChannel.appendLine(`Stack: ${error.stack}`);
            return;
        }
        try {
            if (isJSONLike(error)) {
                this.outputChannel.appendLine(`Error details: ${JSON.stringify(error, null, 2)}`);
            } else {
                this.outputChannel.appendLine(`Error details: ${String(error)}`);
            }
        } catch (err) {
            this.outputChannel.appendLine(`(error serialization failed: ${String(err)})`);
        }
    }
}

function isJSONLike(value: unknown): value is JSONLike {
    if (value === null) return true;
    const t = typeof value;
    if (t === 'string' || t === 'number' || t === 'boolean') return true;
    if (Array.isArray(value)) return value.every(isJSONLike);
    if (t === 'object') {
        return Object.values(value as Record<string, unknown>).every(isJSONLike);
    }
    return false;
}
