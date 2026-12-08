import { test, expect, request } from '@playwright/test';

// Basic integration health test for MCP server HTTP layer
// Assumes server is already running (e.g., via npm script) on default port 3000.
// Optionally allow overriding via MCP_PORT env.

const MCP_HOST = process.env.MCP_HOST || 'localhost';
const MCP_PORT = process.env.MCP_PORT || '3000';
const BASE_URL = `http://${MCP_HOST}:${MCP_PORT}`;

test.describe('MCP Server Health', () => {
  test('GET /health returns healthy status and expected structure', async ({ playwright: _playwright }) => {
    const contextRequest = await request.newContext();
    const response = await contextRequest.get(`${BASE_URL}/health`);
    expect(response.status(), 'status code').toBe(200);

    const json = await response.json();
    expect(json.status).toBe('healthy');
    expect(json.service).toContain('MCP Server');
    expect(json.version).toBeDefined();
    expect(typeof json.timestamp).toBe('string');
    // Basic ISO timestamp format check
    expect(() => new Date(json.timestamp).toISOString()).not.toThrow();
  });

  test('GET / root info returns endpoints metadata', async () => {
    const contextRequest = await request.newContext();
    const response = await contextRequest.get(`${BASE_URL}/`);
    expect(response.status(), 'status code').toBe(200);
    const json = await response.json();
    expect(json.service).toContain('MCP Server');
    expect(json.endpoints).toMatchObject({ health: '/health', mcp: expect.stringContaining('/mcp') });
  });
});
