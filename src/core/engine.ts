import type { ISkill } from '../skills/types.js';
import { SkillRegistry } from './registry.js';
import { Router } from './router.js';
import { AuthZGuard, InMemoryPolicyStore, type AuthPolicy } from './authz.js';
import { SkillRunner } from './runner.js';
import { AuditLogger } from '../audit/logger.js';
import { AuditLogStore } from '../audit/store.js';
import type { AuditQueryFilter, AuditResult } from '../audit/store.js';

export interface EngineOptions {
  auditLogDir: string;
  defaultTimeout: number;
  defaultRetries: number;
}

export interface ExecuteOptions {
  userId: string;
  sessionId: string;
  timeout?: number;
  retries?: number;
  metadata?: Record<string, unknown>;
}

export interface EngineResult {
  success: boolean;
  data?: unknown;
  error?: { code: string; message: string; retryable: boolean };
  audit: {
    skillName: string;
    startTime: string;
    endTime: string;
    actions: Array<{
      type: string;
      target: string;
      input?: unknown;
      output?: unknown;
      timestamp: string;
    }>;
  };
  requestId: string;
  auditLogId: string;
}

/**
 * Top-level orchestrator: ties together registry, router, authz, runner, and audit.
 */
export class Engine {
  private readonly registry: SkillRegistry;
  private readonly router: Router;
  private readonly authz: AuthZGuard;
  private readonly runner: SkillRunner;
  private readonly auditLogger: AuditLogger;
  private readonly auditStore: AuditLogStore;
  private readonly policyStore: InMemoryPolicyStore;
  private readonly options: EngineOptions;

  constructor(options: EngineOptions) {
    this.options = options;
    this.registry = new SkillRegistry();
    this.router = new Router(this.registry);
    this.policyStore = new InMemoryPolicyStore();
    this.authz = new AuthZGuard(this.policyStore);
    this.runner = new SkillRunner({
      defaultTimeout: options.defaultTimeout,
      defaultRetries: options.defaultRetries,
    });
    this.auditStore = new AuditLogStore(options.auditLogDir);
    this.auditLogger = new AuditLogger(this.auditStore);
  }

  /**
   * Register a skill plugin.
   */
  registerSkill(skill: ISkill): void {
    this.registry.register(skill);
  }

  /**
   * Set the authorization policy for a user.
   */
  setAuthPolicy(policy: AuthPolicy): void {
    this.policyStore.set(policy);
  }

  /**
   * List all registered skills.
   */
  listSkills(): ISkill[] {
    return this.registry.list();
  }

  /**
   * Execute a skill by name with full lifecycle: route → authorize → validate → run → audit.
   */
  async execute(
    skillName: string,
    params: unknown,
    executeOptions: ExecuteOptions,
  ): Promise<EngineResult> {
    const requestId = crypto.randomUUID();
    const startTime = new Date().toISOString();

    // 1. Route
    const { skill } = this.router.resolve(skillName, params);

    // 2. Authorize
    const authorized = this.authz.check(executeOptions.userId, skill.category);
    if (!authorized) {
      await this.auditLogger.logExecution({
        context: {
          requestId,
          userId: executeOptions.userId,
          sessionId: executeOptions.sessionId,
          authorizedCategories: [],
          timeout: executeOptions.timeout ?? this.options.defaultTimeout,
          retries: executeOptions.retries ?? this.options.defaultRetries,
          metadata: executeOptions.metadata ?? {},
        },
        skillName: skill.name,
        category: skill.category,
        action: 'execute',
        target: skillName,
        input: params,
        output: null,
        result: 'unauthorized',
        startTime,
        endTime: new Date().toISOString(),
        duration: Date.now() - new Date(startTime).getTime(),
      });

      throw new Error(`Unauthorized: user "${executeOptions.userId}" is not authorized for category "${skill.category}"`);
    }

    // 3. Build execution context
    const context = {
      requestId,
      userId: executeOptions.userId,
      sessionId: executeOptions.sessionId,
      authorizedCategories: this.policyStore.get(executeOptions.userId)?.grants
        .filter(g => g.allowed)
        .map(g => g.category) ?? [],
      timeout: executeOptions.timeout ?? this.options.defaultTimeout,
      retries: executeOptions.retries ?? this.options.defaultRetries,
      metadata: executeOptions.metadata ?? {},
    };

    // 4. Run
    try {
      const result = await this.runner.run(skill, params, context);
      const endTime = new Date().toISOString();

      // 5. Audit
      const auditLogId = await this.auditLogger.logExecution({
        context,
        skillName: skill.name,
        category: skill.category,
        action: 'execute',
        target: skillName,
        input: params,
        output: result.data,
        result: result.success ? 'success' : 'failure',
        startTime,
        endTime,
        duration: new Date(endTime).getTime() - new Date(startTime).getTime(),
        error: result.error?.message,
      });

      return {
        success: result.success,
        data: result.data,
        error: result.error,
        audit: result.audit,
        requestId,
        auditLogId,
      };
    } catch (err: unknown) {
      const endTime = new Date().toISOString();
      const errorMessage = err instanceof Error ? err.message : String(err);

      await this.auditLogger.logExecution({
        context,
        skillName: skill.name,
        category: skill.category,
        action: 'execute',
        target: skillName,
        input: params,
        output: null,
        result: 'failure' as AuditResult,
        startTime,
        endTime,
        duration: new Date(endTime).getTime() - new Date(startTime).getTime(),
        error: errorMessage,
      });

      throw err;
    }
  }

  /**
   * Query audit logs.
   */
  async queryAuditLogs(filter: AuditQueryFilter) {
    return this.auditStore.query(filter);
  }
}
