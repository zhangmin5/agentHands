import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { loadConfig } from '../../src/config/loader.js';
import { resolveConfig, AppConfigSchema } from '../../src/config/schema.js';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

describe('Config Schema', () => {
  it('should parse an empty object and return optional fields', () => {
    const result = AppConfigSchema.parse({});
    expect(result.server).toBeUndefined();
    expect(result.auth).toBeUndefined();
    expect(result.audit).toBeUndefined();
  });

  it('should parse a full config', () => {
    const result = AppConfigSchema.parse({
      server: { port: 4200, host: '0.0.0.0' },
      auth: { policyFile: './policy.json' },
      audit: { logDir: './logs', maxFileSize: 999 },
      engine: { defaultTimeout: 10000, defaultRetries: 5, maxConcurrent: 20 },
      skills: { browser: { headless: false, defaultTimeout: 60000 } },
    });
    expect(result.server?.port).toBe(4200);
    expect(result.auth?.policyFile).toBe('./policy.json');
    expect(result.engine?.defaultRetries).toBe(5);
  });

  it('should apply defaults for partial server config', () => {
    const result = AppConfigSchema.parse({
      server: { port: 4200, host: '0.0.0.0' },
    });
    expect(result.server?.port).toBe(4200);
    expect(result.server?.host).toBe('0.0.0.0');
  });
});

describe('resolveConfig', () => {
  it('should return full defaults for empty input', () => {
    const config = resolveConfig({});
    expect(config.server.port).toBe(3100);
    expect(config.server.host).toBe('127.0.0.1');
    expect(config.auth.policyFile).toBe('./auth-policy.json');
    expect(config.audit.logDir).toBe('./audit-logs');
    expect(config.engine.defaultTimeout).toBe(60000);
    expect(config.engine.defaultRetries).toBe(2);
    expect(config.skills.browser.headless).toBe(true);
  });

  it('should merge partial overrides', () => {
    const config = resolveConfig({ server: { port: 9999, host: '0.0.0.0' } });
    expect(config.server.port).toBe(9999);
    expect(config.server.host).toBe('0.0.0.0');
  });
});

describe('loadConfig', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-cfg-'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should load defaults when no config file exists', () => {
    const config = loadConfig();
    expect(config.server.port).toBe(3100);
  });

  it('should load config from an explicit path', () => {
    const configPath = join(tempDir, 'custom.json');
    writeFileSync(configPath, JSON.stringify({ server: { port: 7777, host: '0.0.0.0' } }));
    const config = loadConfig(configPath);
    expect(config.server.port).toBe(7777);
  });

  it('should strip JSONC comments', () => {
    const configPath = join(tempDir, 'comments.json');
    writeFileSync(configPath, '{\n  // this is a comment\n  "server": { "port": 8888, "host": "0.0.0.0" }\n}');
    const config = loadConfig(configPath);
    expect(config.server.port).toBe(8888);
  });
});
