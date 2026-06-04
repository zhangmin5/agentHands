import { describe, it, expect } from 'vitest';
import { redact } from '../../src/audit/redactor.js';

describe('redact', () => {
  it('should redact values of sensitive keys', () => {
    const input = {
      username: 'alice',
      password: 'secret123',
      token: 'abc-xyz',
    };
    const result = redact(input) as Record<string, unknown>;
    expect(result.username).toBe('alice');
    expect(result.password).toBe('[REDACTED]');
    expect(result.token).toBe('[REDACTED]');
  });

  it('should redact nested sensitive fields', () => {
    const input = {
      auth: {
        apiKey: 'my-key',
        region: 'us-east',
      },
    };
    const result = redact(input) as Record<string, unknown>;
    const auth = result.auth as Record<string, unknown>;
    expect(auth.apiKey).toBe('[REDACTED]');
    expect(auth.region).toBe('us-east');
  });

  it('should redact credit card numbers in strings', () => {
    const input = { message: 'Card 4111111111111111 charged' };
    const result = redact(input) as Record<string, unknown>;
    expect(result.message).toBe('Card [REDACTED_CC] charged');
  });

  it('should redact email addresses in strings when configured', () => {
    const input = { body: 'Send to user@example.com please' };
    const result = redact(input, { redactEmails: true }) as Record<string, unknown>;
    expect(result.body).toBe('Send to [REDACTED_EMAIL] please');
  });

  it('should return primitives unchanged', () => {
    expect(redact('hello')).toBe('hello');
    expect(redact(42)).toBe(42);
    expect(redact(true)).toBe(true);
    expect(redact(null)).toBeNull();
  });

  it('should handle arrays', () => {
    const input = [
      { password: 'a' },
      { password: 'b' },
    ];
    const result = redact(input) as Array<Record<string, unknown>>;
    expect(result[0].password).toBe('[REDACTED]');
    expect(result[1].password).toBe('[REDACTED]');
  });

  it('should not redact if no sensitive fields found', () => {
    const input = { name: 'test', count: 5 };
    const result = redact(input);
    expect(result).toEqual(input);
  });
});
