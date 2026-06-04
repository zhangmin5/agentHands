import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { registerRoutes } from '../../src/interfaces/http/routes.js';
import { Engine } from '../../src/core/engine.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('HTTP API — additional coverage', () => {
  let app: ReturnType<typeof Fastify>;
  let engine: Engine;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-httpcov-'));
    engine = new Engine({ auditLogDir: tempDir, defaultTimeout: 5000, defaultRetries: 1 });
    engine.registerSkill(createMockSkill({ name: 'skill-a', category: 'browser' }));
    engine.setAuthPolicy({
      userId: 'cov-user',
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

  it('GET /api/v1/audit/logs/:id should return 404 for non-existent log', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/audit/logs/nonexistent-id',
    });
    expect(response.statusCode).toBe(404);
  });

  it('GET /api/v1/audit/logs should filter by userId', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/audit/logs?userId=cov-user',
    });
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.json().logs)).toBe(true);
  });

  it('POST /api/v1/execute should return 500 on skill execution error', async () => {
    // Register a skill that always throws
    engine.registerSkill(createMockSkill({
      name: 'error-skill',
      category: 'browser',
      validateFn: () => ({ valid: true }),
      executeFn: async () => { throw new Error('Internal error'); },
    }));

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'error-skill',
        params: {},
        userId: 'cov-user',
        sessionId: 'sess-cov',
      },
    });
    expect(response.statusCode).toBe(500);
  });
});
