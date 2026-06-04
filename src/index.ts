export { Engine } from './core/engine.js';
export { BrowserSkill } from './skills/browser/index.js';
export type { ISkill, SkillResult, SkillCategory, ExecutionContext, AuditAction, ValidationResult, JsonSchema } from './skills/types.js';
export type { AuthPolicy, AuthGrant } from './core/authz.js';
export type { AppConfig } from './config/schema.js';
export { loadConfig } from './config/loader.js';
export { startServer } from './interfaces/http/server.js';

/**
 * CLI entry point — starts the HTTP server.
 */
async function main() {
  const { loadConfig } = await import('./config/loader.js');
  const { Engine } = await import('./core/engine.js');
  const { BrowserSkill } = await import('./skills/browser/index.js');
  const { startServer } = await import('./interfaces/http/server.js');

  const config = loadConfig();
  const engine = new Engine({
    auditLogDir: config.audit.logDir,
    defaultTimeout: config.engine.defaultTimeout,
    defaultRetries: config.engine.defaultRetries,
  });

  // Register built-in skills
  const browserSkill = new BrowserSkill(config.skills.browser);
  engine.registerSkill(browserSkill);

  // Start server
  await startServer(engine, config);
}

// Run if called directly
const isMain = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');
if (isMain) {
  main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}
