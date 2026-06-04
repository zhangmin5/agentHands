import { redact } from './redactor.js';
import { AuditLogStore } from './store.js';
import type { AuditResult } from './store.js';
import type { ExecutionContext, SkillCategory } from '../skills/types.js';

export interface LogExecutionParams {
  context: ExecutionContext;
  skillName: string;
  category: SkillCategory;
  action: string;
  target: string;
  input: unknown;
  output: unknown;
  result: AuditResult;
  startTime: string;
  endTime: string;
  duration: number;
  error?: string;
}

/**
 * High-level audit logger.
 * Redacts sensitive data and delegates storage to AuditLogStore.
 */
export class AuditLogger {
  constructor(private readonly store: AuditLogStore) {}

  /**
   * Log a skill execution event. Returns the audit log entry ID.
   */
  async logExecution(params: LogExecutionParams): Promise<string> {
    const id = crypto.randomUUID();
    await this.store.append({
      id,
      requestId: params.context.requestId,
      sessionId: params.context.sessionId,
      userId: params.context.userId,
      skillName: params.skillName,
      category: params.category,
      action: params.action,
      target: params.target,
      input: redact(params.input),
      output: redact(params.output),
      result: params.result,
      startTime: params.startTime,
      endTime: params.endTime,
      duration: params.duration,
      error: params.error,
      metadata: params.context.metadata,
    });
    return id;
  }
}
