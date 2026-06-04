import { describe, it, expect, beforeEach } from 'vitest';
import { SkillRunner } from '../../src/core/runner.js';
import { createMockSkill, createMockContext } from '../fixtures/mock-skill.js';
import type { SkillResult } from '../../src/skills/types.js';

describe('SkillRunner', () => {
  let runner: SkillRunner;

  beforeEach(() => {
    runner = new SkillRunner({ defaultTimeout: 2000, defaultRetries: 2 });
  });

  it('should execute a skill and return its result', async () => {
    const skill = createMockSkill({ name: 'test' });
    const context = createMockContext();
    const result = await runner.run(skill, { action: 'hello' }, context);
    expect(result.success).toBe(true);
  });

  it('should validate params before execution', async () => {
    const skill = createMockSkill({
      name: 'strict',
      validateFn: () => ({ valid: false, errors: [{ path: '/', message: 'Invalid' }] }),
    });
    const context = createMockContext();
    await expect(runner.run(skill, {}, context)).rejects.toThrow(/validation failed/);
  });

  it('should retry on retryable errors', async () => {
    let callCount = 0;
    const skill = createMockSkill({
      name: 'flaky',
      executeFn: async (_params, _ctx): Promise<SkillResult> => {
        callCount++;
        if (callCount < 3) {
          return {
            success: false,
            error: { code: 'TIMEOUT', message: 'Timed out', retryable: true },
            audit: {
              skillName: 'flaky',
              startTime: new Date().toISOString(),
              endTime: new Date().toISOString(),
              actions: [],
            },
          };
        }
        return {
          success: true,
          audit: {
            skillName: 'flaky',
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            actions: [],
          },
        };
      },
    });
    const context = createMockContext({ retries: 3 });
    const result = await runner.run(skill, { action: 'retry-test' }, context);
    expect(result.success).toBe(true);
    expect(callCount).toBe(3);
  });

  it('should not retry on non-retryable errors', async () => {
    let callCount = 0;
    const skill = createMockSkill({
      name: 'fatal',
      executeFn: async (_params, _ctx): Promise<SkillResult> => {
        callCount++;
        return {
          success: false,
          error: { code: 'INVALID_STATE', message: 'Bad state', retryable: false },
          audit: {
            skillName: 'fatal',
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            actions: [],
          },
        };
      },
    });
    const context = createMockContext({ retries: 3 });
    const result = await runner.run(skill, { action: 'fatal-test' }, context);
    expect(result.success).toBe(false);
    expect(callCount).toBe(1);
  });

  it('should timeout if execution exceeds the limit', async () => {
    const skill = createMockSkill({
      name: 'slow',
      executeFn: async (_params, _ctx): Promise<SkillResult> => {
        await new Promise(resolve => setTimeout(resolve, 5000));
        return {
          success: true,
          audit: {
            skillName: 'slow',
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            actions: [],
          },
        };
      },
    });
    const context = createMockContext({ timeout: 100 });
    await expect(runner.run(skill, { action: 'slow-test' }, context)).rejects.toThrow(/timed out/);
  });

  it('should propagate execution errors', async () => {
    const skill = createMockSkill({
      name: 'crash',
      executeFn: async () => {
        throw new Error('Browser crashed');
      },
    });
    const context = createMockContext();
    await expect(runner.run(skill, { action: 'crash-test' }, context)).rejects.toThrow('Browser crashed');
  });
});
