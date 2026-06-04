import type { ISkill, SkillResult, ExecutionContext, ValidationResult, SkillCategory, JsonSchema } from '../../src/skills/types.js';

const DEFAULT_PARAM_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    action: { type: 'string' },
  },
  required: ['action'],
};

const DEFAULT_RESULT_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
  },
};

/**
 * Creates a mock ISkill for testing. Supports custom behavior via overrides.
 */
export function createMockSkill(overrides?: {
  name?: string;
  category?: SkillCategory;
  executeFn?: (params: unknown, context: ExecutionContext) => Promise<SkillResult>;
  validateFn?: (params: unknown) => ValidationResult;
}): ISkill {
  const name = overrides?.name ?? 'mock-skill';
  const category = overrides?.category ?? 'custom';

  return {
    name,
    category,
    description: `Mock skill: ${name}`,
    paramSchema: DEFAULT_PARAM_SCHEMA,
    resultSchema: DEFAULT_RESULT_SCHEMA,

    validate(params: unknown): ValidationResult {
      if (overrides?.validateFn) return overrides.validateFn(params);
      if (typeof params === 'object' && params !== null && 'action' in params) {
        return { valid: true };
      }
      return { valid: false, errors: [{ path: '/', message: 'Missing "action" field' }] };
    },

    async execute(params: unknown, context: ExecutionContext): Promise<SkillResult> {
      if (overrides?.executeFn) return overrides.executeFn(params, context);

      const now = new Date().toISOString();
      return {
        success: true,
        data: { action: (params as Record<string, unknown>).action },
        audit: {
          skillName: name,
          startTime: now,
          endTime: new Date().toISOString(),
          actions: [{
            type: 'mock-action',
            target: 'mock-target',
            input: params,
            timestamp: now,
          }],
        },
      };
    },
  };
}

/**
 * Creates a mock ExecutionContext for testing.
 */
export function createMockContext(overrides?: Partial<ExecutionContext>): ExecutionContext {
  return {
    sessionId: 'test-session-001',
    userId: 'test-user-001',
    requestId: crypto.randomUUID(),
    authorizedCategories: ['browser', 'api', 'notification', 'custom'],
    timeout: 5000,
    retries: 1,
    metadata: {},
    ...overrides,
  };
}
