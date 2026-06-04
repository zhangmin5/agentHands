import type { ISkill, SkillResult, ExecutionContext } from '../skills/types.js';

export interface RunnerOptions {
  defaultTimeout: number;
  defaultRetries: number;
}

export class RunnerError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'RunnerError';
  }
}

/**
 * Executes skills with timeout and retry logic.
 */
export class SkillRunner {
  constructor(private readonly options: RunnerOptions) {}

  /**
   * Run a skill with validation, timeout, and retry.
   */
  async run(
    skill: ISkill,
    params: unknown,
    context: ExecutionContext,
  ): Promise<SkillResult> {
    // Validate params
    const validation = skill.validate(params);
    if (!validation.valid) {
      const errorMsg = validation.errors?.map(e => `${e.path}: ${e.message}`).join('; ') ?? 'Unknown validation error';
      throw new RunnerError(`Param validation failed for "${skill.name}": ${errorMsg}`, 'VALIDATION_FAILED');
    }

    const maxAttempts = context.retries + 1;
    let lastResult: SkillResult | undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const result = await this.executeWithTimeout(skill, params, context);

      if (result.success) return result;

      lastResult = result;

      // If error is not retryable, stop
      if (result.error && !result.error.retryable) {
        return result;
      }

      // If this was the last attempt, return the failure
      if (attempt === maxAttempts) {
        return result;
      }

      // Brief delay before retry
      await new Promise(resolve => setTimeout(resolve, 200 * attempt));
    }

    return lastResult!;
  }

  private executeWithTimeout(
    skill: ISkill,
    params: unknown,
    context: ExecutionContext,
  ): Promise<SkillResult> {
    const timeout = context.timeout || this.options.defaultTimeout;

    return new Promise<SkillResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new RunnerError(
          `Skill "${skill.name}" timed out after ${timeout}ms`,
          'TIMEOUT',
        ));
      }, timeout);

      skill.execute(params, context)
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(err => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }
}
