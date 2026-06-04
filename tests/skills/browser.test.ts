import { describe, it, expect } from 'vitest';
import { BrowserSkill } from '../../src/skills/browser/index.js';
import type { BrowserSkillParams } from '../../src/skills/browser/actions.js';

describe('BrowserSkill', () => {
  const skill = new BrowserSkill({ headless: true, defaultTimeout: 5000 });

  it('should have correct name and category', () => {
    expect(skill.name).toBe('browser');
    expect(skill.category).toBe('browser');
  });

  it('should validate correct params', () => {
    const params: BrowserSkillParams = {
      actions: [{ type: 'navigate', target: 'https://example.com' }],
    };
    const result = skill.validate(params);
    expect(result.valid).toBe(true);
  });

  it('should reject params without actions array', () => {
    const result = skill.validate({});
    expect(result.valid).toBe(false);
  });

  it('should reject params with empty actions', () => {
    const result = skill.validate({ actions: [] });
    expect(result.valid).toBe(false);
  });

  it('should reject invalid action type', () => {
    const result = skill.validate({
      actions: [{ type: 'fly', target: 'https://example.com' }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]?.message).toContain('Invalid action type');
  });

  it('should reject action with missing target', () => {
    const result = skill.validate({
      actions: [{ type: 'click' }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]?.message).toContain('target');
  });

  it('should expose a valid paramSchema', () => {
    expect(skill.paramSchema).toBeDefined();
    expect(skill.paramSchema.type).toBe('object');
  });

  it('should expose a valid resultSchema', () => {
    expect(skill.resultSchema).toBeDefined();
    expect(skill.resultSchema.type).toBe('object');
  });

  it('should reject null params', () => {
    const result = skill.validate(null);
    expect(result.valid).toBe(false);
  });

  it('should reject non-object params', () => {
    const result = skill.validate('not an object');
    expect(result.valid).toBe(false);
  });

  it('should validate multi-action params', () => {
    const params: BrowserSkillParams = {
      actions: [
        { type: 'navigate', target: 'https://example.com' },
        { type: 'click', target: '#button' },
        { type: 'type', target: '#input', value: 'hello' },
      ],
    };
    const result = skill.validate(params);
    expect(result.valid).toBe(true);
  });

  // Note: execute() tests require Playwright browser binaries.
  // These are integration tests that need `npx playwright install` first.
  // The unit tests above cover validation and metadata.
});
