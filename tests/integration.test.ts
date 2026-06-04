import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Engine } from '../src/core/engine.js';
import { BrowserSkill } from '../src/skills/browser/index.js';
import { RestApiSkill } from '../src/skills/rest-api/index.js';
import { EmailSkill } from '../src/skills/email/index.js';
import { registerRoutes } from '../src/interfaces/http/routes.js';

/**
 * End-to-end integration tests:
 * - Full lifecycle: register skills → authorize → execute → audit
 * - Multiple skill types registered simultaneously
 * - HTTP API works with real skill instances
 */
describe('Integration: full lifecycle', () => {
  let app: ReturnType<typeof Fastify>;
  let engine: Engine;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-integ-'));
    engine = new Engine({ auditLogDir: tempDir, defaultTimeout: 10000, defaultRetries: 1 });

    // Register all skill types
    engine.registerSkill(new BrowserSkill({ headless: true, defaultTimeout: 5000 }));
    engine.registerSkill(new RestApiSkill());
    engine.registerSkill(new EmailSkill());

    // Set comprehensive auth policy
    engine.setAuthPolicy({
      userId: 'integ-user',
      grants: [
        { category: 'browser', allowed: true },
        { category: 'api', allowed: true },
        { category: 'notification', allowed: true },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    engine.setAuthPolicy({
      userId: 'limited-user',
      grants: [
        { category: 'api', allowed: true },
        { category: 'browser', allowed: false },
        { category: 'notification', allowed: false },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    app = Fastify();
    registerRoutes(app, engine);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should list all registered skills', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/skills' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    const names = body.skills.map((s: { name: string }) => s.name);
    expect(names).toContain('browser');
    expect(names).toContain('rest-api');
    expect(names).toContain('email');
  });

  it('should get schema for each skill', async () => {
    for (const name of ['browser', 'rest-api', 'email']) {
      const response = await app.inject({ method: 'GET', url: `/api/v1/skills/${name}/schema` });
      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body.paramSchema).toBeDefined();
      expect(body.paramSchema.type).toBe('object');
    }
  });

  it('should execute browser skill through full lifecycle', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'browser',
        params: { actions: [{ type: 'navigate', target: 'https://example.com' }] },
        userId: 'integ-user',
        sessionId: 'integ-sess-001',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.requestId).toBeDefined();
    expect(body.auditLogId).toBeDefined();
  });

  it('should block unauthorized user from browser skill', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'browser',
        params: { actions: [{ type: 'navigate', target: 'https://example.com' }] },
        userId: 'limited-user',
        sessionId: 'integ-sess-002',
      },
    });
    expect(response.statusCode).toBe(403);
  });

  it('should allow limited user to access api skill', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'rest-api',
        params: { requests: [{ method: 'GET', url: 'https://httpbin.org/get' }] },
        userId: 'limited-user',
        sessionId: 'integ-sess-003',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.data.results[0].status).toBe(200);
  });

  it('should record audit logs for all operations', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/audit/logs' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.logs.length).toBeGreaterThanOrEqual(2);
  });

  it('should query audit logs by userId', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/audit/logs?userId=integ-user',
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    for (const log of body.logs) {
      expect(log.userId).toBe('integ-user');
    }
  });

  it('should query audit logs by result', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/audit/logs?result=success',
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    for (const log of body.logs) {
      expect(log.result).toBe('success');
    }
  });

  it('should get a specific audit log by id', async () => {
    // First get all logs
    const allResponse = await app.inject({ method: 'GET', url: '/api/v1/audit/logs' });
    const logs = allResponse.json().logs;
    expect(logs.length).toBeGreaterThan(0);

    // Then get one by id
    const logId = logs[0].id;
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/audit/logs/${logId}`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().id).toBe(logId);
  });

  it('should execute rest-api skill with real HTTP request', { timeout: 15000 }, async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'rest-api',
        params: {
          requests: [
            { method: 'GET', url: 'https://httpbin.org/uuid' },
            { method: 'GET', url: 'https://httpbin.org/status/200' },
          ],
        },
        userId: 'integ-user',
        sessionId: 'integ-sess-004',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.data.results).toHaveLength(2);
  });

  it('should fail when rest-api gets unexpected status', { timeout: 15000 }, async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'rest-api',
        params: {
          requests: [{
            method: 'GET',
            url: 'https://httpbin.org/status/404',
            expectedStatus: [200],
          }],
        },
        userId: 'integ-user',
        sessionId: 'integ-sess-005',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('UNEXPECTED_STATUS');
  });

  it('should handle health check', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().status).toBe('ok');
  });
});
