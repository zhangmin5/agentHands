import { describe, it, expect } from 'vitest';
import { EmailSkill } from '../../src/skills/email/index.js';

describe('EmailSkill', () => {
  it('should have correct name and category', () => {
    const skill = new EmailSkill();
    expect(skill.name).toBe('email');
    expect(skill.category).toBe('notification');
  });

  it('should validate correct params', () => {
    const skill = new EmailSkill();
    const result = skill.validate({
      to: 'user@example.com',
      subject: 'Test',
      body: 'Hello world',
    });
    expect(result.valid).toBe(true);
  });

  it('should validate params with multiple recipients', () => {
    const skill = new EmailSkill();
    const result = skill.validate({
      to: ['a@example.com', 'b@example.com'],
      subject: 'Test',
      body: 'Hello',
    });
    expect(result.valid).toBe(true);
  });

  it('should validate params with CC and BCC', () => {
    const skill = new EmailSkill();
    const result = skill.validate({
      to: 'user@example.com',
      subject: 'Test',
      body: 'Hello',
      cc: 'cc@example.com',
      bcc: 'bcc@example.com',
      html: true,
    });
    expect(result.valid).toBe(true);
  });

  it('should reject params without to', () => {
    const skill = new EmailSkill();
    const result = skill.validate({ subject: 'Test', body: 'Hello' });
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]?.path).toBe('/to');
  });

  it('should reject params without subject', () => {
    const skill = new EmailSkill();
    const result = skill.validate({ to: 'user@example.com', body: 'Hello' });
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]?.path).toBe('/subject');
  });

  it('should reject params without body', () => {
    const skill = new EmailSkill();
    const result = skill.validate({ to: 'user@example.com', subject: 'Test' });
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]?.path).toBe('/body');
  });

  it('should reject null params', () => {
    const skill = new EmailSkill();
    expect(skill.validate(null).valid).toBe(false);
  });

  it('should expose valid schemas', () => {
    const skill = new EmailSkill();
    expect(skill.paramSchema.type).toBe('object');
    expect(skill.resultSchema.type).toBe('object');
  });

  it('should have correct description', () => {
    const skill = new EmailSkill();
    expect(skill.description).toContain('SMTP');
  });

  it('should accept SMTP config in constructor', () => {
    const skill = new EmailSkill({
      host: 'smtp.example.com',
      port: 587,
      user: 'test@example.com',
      pass: 'secret',
    });
    expect(skill.name).toBe('email');
  });

  it('should return error result when SMTP fails', async () => {
    const skill = new EmailSkill({
      host: 'invalid-smtp-host.invalid',
      port: 9999,
      user: 'test',
      pass: 'test',
    });

    const result = await skill.execute({
      to: 'test@example.com',
      subject: 'Test',
      body: 'Hello',
    }, {
      requestId: 'test-req',
      sessionId: 'test-sess',
      userId: 'test-user',
      authorizedCategories: ['notification'],
      timeout: 3000,
      retries: 0,
      metadata: {},
    });

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe('EMAIL_SEND_FAILED');
    expect(result.error?.retryable).toBe(true);
    expect(result.audit.skillName).toBe('email');
  });
});
