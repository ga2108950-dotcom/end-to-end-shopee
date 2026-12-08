import { XrayTestStep } from '../interfaces/jira';
import { Logger } from '../config/logger';

/**
 * Xray API data transformation utilities
 * Handles conversion between markdown format and Xray-compatible structures
 */

export interface XrayStepPayload {
    step: string;
    data: string;
    result: string;
}

export interface XrayCloudStepPayload {
    index: number;
    fields: {
        Step: string;
        Data: string;
        'Expected Result': string;
    };
}

export class XrayTransformer {
    /**
     * Transform test steps from markdown table to Xray Server/DC format
     * @param steps - Parsed test steps from markdown
     * @returns Array formatted for Xray Server/DC API
     */
    static toXrayServerFormat(steps: XrayTestStep[]): XrayStepPayload[] {
        Logger.debug(`Transforming ${steps.length} steps to Xray Server/DC format`);
        
        return steps.map(step => ({
            step: this.cleanStepText(step.step || step.action || ''),
            data: this.cleanStepText(step.data || ''),
            result: this.cleanStepText(step.result || step.expectedResult || '')
        }));
    }

    /**
     * Transform test steps to Xray Cloud format
     * @param steps - Parsed test steps from markdown
     * @returns Array formatted for Xray Cloud API
     */
    static toXrayCloudFormat(steps: XrayTestStep[]): XrayCloudStepPayload[] {
        Logger.debug(`Transforming ${steps.length} steps to Xray Cloud format`);
        
        return steps.map((step, index) => ({
            index: index + 1,
            fields: {
                'Step': this.cleanStepText(step.step || step.action || ''),
                'Data': this.cleanStepText(step.data || ''),
                'Expected Result': this.cleanStepText(step.result || step.expectedResult || '')
            }
        }));
    }

    /**
     * Parse test steps from markdown table format
     * Expected format:
     * | # | Action | Data | Expected Result |
     * |---|--------|------|-----------------|
     * | 1 | Step text | Input data | Expected outcome |
     */
    static parseMarkdownTable(markdown: string): XrayTestStep[] {
        const stepsMatch = markdown.match(/##\s+Test Steps[^\n]*\n+\|[^\n]+\|\n\|[-:\s|]+\|\n([\s\S]*?)(?=\n##|$)/i);
        
        if (!stepsMatch) {
            Logger.warn('No test steps table found in markdown');
            return [];
        }

        const tableRows = stepsMatch[1].trim().split('\n').filter(row => row.trim());
        const steps: XrayTestStep[] = [];

        for (const row of tableRows) {
            const cells = row.split('|').map(cell => cell.trim()).filter(Boolean);
            
            if (cells.length >= 4) {
                // cells[0] = step number, cells[1] = action, cells[2] = data, cells[3] = expected
                steps.push({
                    step: this.unescapeMarkdown(cells[1]),
                    data: this.unescapeMarkdown(cells[2]),
                    result: this.unescapeMarkdown(cells[3])
                });
            }
        }

        Logger.info(`Parsed ${steps.length} test steps from markdown table`);
        return steps;
    }

    /**
     * Clean step text by removing markdown formatting and normalizing whitespace
     */
    private static cleanStepText(text: string): string {
        return text
            .replace(/\n/g, ' ')  // Replace newlines with spaces
            .replace(/\s+/g, ' ') // Normalize multiple spaces
            .trim();
    }

    /**
     * Unescape markdown special characters
     */
    private static unescapeMarkdown(text: string): string {
        return text
            .replace(/\\\|/g, '|')    // Unescape pipes
            .replace(/\\`/g, '`')     // Unescape backticks
            .replace(/\\\*/g, '*')    // Unescape asterisks
            .replace(/\\_/g, '_')     // Unescape underscores
            .trim();
    }

    /**
     * Parse CSV file content to test steps
     * Expected format: Action,Data,Expected Result
     * @param csvContent - CSV file content
     * @returns Array of XrayTestStep
     */
    static parseCSV(csvContent: string): XrayTestStep[] {
        Logger.info('Parsing CSV content to test steps');
        
        const lines = csvContent.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
            Logger.warn('CSV has no data rows');
            return [];
        }
        
        // Skip header row (assumed to be first line)
        const dataRows = lines.slice(1);
        const steps: XrayTestStep[] = [];
        
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const cells = this.parseCSVRow(row);
            
            if (cells.length >= 3) {
                steps.push({
                    step: cells[0].trim(),
                    data: cells[1].trim(),
                    result: cells[2].trim()
                });
            } else {
                Logger.warn(`Skipping malformed CSV row ${i + 2}: ${row}`);
            }
        }
        
        Logger.info(`Parsed ${steps.length} test steps from CSV`);
        return steps;
    }
    
    /**
     * Parse a single CSV row handling quoted fields with commas and newlines
     */
    private static parseCSVRow(row: string): string[] {
        const cells: string[] = [];
        let currentCell = '';
        let inQuotes = false;
        
        for (let i = 0; i < row.length; i++) {
            const char = row[i];
            const nextChar = row[i + 1];
            
            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    // Escaped quote
                    currentCell += '"';
                    i++; // Skip next quote
                } else {
                    // Toggle quote mode
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                // End of cell
                cells.push(currentCell);
                currentCell = '';
            } else {
                currentCell += char;
            }
        }
        
        // Add last cell
        cells.push(currentCell);
        
        return cells;
    }

    /**
     * Validate test steps before sending to Xray
     * @returns Array of validation errors (empty if valid)
     */
    static validateSteps(steps: XrayTestStep[]): string[] {
        const errors: string[] = [];

        if (!steps || steps.length === 0) {
            errors.push('No test steps provided');
            return errors;
        }

        steps.forEach((step, index) => {
            const stepNum = index + 1;
            
            if (!step.step && !step.action) {
                errors.push(`Step ${stepNum}: Missing action/step field`);
            }
            
            // Optional: Check for minimum content length
            const action = step.step || step.action || '';
            if (action.length < 3) {
                errors.push(`Step ${stepNum}: Action is too short (minimum 3 characters)`);
            }
        });

        return errors;
    }

    /**
     * Format validation errors for display
     */
    static formatValidationErrors(errors: string[]): string {
        if (errors.length === 0) return '';
        
        return `Test step validation failed:\n${errors.map((e, i) => `  ${i + 1}. ${e}`).join('\n')}`;
    }

    /**
     * Convert test steps to CSV format
     * @param steps - Parsed test steps from Xray
     * @returns CSV string with headers: Action,Data,Expected Result
     */
    static toCSV(steps: XrayTestStep[]): string {
        Logger.debug(`Converting ${steps.length} steps to CSV format`);
        
        // CSV header
        const lines: string[] = ['Action,Data,Expected Result'];
        
        // Convert each step to CSV row
        for (const step of steps) {
            const action = this.escapeCSV(this.extractText(step.step || step.action));
            const data = this.escapeCSV(this.extractText(step.data));
            const expectedResult = this.escapeCSV(this.extractText(step.result || step.expectedResult));
            
            lines.push(`${action},${data},${expectedResult}`);
        }
        
        Logger.info(`Generated CSV with ${lines.length - 1} rows`);
        return lines.join('\n');
    }

    /**
     * Extract text from field value (handles both string and object with raw/rendered)
     */
    private static extractText(field: unknown): string {
        if (!field) return '';
        if (typeof field === 'string') return field;
        if (typeof field === 'object' && field !== null) {
            const obj = field as { plain?: string; raw?: string; rendered?: string; content?: unknown };
            if (obj.plain) return obj.plain;
            if (obj.raw) return obj.raw;
            if (obj.rendered) {
                // Strip HTML tags from rendered content
                return obj.rendered.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');
            }
            if (obj.content) {
                if (typeof obj.content === 'string') return obj.content;
                if (Array.isArray(obj.content)) {
                    return obj.content.map(item => {
                        if (typeof item === 'string') return item;
                        if (item && typeof item === 'object') {
                            const contentItem = item as { text?: string; plain?: string };
                            return contentItem.text || contentItem.plain || '';
                        }
                        return '';
                    }).filter(Boolean).join(' ');
                }
            }
            // Fallback: try to stringify and clean up
            return JSON.stringify(field).replace(/[{}"]/g, '').slice(0, 200);
        }
        return String(field);
    }

    /**
     * Escape CSV special characters (quotes, commas, newlines)
     */
    private static escapeCSV(text: string): string {
        if (!text) return '';
        
        // Clean and normalize text
        let cleaned = text
            .replace(/\r\n/g, '\n')  // Normalize line endings
            .trim();
        
        // If text contains quotes, commas, or newlines, wrap in quotes and escape internal quotes
        if (cleaned.includes(',') || cleaned.includes('"') || cleaned.includes('\n')) {
            cleaned = '"' + cleaned.replace(/"/g, '""') + '"';
        }
        
        return cleaned;
    }
}
