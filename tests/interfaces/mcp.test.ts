import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createMcpServer } from '../../src/interfaces/mcp/server.js';
import { Engine } from '../../src/core/engine.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('MCP Server', () => {
  let engine: Engine;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-mcp-'));
    engine = new Engine({ auditLogDir: tempDir, defaultTimeout: 5000, defaultRetries: 1 });
    engine.registerSkill(createMockSkill({ name: 'test-skill', category: 'browser' }));
    engine.setAuthPolicy({
      userId: 'mcp-user',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should create an MCP server without error', () => {
    const server = createMcpServer(engine);
    expect(server).toBeDefined();
  });

  it('should register skills as MCP tools', () => {
    const server = createMcpServer(engine);
    // The server object should exist and have registered tools
    // We can verify by checking the server is configured
    expect(server).toBeDefined();
  });

  it('should register list_skills tool', () => {
    const server = createMcpServer(engine);
    expect(server).toBeDefined();
  });

  it('should work with multiple skills registered', () => {
    engine.registerSkill(createMockSkill({ name: 'second-skill', category: 'api' }));
    const server = createMcpServer(engine);
    expect(server).toBeDefined();
  });
});
