export interface RedactOptions {
  redactEmails?: boolean;
  redactCreditCards?: boolean;
}

const SENSITIVE_KEYS = new Set([
  'password', 'passwd', 'pwd',
  'secret', 'token', 'apiKey', 'api_key', 'apikey',
  'accessToken', 'access_token', 'refreshToken', 'refresh_token',
  'authorization',
  'creditCard', 'credit_card', 'cardNumber', 'card_number',
  'cvv', 'ssn', 'socialSecurity',
]);

const CC_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
const REDACTED = '[REDACTED]';
const REDACTED_CC = '[REDACTED_CC]';
const REDACTED_EMAIL = '[REDACTED_EMAIL]';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function redactString(value: string, options: RedactOptions): string {
  let result = value;
  if (options.redactCreditCards !== false) {
    result = result.replace(CC_REGEX, REDACTED_CC);
  }
  if (options.redactEmails) {
    result = result.replace(EMAIL_REGEX, REDACTED_EMAIL);
  }
  return result;
}

/**
 * Deep-clone and redact sensitive data from any value.
 * Redacts values of known sensitive keys, credit card numbers, and optionally emails.
 */
export function redact(value: unknown, options: RedactOptions = {}): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;

  if (typeof value === 'string') {
    return redactString(value, options);
  }

  if (Array.isArray(value)) {
    return value.map(item => redact(item, options));
  }

  if (isObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key)) {
        result[key] = REDACTED;
      } else {
        result[key] = redact(val, options);
      }
    }
    return result;
  }

  return value;
}
