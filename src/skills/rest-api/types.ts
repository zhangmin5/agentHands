/**
 * HTTP method types supported by RestApiSkill.
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

/**
 * Authentication configuration for an API request.
 */
export type ApiAuth =
  | { type: 'bearer'; token: string }
  | { type: 'apikey'; headerName: string; keyValue: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'none' };

/**
 * A single REST API request action.
 */
export interface RestApiAction {
  method: HttpMethod;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
  auth?: ApiAuth;
  expectedStatus?: number[];
}

/**
 * Parameters for RestApiSkill.execute().
 */
export interface RestApiSkillParams {
  requests: RestApiAction[];
}
