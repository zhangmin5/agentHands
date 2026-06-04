import { describe, it, expect, beforeEach } from 'vitest';
import { SkillRegistry } from '../../src/core/registry.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('SkillRegistry', () => {
  let registry: SkillRegistry;

  beforeEach(() => {
    registry = new SkillRegistry();
  });

  it('should register a skill and retrieve it by name', () => {
    const skill = createMockSkill({ name: 'test-skill' });
    registry.register(skill);
    expect(registry.get('test-skill')).toBe(skill);
  });

  it('should throw when registering a skill with a duplicate name', () => {
    const skill = createMockSkill({ name: 'dup-skill' });
    registry.register(skill);
    expect(() => registry.register(skill)).toThrow(/already registered/);
  });

  it('should return undefined for unregistered skill', () => {
    expect(registry.get('nonexistent')).toBeUndefined();
  });

  it('should list all registered skills', () => {
    const skill1 = createMockSkill({ name: 'skill-a' });
    const skill2 = createMockSkill({ name: 'skill-b' });
    registry.register(skill1);
    registry.register(skill2);
    const skills = registry.list();
    expect(skills).toHaveLength(2);
    expect(skills.map(s => s.name)).toContain('skill-a');
    expect(skills.map(s => s.name)).toContain('skill-b');
  });

  it('should check if a skill exists', () => {
    const skill = createMockSkill({ name: 'exists-skill' });
    expect(registry.has('exists-skill')).toBe(false);
    registry.register(skill);
    expect(registry.has('exists-skill')).toBe(true);
  });

  it('should unregister a skill', () => {
    const skill = createMockSkill({ name: 'removable' });
    registry.register(skill);
    expect(registry.has('removable')).toBe(true);
    registry.unregister('removable');
    expect(registry.has('removable')).toBe(false);
    expect(registry.get('removable')).toBeUndefined();
  });

  it('should throw when unregistering a non-existent skill', () => {
    expect(() => registry.unregister('ghost')).toThrow(/not registered/);
  });
});
