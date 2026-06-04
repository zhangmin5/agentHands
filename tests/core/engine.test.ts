import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Engine } from '../../src/core/engine.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('Engine', () => {
  let engine: Engine;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-engine-'));
    engine = new Engine({
      auditLogDir: tempDir,
      defaultTimeout: 5000,
      defaultRetries: 1,
    });
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should register and execute a skill end-to-end', async () => {
    const skill = createMockSkill({ name: 'test-skill', category: 'browser' });
    engine.registerSkill(skill);

    engine.setAuthPolicy({
      userId: 'test-user',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const result = await engine.execute('test-skill', { action: 'navigate' }, {
      userId: 'test-user',
      sessionId: 'sess-001',
    });

    expect(result.success).toBe(true);
    expect(result.requestId).toBeDefined();
    expect(result.auditLogId).toBeDefined();
  });

  it('should reject unauthorized skill execution', async () => {
    const skill = createMockSkill({ name: 'email', category: 'notification' });
    engine.registerSkill(skill);

    engine.setAuthPolicy({
      userId: 'test-user',
      grants: [{ category: 'notification', allowed: false }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await expect(
      engine.execute('email', { action: 'send' }, { userId: 'test-user', sessionId: 'sess-001' }),
    ).rejects.toThrow(/unauthorized/i);
  });

  it('should reject unknown skill', async () => {
    await expect(
      engine.execute('ghost', {}, { userId: 'test-user', sessionId: 'sess-001' }),
    ).rejects.toThrow(/unknown skill/i);
  });

  it('should list available skills', () => {
    engine.registerSkill(createMockSkill({ name: 'a' }));
    engine.registerSkill(createMockSkill({ name: 'b' }));
    const skills = engine.listSkills();
    expect(skills).toHaveLength(2);
    expect(skills.map(s => s.name)).toContain('a');
  });

  it('should record audit logs for all operations', async () => {
    const skill = createMockSkill({ name: 'audited', category: 'browser' });
    engine.registerSkill(skill);

    engine.setAuthPolicy({
      userId: 'test-user',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await engine.execute('audited', { action: 'test' }, {
      userId: 'test-user',
      sessionId: 'sess-001',
    });

    const logs = await engine.queryAuditLogs({ userId: 'test-user' });
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].skillName).toBe('audited');
  });

  it('should record audit log for unauthorized attempts', async () => {
    const skill = createMockSkill({ name: 'blocked', category: 'notification' });
    engine.registerSkill(skill);

    engine.setAuthPolicy({
      userId: 'test-user',
      grants: [{ category: 'notification', allowed: false }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await expect(
      engine.execute('blocked', { action: 'send' }, { userId: 'test-user', sessionId: 'sess-001' }),
    ).rejects.toThrow();

    const logs = await engine.queryAuditLogs({ result: 'unauthorized' });
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].result).toBe('unauthorized');
  });
});
