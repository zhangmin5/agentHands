import { describe, it, expect } from 'vitest';
import { RestApiSkill } from '../../src/skills/rest-api/index.js';
import type { RestApiSkillParams } from '../../src/skills/rest-api/types.js';

describe('RestApiSkill', () => {
  const skill = new RestApiSkill();

  it('should have correct name and category', () => {
    expect(skill.name).toBe('rest-api');
    expect(skill.category).toBe('api');
  });

  it('should validate correct params with single request', () => {
    const params: RestApiSkillParams = {
      requests: [{ method: 'GET', url: 'https://api.example.com/users' }],
    };
    expect(skill.validate(params).valid).toBe(true);
  });

  it('should validate params with auth', () => {
    const params: RestApiSkillParams = {
      requests: [{
        method: 'POST',
        url: 'https://api.example.com/data',
        body: { name: 'test' },
        auth: { type: 'bearer', token: 'abc-123' },
      }],
    };
    expect(skill.validate(params).valid).toBe(true);
  });

  it('should validate params with apikey auth', () => {
    const params: RestApiSkillParams = {
      requests: [{
        method: 'GET',
        url: 'https://api.example.com/data',
        auth: { type: 'apikey', headerName: 'X-API-Key', keyValue: 'my-key' },
      }],
    };
    expect(skill.validate(params).valid).toBe(true);
  });

  it('should validate params with basic auth', () => {
    const params: RestApiSkillParams = {
      requests: [{
        method: 'GET',
        url: 'https://api.example.com/data',
        auth: { type: 'basic', username: 'user', password: 'pass' },
      }],
    };
    expect(skill.validate(params).valid).toBe(true);
  });

  it('should reject params without requests array', () => {
    expect(skill.validate({}).valid).toBe(false);
  });

  it('should reject empty requests array', () => {
    expect(skill.validate({ requests: [] }).valid).toBe(false);
  });

  it('should reject invalid HTTP method', () => {
    const result = skill.validate({
      requests: [{ method: 'BREW', url: 'https://example.com' }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]?.message).toContain('Invalid HTTP method');
  });

  it('should reject missing URL', () => {
    const result = skill.validate({
      requests: [{ method: 'GET' }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors?.[0]?.message).toContain('url');
  });

  it('should reject null params', () => {
    expect(skill.validate(null).valid).toBe(false);
  });

  it('should validate multi-request params', () => {
    const params: RestApiSkillParams = {
      requests: [
        { method: 'GET', url: 'https://api.example.com/users' },
        { method: 'POST', url: 'https://api.example.com/users', body: { name: 'Alice' } },
        { method: 'DELETE', url: 'https://api.example.com/users/1' },
      ],
    };
    expect(skill.validate(params).valid).toBe(true);
  });

  it('should validate params with expectedStatus', () => {
    const params: RestApiSkillParams = {
      requests: [{
        method: 'POST',
        url: 'https://api.example.com/data',
        expectedStatus: [200, 201],
      }],
    };
    expect(skill.validate(params).valid).toBe(true);
  });

  it('should expose valid schemas', () => {
    expect(skill.paramSchema.type).toBe('object');
    expect(skill.resultSchema.type).toBe('object');
  });

  it('should expose description', () => {
    expect(skill.description).toContain('REST');
  });
});
