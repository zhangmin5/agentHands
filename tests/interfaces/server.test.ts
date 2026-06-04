import { describe, it, expect, afterAll } from 'vitest';
import { createServer } from '../../src/interfaces/http/server.js';
import { Engine } from '../../src/core/engine.js';
import { createMockSkill } from '../fixtures/mock-skill.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig } from '../../src/config/loader.js';

describe('createServer', () => {
  let tempDir: string;

  afterAll(() => {
    // cleanup any temp dirs
  });

  it('should create a Fastify app with routes registered', async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-srv-'));
    const engine = new Engine({ auditLogDir: tempDir, defaultTimeout: 5000, defaultRetries: 1 });
    engine.registerSkill(createMockSkill({ name: 'test' }));

    const config = loadConfig();
    const app = await createServer(engine, config);

    // Verify routes exist by injecting a request
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json().status).toBe('ok');

    const skillsResponse = await app.inject({ method: 'GET', url: '/api/v1/skills' });
    expect(skillsResponse.statusCode).toBe(200);
    expect(skillsResponse.json().skills).toHaveLength(1);

    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });
});
