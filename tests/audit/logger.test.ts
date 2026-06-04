import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { AuditLogger } from '../../src/audit/logger.js';
import { AuditLogStore } from '../../src/audit/store.js';
import { createMockContext } from '../fixtures/mock-skill.js';

describe('AuditLogger', () => {
  let logger: AuditLogger;
  let store: AuditLogStore;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-audit-'));
    store = new AuditLogStore(tempDir);
    logger = new AuditLogger(store);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should log a successful skill execution', async () => {
    const context = createMockContext({ userId: 'audit-user' });
    const logId = await logger.logExecution({
      context,
      skillName: 'browser',
      category: 'browser',
      action: 'navigate',
      target: 'https://example.com',
      input: { url: 'https://example.com' },
      output: { title: 'Example Domain' },
      result: 'success',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 150,
    });

    expect(logId).toBeDefined();

    const entry = await store.getById(logId);
    expect(entry).toBeDefined();
    expect(entry!.userId).toBe('audit-user');
    expect(entry!.skillName).toBe('browser');
    expect(entry!.result).toBe('success');
  });

  it('should redact sensitive input fields', async () => {
    const context = createMockContext();
    const logId = await logger.logExecution({
      context,
      skillName: 'rest-api',
      category: 'api',
      action: 'api-call',
      target: 'https://api.example.com/login',
      input: { username: 'admin', password: 'secret123' },
      output: { token: 'abc-xyz' },
      result: 'success',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 200,
    });

    const entry = await store.getById(logId);
    expect((entry!.input as Record<string, unknown>).password).toBe('[REDACTED]');
    expect((entry!.output as Record<string, unknown>).token).toBe('[REDACTED]');
  });

  it('should log an unauthorized attempt', async () => {
    const context = createMockContext({ userId: 'blocked-user' });
    const logId = await logger.logExecution({
      context,
      skillName: 'email',
      category: 'notification',
      action: 'send',
      target: 'user@example.com',
      input: {},
      output: null,
      result: 'unauthorized',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 0,
    });

    const entry = await store.getById(logId);
    expect(entry!.result).toBe('unauthorized');
  });

  it('should log a failed execution with error', async () => {
    const context = createMockContext();
    const logId = await logger.logExecution({
      context,
      skillName: 'browser',
      category: 'browser',
      action: 'click',
      target: '#submit-btn',
      input: {},
      output: null,
      result: 'failure',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 5000,
      error: 'Element not found: #submit-btn',
    });

    const entry = await store.getById(logId);
    expect(entry!.result).toBe('failure');
    expect(entry!.error).toBe('Element not found: #submit-btn');
  });
});
