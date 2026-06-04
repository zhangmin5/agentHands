import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppConfigSchema, resolveConfig, type AppConfig } from './schema.js';

const CONFIG_FILES = [
  'agenthands.config.json',
  'agenthands.config.jsonc',
  '.agenthandsrc.json',
];

/**
 * Load configuration from file, falling back to defaults.
 * Returns a fully-resolved config with all fields populated.
 */
export function loadConfig(explicitPath?: string): ReturnType<typeof resolveConfig> {
  let configPath = explicitPath;

  if (!configPath) {
    for (const filename of CONFIG_FILES) {
      const candidate = resolve(process.cwd(), filename);
      if (existsSync(candidate)) {
        configPath = candidate;
        break;
      }
    }
  }

  let raw: AppConfig = {};

  if (configPath && existsSync(configPath)) {
    const fileContent = readFileSync(configPath, 'utf-8');
    // Strip JSONC comments (simple line comments only)
    const stripped = fileContent.replace(/\/\/.*$/gm, '');
    raw = AppConfigSchema.parse(JSON.parse(stripped));
  }

  return resolveConfig(raw);
}
