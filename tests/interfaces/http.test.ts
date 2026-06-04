import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { registerRoutes } from '../../src/interfaces/http/routes.js';
import { Engine } from '../../src/core/engine.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('HTTP API', () => {
  let app: ReturnType<typeof Fastify>;
  let engine: Engine;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-http-'));
    engine = new Engine({ auditLogDir: tempDir, defaultTimeout: 5000, defaultRetries: 1 });

    // Register a mock skill and auth policy
    engine.registerSkill(createMockSkill({ name: 'test-skill', category: 'browser' }));
    engine.setAuthPolicy({
      userId: 'http-user',
      grants: [{ category: 'browser', allowed: true }],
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

  it('GET /api/v1/health should return ok', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.status).toBe('ok');
  });

  it('GET /api/v1/skills should list registered skills', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/skills' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.skills).toHaveLength(1);
    expect(body.skills[0].name).toBe('test-skill');
  });

  it('POST /api/v1/execute should execute a skill', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'test-skill',
        params: { action: 'test' },
        userId: 'http-user',
        sessionId: 'http-sess-001',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.requestId).toBeDefined();
  });

  it('POST /api/v1/execute should return 404 for unknown skill', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'nonexistent',
        params: {},
        userId: 'http-user',
        sessionId: 'http-sess-001',
      },
    });
    expect(response.statusCode).toBe(404);
  });

  it('POST /api/v1/execute should return 403 for unauthorized', async () => {
    engine.registerSkill(createMockSkill({ name: 'blocked-skill', category: 'notification' }));
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'blocked-skill',
        params: { action: 'send' },
        userId: 'http-user',
        sessionId: 'http-sess-001',
      },
    });
    expect(response.statusCode).toBe(403);
  });

  it('POST /api/v1/execute should return 400 for missing fields', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: { skill: 'test-skill' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('GET /api/v1/audit/logs should return logs', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/audit/logs' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(Array.isArray(body.logs)).toBe(true);
  });

  it('GET /api/v1/skills/:name/schema should return param schema', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/skills/test-skill/schema' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.paramSchema).toBeDefined();
    expect(body.resultSchema).toBeDefined();
  });

  it('GET /api/v1/skills/:name/schema should return 404 for unknown skill', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/skills/ghost/schema' });
    expect(response.statusCode).toBe(404);
  });
});
