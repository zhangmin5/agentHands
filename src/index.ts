export { Engine } from './core/engine.js';
export { BrowserSkill } from './skills/browser/index.js';
export { RestApiSkill } from './skills/rest-api/index.js';
export { EmailSkill } from './skills/email/index.js';
export { createMcpServer, startMcpServer } from './interfaces/mcp/server.js';
export { startServer } from './interfaces/http/server.js';
export { loadConfig } from './config/loader.js';
export type { ISkill, SkillResult, SkillCategory, ExecutionContext, AuditAction, ValidationResult, JsonSchema } from './skills/types.js';
export type { AuthPolicy, AuthGrant } from './core/authz.js';
export type { AppConfig } from './config/schema.js';

/**
 * CLI entry point — starts the HTTP server or MCP server.
 * Usage:
 *   node dist/index.ts            → HTTP server (default)
 *   node dist/index.ts --mcp      → MCP server (stdio)
 */
async function main() {
  const { loadConfig } = await import('./config/loader.js');
  const { Engine } = await import('./core/engine.js');
  const { BrowserSkill } = await import('./skills/browser/index.js');
  const { RestApiSkill } = await import('./skills/rest-api/index.js');
  const { EmailSkill } = await import('./skills/email/index.js');

  const config = loadConfig();
  const engine = new Engine({
    auditLogDir: config.audit.logDir,
    defaultTimeout: config.engine.defaultTimeout,
    defaultRetries: config.engine.defaultRetries,
  });

  // Register built-in skills
  engine.registerSkill(new BrowserSkill(config.skills.browser));
  engine.registerSkill(new RestApiSkill());
  engine.registerSkill(new EmailSkill());

  const mode = process.argv[2];

  if (mode === '--mcp') {
    const { startMcpServer } = await import('./interfaces/mcp/server.js');
    await startMcpServer(engine);
  } else {
    const { startServer } = await import('./interfaces/http/server.js');
    await startServer(engine, config);
  }
}

const isMain = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');
if (isMain) {
  main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}
