import type { ISkill, SkillResult, ExecutionContext, ValidationResult, SkillCategory, JsonSchema } from '../types.js';
import type { RestApiAction, RestApiSkillParams, HttpMethod, ApiAuth } from './types.js';

const VALID_METHODS = new Set<HttpMethod>(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

const PARAM_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    requests: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] },
          url: { type: 'string' },
          headers: { type: 'object' },
          body: {},
          auth: { type: 'object' },
          expectedStatus: { type: 'array', items: { type: 'number' } },
        },
        required: ['method', 'url'],
      },
      minItems: 1,
    },
  },
  required: ['requests'],
};

const RESULT_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    data: { type: 'object' },
  },
};

interface RequestResult {
  method: HttpMethod;
  url: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: unknown;
}

function buildAuthHeaders(auth: ApiAuth): Record<string, string> {
  switch (auth.type) {
    case 'bearer':
      return { Authorization: `Bearer ${auth.token}` };
    case 'apikey':
      return { [auth.headerName]: auth.keyValue };
    case 'basic': {
      const encoded = Buffer.from(`${auth.username}:${auth.password}`).toString('base64');
      return { Authorization: `Basic ${encoded}` };
    }
    case 'none':
    default:
      return {};
  }
}

/**
 * RestApiSkill — executes REST API requests with auth management.
 */
export class RestApiSkill implements ISkill {
  readonly name = 'rest-api';
  readonly category: SkillCategory = 'api';
  readonly description = 'REST API caller: GET, POST, PUT, PATCH, DELETE with Bearer/API key/Basic auth support.';
  readonly paramSchema = PARAM_SCHEMA;
  readonly resultSchema = RESULT_SCHEMA;

  validate(params: unknown): ValidationResult {
    if (typeof params !== 'object' || params === null) {
      return { valid: false, errors: [{ path: '/', message: 'Params must be an object' }] };
    }

    const p = params as Record<string, unknown>;

    if (!Array.isArray(p.requests)) {
      return { valid: false, errors: [{ path: '/requests', message: 'Missing or invalid "requests" array' }] };
    }

    if (p.requests.length === 0) {
      return { valid: false, errors: [{ path: '/requests', message: 'Requests array must not be empty' }] };
    }

    for (let i = 0; i < p.requests.length; i++) {
      const req = p.requests[i] as Record<string, unknown>;
      if (!req.method || !VALID_METHODS.has(req.method as HttpMethod)) {
        return {
          valid: false,
          errors: [{ path: `/requests/${i}/method`, message: `Invalid HTTP method: "${req.method}"` }],
        };
      }
      if (!req.url || typeof req.url !== 'string') {
        return {
          valid: false,
          errors: [{ path: `/requests/${i}/url`, message: 'Missing or invalid "url" string' }],
        };
      }
    }

    return { valid: true };
  }

  async execute(params: unknown, context: ExecutionContext): Promise<SkillResult> {
    const { requests } = params as RestApiSkillParams;
    const startTime = new Date().toISOString();
    const results: RequestResult[] = [];

    for (const request of requests) {
      const result = await this.executeRequest(request);
      results.push(result);

      // Check expected status if specified
      if (request.expectedStatus && !request.expectedStatus.includes(result.status)) {
        return {
          success: false,
          data: { results },
          error: {
            code: 'UNEXPECTED_STATUS',
            message: `Expected status ${request.expectedStatus.join('/')}, got ${result.status}: ${request.method} ${request.url}`,
            retryable: true,
          },
          audit: {
            skillName: this.name,
            startTime,
            endTime: new Date().toISOString(),
            actions: results.map((r, i) => ({
              type: `${r.method} ${r.url}`,
              target: requests[i].url,
              input: requests[i].body,
              output: { status: r.status, body: r.body },
              timestamp: startTime,
            })),
          },
        };
      }
    }

    return {
      success: true,
      data: { results },
      audit: {
        skillName: this.name,
        startTime,
        endTime: new Date().toISOString(),
        actions: results.map((r, i) => ({
          type: `${r.method} ${r.url}`,
          target: requests[i].url,
          input: requests[i].body,
          output: { status: r.status, body: r.body },
          timestamp: startTime,
        })),
      },
    };
  }

  private async executeRequest(request: RestApiAction): Promise<RequestResult> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...request.headers,
    };

    if (request.auth) {
      Object.assign(headers, buildAuthHeaders(request.auth));
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const fetchOptions: RequestInit = {
        method: request.method,
        headers,
        signal: controller.signal,
      };

      if (request.body && !['GET', 'HEAD'].includes(request.method)) {
        fetchOptions.body = JSON.stringify(request.body);
      }

      const response = await fetch(request.url, fetchOptions);

      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      let responseBody: unknown;
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        responseBody = await response.json();
      } else {
        responseBody = await response.text();
      }

      return {
        method: request.method,
        url: request.url,
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
        body: responseBody,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
