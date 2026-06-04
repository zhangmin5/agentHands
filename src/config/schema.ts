import { z } from 'zod';

export const ServerConfigSchema = z.object({
  port: z.number().default(3100),
  host: z.string().default('127.0.0.1'),
});

export const AuthConfigSchema = z.object({
  policyFile: z.string().default('./auth-policy.json'),
});

export const AuditConfigSchema = z.object({
  logDir: z.string().default('./audit-logs'),
  maxFileSize: z.number().default(10 * 1024 * 1024),
});

export const BrowserConfigSchema = z.object({
  headless: z.boolean().default(true),
  defaultTimeout: z.number().default(30000),
});

export const EngineConfigSchema = z.object({
  defaultTimeout: z.number().default(60000),
  defaultRetries: z.number().default(2),
  maxConcurrent: z.number().default(10),
});

export const AppConfigSchema = z.object({
  server: ServerConfigSchema.optional(),
  auth: AuthConfigSchema.optional(),
  audit: AuditConfigSchema.optional(),
  skills: z.object({
    browser: BrowserConfigSchema.optional(),
  }).optional(),
  engine: EngineConfigSchema.optional(),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

/** Returns a fully-populated config with defaults applied. */
export function resolveConfig(raw: AppConfig): Required<AppConfig> & { skills: { browser: Required<z.infer<typeof BrowserConfigSchema>> } } {
  return {
    server: { port: 3100, host: '127.0.0.1', ...raw.server },
    auth: { policyFile: './auth-policy.json', ...raw.auth },
    audit: { logDir: './audit-logs', maxFileSize: 10 * 1024 * 1024, ...raw.audit },
    skills: {
      browser: { headless: true, defaultTimeout: 30000, ...raw.skills?.browser },
    },
    engine: { defaultTimeout: 60000, defaultRetries: 2, maxConcurrent: 10, ...raw.engine },
  };
}
