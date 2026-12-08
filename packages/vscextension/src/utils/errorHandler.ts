import axios from 'axios';

export interface ErrorDiagnostics {
    message?: string;
    code?: string;
    status?: number;
    statusText?: string;
    data?: unknown;
    config?: { 
        url?: string; 
        method?: string; 
        headersKeys?: string[] 
    };
}

/**
 * Centralized error handling utility for JIRA API interactions
 */
export class JiraErrorHandler {
    /**
     * Extract a human-readable error message from various error types
     */
    static extractMessage(err: unknown): string {
        if (!err) return 'Unknown error';
        
        if (axios.isAxiosError(err)) {
            const status = err.response?.status;
            const data: unknown = err.response?.data;
            let msg: string | undefined;
            
            // Attempt to extract common error message shapes from JIRA responses
            if (data && typeof data === 'object') {
                const maybeErrObj = data as { errorMessages?: string[]; message?: string };
                msg = maybeErrObj.errorMessages?.join('; ') || maybeErrObj.message;
            }
            msg = msg || err.message;

            // Handle specific SSL/TLS certificate / network errors
            switch (err.code) {
                case 'CERT_HAS_EXPIRED':
                    return 'SSL certificate has expired. Please update the certificate or set rejectUnauthorized to false for development.';
                case 'SELF_SIGNED_CERT_IN_CHAIN':
                    return 'Self-signed certificate detected. Set rejectUnauthorized to false in your configuration to bypass SSL validation.';
                case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
                    return 'Unable to verify SSL certificate. Set rejectUnauthorized to false or add the certificate to your trust store.';
                case 'CERT_UNTRUSTED':
                    return 'SSL certificate is not trusted. Set rejectUnauthorized to false or add the CA certificate to your trust store.';
                case 'ECONNRESET':
                case 'ENOTFOUND':
                    return `Network connection error (${err.code}): ${err.message}. Check your network connection and JIRA URL.`;
                default:
                    break;
            }

            return status ? `${status}: ${msg}` : msg;
        }
        
        if (err instanceof Error) return err.message;
        return String(err);
    }

    /**
     * Get detailed diagnostics for debugging purposes
     */
    static getDiagnostics(err: unknown): ErrorDiagnostics {
        if (axios.isAxiosError(err)) {
            const headersKeys = err.config?.headers && typeof err.config.headers === 'object'
                ? Object.keys(err.config.headers as Record<string, unknown>)
                : undefined;
            
            return {
                message: err.message,
                code: err.code,
                status: err.response?.status,
                statusText: err.response?.statusText,
                data: err.response?.data,
                config: {
                    url: err.config?.url,
                    method: err.config?.method,
                    headersKeys
                }
            };
        }
        
        if (err && typeof err === 'object') {
            const generic = err as { message?: string; code?: string };
            return { message: generic.message, code: generic.code };
        }
        
        return {};
    }

    /**
     * Check if error is an SSL/TLS certificate error
     */
    static isSSLError(err: unknown): boolean {
        if (!err) return false;
        
        const e = err as { code?: string };
        return ['SELF_SIGNED_CERT_IN_CHAIN', 'CERT_HAS_EXPIRED', 
                'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'CERT_UNTRUSTED'].includes(e.code || '');
    }
}
