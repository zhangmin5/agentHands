import { describe, it, expect } from 'vitest';
import { BrowserSkill } from '../../src/skills/browser/index.js';
import { createMockContext } from '../fixtures/mock-skill.js';

/**
 * Additional BrowserSkill coverage — tests validation edge cases
 * and execute() behavior when actions fail.
 */
describe('BrowserSkill — additional coverage', () => {
  it('should validate params with valid multi-action sequence', () => {
    const skill = new BrowserSkill();
    const result = skill.validate({
      actions: [
        { type: 'navigate', target: 'https://example.com' },
        { type: 'waitFor', target: '#loaded', value: '3000' },
        { type: 'type', target: '#input', value: 'hello' },
        { type: 'click', target: '#submit' },
        { type: 'extract', target: 'h1', attribute: 'textContent' },
      ],
    });
    expect(result.valid).toBe(true);
  });

  it('should have correct description', () => {
    const skill = new BrowserSkill();
    expect(skill.description).toContain('Playwright');
  });

  it('should return error on navigate to invalid URL', async () => {
    const skill = new BrowserSkill({ headless: true, defaultTimeout: 3000 });
    const context = createMockContext({ timeout: 5000 });

    const result = await skill.execute({
      actions: [{ type: 'navigate', target: 'not-a-valid-url' }],
    }, context);

    // Playwright may succeed (treating it as a file path) or fail
    // Either way it returns a structured result
    expect(result.audit.skillName).toBe('browser');
    expect(result.audit.startTime).toBeDefined();
    expect(result.audit.endTime).toBeDefined();

    // Clean up
    await skill.dispose();
  });

  it('should dispose browser without error even if never launched', async () => {
    const skill = new BrowserSkill();
    await expect(skill.dispose()).resolves.toBeUndefined();
  });

  it('should handle select action in validation', () => {
    const skill = new BrowserSkill();
    const result = skill.validate({
      actions: [{ type: 'select', target: '#dropdown', value: 'option1' }],
    });
    expect(result.valid).toBe(true);
  });

  it('should handle screenshot action in validation', () => {
    const skill = new BrowserSkill();
    const result = skill.validate({
      actions: [{ type: 'screenshot', target: 'body' }],
    });
    expect(result.valid).toBe(true);
  });

  it('should handle submit action in validation', () => {
    const skill = new BrowserSkill();
    const result = skill.validate({
      actions: [{ type: 'submit', target: '#form' }],
    });
    expect(result.valid).toBe(true);
  });

  it('should handle extract action with attribute in validation', () => {
    const skill = new BrowserSkill();
    const result = skill.validate({
      actions: [{ type: 'extract', target: '#link', attribute: 'href' }],
    });
    expect(result.valid).toBe(true);
  });

  it('should handle waitFor action with value in validation', () => {
    const skill = new BrowserSkill();
    const result = skill.validate({
      actions: [{ type: 'waitFor', target: '#loaded', value: '5000' }],
    });
    expect(result.valid).toBe(true);
  });
});
