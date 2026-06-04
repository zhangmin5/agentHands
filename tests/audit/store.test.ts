import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { AuditLogStore } from '../../src/audit/store.js';
import type { AuditLogEntry } from '../../src/audit/store.js';

describe('AuditLogStore', () => {
  let store: AuditLogStore;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-test-'));
    store = new AuditLogStore(tempDir);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  function makeEntry(overrides?: Partial<AuditLogEntry>): AuditLogEntry {
    return {
      id: crypto.randomUUID(),
      requestId: 'req-001',
      sessionId: 'sess-001',
      userId: 'user-001',
      skillName: 'browser',
      category: 'browser',
      action: 'navigate',
      target: 'https://example.com',
      input: {},
      output: {},
      result: 'success',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 100,
      metadata: {},
      ...overrides,
    };
  }

  it('should append an entry to the JSONL file', async () => {
    const entry = makeEntry();
    await store.append(entry);

    const files = await store.listFiles();
    expect(files.length).toBeGreaterThanOrEqual(1);

    const content = readFileSync(files[0], 'utf-8');
    const lines = content.trim().split('\n');
    expect(lines).toHaveLength(1);

    const parsed = JSON.parse(lines[0]);
    expect(parsed.id).toBe(entry.id);
    expect(parsed.skillName).toBe('browser');
  });

  it('should append multiple entries', async () => {
    await store.append(makeEntry({ id: '1' }));
    await store.append(makeEntry({ id: '2' }));
    await store.append(makeEntry({ id: '3' }));

    const files = await store.listFiles();
    const content = readFileSync(files[0], 'utf-8');
    const lines = content.trim().split('\n');
    expect(lines).toHaveLength(3);
  });

  it('should query entries by filters', async () => {
    await store.append(makeEntry({ userId: 'alice', skillName: 'browser' }));
    await store.append(makeEntry({ userId: 'bob', skillName: 'email' }));
    await store.append(makeEntry({ userId: 'alice', skillName: 'browser' }));

    const aliceLogs = await store.query({ userId: 'alice' });
    expect(aliceLogs).toHaveLength(2);

    const emailLogs = await store.query({ skillName: 'email' });
    expect(emailLogs).toHaveLength(1);

    const all = await store.query({});
    expect(all).toHaveLength(3);
  });

  it('should get entry by id', async () => {
    const entry = makeEntry({ id: 'find-me-123' });
    await store.append(entry);

    const found = await store.getById('find-me-123');
    expect(found).toBeDefined();
    expect(found!.id).toBe('find-me-123');
  });

  it('should return undefined for non-existent id', async () => {
    const found = await store.getById('ghost');
    expect(found).toBeUndefined();
  });
});
