/**
 * Skill category for authorization grouping.
 */
export type SkillCategory =
  | 'browser'
  | 'api'
  | 'notification'
  | 'office'
  | 'devtools'
  | 'file'
  | 'custom';

/**
 * JSON Schema type (simplified — matches the JSON Schema draft-07 subset).
 */
export interface JsonSchema {
  [key: string]: unknown;
}

/**
 * Result of parameter validation.
 */
export interface ValidationResult {
  valid: boolean;
  errors?: Array<{ path: string; message: string }>;
}

/**
 * A single auditable action within a skill execution.
 */
export interface AuditAction {
  type: string;
  target: string;
  input?: unknown;
  output?: unknown;
  timestamp: string;
}

/**
 * Result returned by a skill execution.
 */
export interface SkillResult {
  success: boolean;
  data?: unknown;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
  audit: {
    skillName: string;
    startTime: string;
    endTime: string;
    actions: AuditAction[];
  };
}

/**
 * Context passed to every skill execution.
 */
export interface ExecutionContext {
  sessionId: string;
  userId: string;
  requestId: string;
  authorizedCategories: SkillCategory[];
  timeout: number;
  retries: number;
  metadata: Record<string, unknown>;
}

/**
 * The core interface every skill plugin must implement.
 */
export interface ISkill {
  readonly name: string;
  readonly category: SkillCategory;
  readonly description: string;
  readonly paramSchema: JsonSchema;
  readonly resultSchema: JsonSchema;

  execute(params: unknown, context: ExecutionContext): Promise<SkillResult>;
  validate(params: unknown): ValidationResult;
}
