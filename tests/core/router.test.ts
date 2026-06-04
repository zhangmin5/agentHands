import { describe, it, expect, beforeEach } from 'vitest';
import { Router } from '../../src/core/router.js';
import { SkillRegistry } from '../../src/core/registry.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('Router', () => {
  let router: Router;
  let registry: SkillRegistry;

  beforeEach(() => {
    registry = new SkillRegistry();
    router = new Router(registry);
  });

  it('should resolve a registered skill by name', () => {
    const skill = createMockSkill({ name: 'browser' });
    registry.register(skill);
    const result = router.resolve('browser', {});
    expect(result.skill).toBe(skill);
    expect(result.params).toEqual({});
  });

  it('should pass through params to the resolved skill', () => {
    const skill = createMockSkill({ name: 'email' });
    registry.register(skill);
    const params = { to: 'user@example.com', subject: 'Hello' };
    const result = router.resolve('email', params);
    expect(result.skill).toBe(skill);
    expect(result.params).toEqual(params);
  });

  it('should throw with UNKNOWN_SKILL when skill is not found', () => {
    expect(() => router.resolve('nonexistent', {})).toThrow();
    try {
      router.resolve('nonexistent', {});
    } catch (err: unknown) {
      const error = err as { code: string; message: string };
      expect(error.code).toBe('UNKNOWN_SKILL');
      expect(error.message).toContain('nonexistent');
    }
  });

  it('should list available skill names', () => {
    registry.register(createMockSkill({ name: 'a' }));
    registry.register(createMockSkill({ name: 'b' }));
    const names = router.availableSkills();
    expect(names).toEqual(['a', 'b']);
  });
});
