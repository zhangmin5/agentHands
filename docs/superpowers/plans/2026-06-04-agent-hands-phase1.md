# Agent Hands Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the core trusted execution engine for AI agents with plugin-based Skill architecture, category-based pre-authorization, audit logging, and a Playwright-based BrowserSkill — all with ≥80% test coverage.

**Architecture:** Plugin-based Skill architecture where each operation scenario is a "Skill" implementing a unified `ISkill` interface. The engine handles routing, authorization, execution (with timeout/retry), and audit logging. Skills handle domain-specific execution. HTTP API via Fastify serves as the primary interface.

**Tech Stack:** TypeScript 5.x, Node.js 20+, Fastify, Playwright, Vitest, pino, zod, ajv, uuid

---

## File Structure

```
agentHands/
├── src/
│   ├── skills/
│   │   └── types.ts                  # ISkill, SkillResult, SkillCategory, etc.
│   ├── core/
│   │   ├── registry.ts               # Skill plugin registry
│   │   ├── router.ts                 # Request → Skill matching
│   │   ├── authz.ts                  # Category-based pre-authorization
│   │   ├── runner.ts                 # Skill execution with timeout/retry
│   │   └── engine.ts                 # Top-level orchestrator
│   ├── audit/
│   │   ├── redactor.ts              # Sensitive data redaction
│   │   ├── store.ts                 # JSONL append-only storage
│   │   └── logger.ts                # Audit logger interface
│   ├── skills/
│   │   ├── types.ts                  # (already listed above)
│   │   └── browser/
│   │       ├── actions.ts           # Browser action type definitions
│   │       └── index.ts             # BrowserSkill implementation
│   ├── interfaces/
│   │   └── http/
│   │       ├── routes.ts            # Fastify route definitions
│   │       └── server.ts            # Fastify server setup
│   ├── config/
│   │   ├── schema.ts                # Zod config schema
│   │   └── loader.ts                # Config file loader
│   └── index.ts                     # Public API + CLI entry
├── tests/
│   ├── fixtures/
│   │   └── mock-skill.ts            # Mock ISkill for testing
│   ├── core/
│   │   ├── registry.test.ts
│   │   ├── router.test.ts
│   │   ├── authz.test.ts
│   │   ├── runner.test.ts
│   │   └── engine.test.ts
│   ├── audit/
│   │   ├── redactor.test.ts
│   │   ├── store.test.ts
│   │   └── logger.test.ts
│   ├── skills/
│   │   └── browser.test.ts
│   └── interfaces/
│       └── http.test.ts
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── .eslintrc.json
├── agenthands.config.json            # Default config file
└── README.md
```

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `.eslintrc.json`
- Create: `agenthands.config.json`
- Create: `src/index.ts`

- [ ] **Step 1: Initialize npm project and install dependencies**

```bash
cd /Users/zhangmin/zm/agentHands
npm init -y
npm install fastify playwright pino uuid ajv zod dotenv
npm install -D typescript vitest @types/node @types/uuid @types/pino eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser tsx
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

- [ ] **Step 3: Create `vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/**/*.d.ts'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
```

- [ ] **Step 4: Create `.eslintrc.json`**

```json
{
  "root": true,
  "parser": "@typescript-eslint/parser",
  "plugins": ["@typescript-eslint"],
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended"
  ],
  "parserOptions": {
    "ecmaVersion": 2022,
    "sourceType": "module"
  },
  "rules": {
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
    "@typescript-eslint/explicit-function-return-type": "off"
  }
}
```

- [ ] **Step 5: Create `agenthands.config.json`**

```json
{
  "server": {
    "port": 3100,
    "host": "127.0.0.1"
  },
  "auth": {
    "policyFile": "./auth-policy.json"
  },
  "audit": {
    "logDir": "./audit-logs",
    "maxFileSize": 10485760
  },
  "skills": {
    "browser": {
      "headless": true,
      "defaultTimeout": 30000
    }
  },
  "engine": {
    "defaultTimeout": 60000,
    "defaultRetries": 2,
    "maxConcurrent": 10
  }
}
```

- [ ] **Step 6: Create placeholder `src/index.ts`**

```typescript
export { Engine } from './core/engine.js';
export type { ISkill, SkillResult, SkillCategory, ExecutionContext } from './skills/types.js';
```

- [ ] **Step 7: Update `package.json` scripts**

Add these to the `"scripts"` section of `package.json`:

```json
{
  "scripts": {
    "build": "tsc",
    "dev": "tsx watch src/index.ts",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "lint": "eslint src tests --ext .ts",
    "start": "node dist/index.js"
  }
}
```

- [ ] **Step 8: Verify setup**

Run: `npm run build`
Expected: Compiles without errors (no source files yet, but config is valid)

Run: `npm run test`
Expected: Vitest runs, reports "no test files found" or passes

- [ ] **Step 9: Initialize git and commit**

```bash
git init
cat > .gitignore << 'EOF'
node_modules/
dist/
audit-logs/
*.log
.env
coverage/
.vitest/
EOF
git add .
git commit -m "chore: initialize project scaffolding with TypeScript, Vitest, Fastify"
```

---

### Task 2: Core Types (ISkill, SkillResult, ExecutionContext)

**Files:**
- Create: `src/skills/types.ts`
- Test: `tests/fixtures/mock-skill.ts`

- [ ] **Step 1: Create `src/skills/types.ts`**

```typescript
/**
 * Skill category for authorization grouping.
 */
export type SkillCategory =
  | 'browser'
  | 'api'
  | 'notification'
  | 'office'
  | 'devtools'
  | 'file'
  | 'custom';

/**
 * JSON Schema type (simplified — matches the JSON Schema draft-07 subset).
 */
export interface JsonSchema {
  [key: string]: unknown;
}

/**
 * Result of parameter validation.
 */
export interface ValidationResult {
  valid: boolean;
  errors?: Array<{ path: string; message: string }>;
}

/**
 * A single auditable action within a skill execution.
 */
export interface AuditAction {
  type: string;
  target: string;
  input?: unknown;
  output?: unknown;
  timestamp: string;
}

/**
 * Result returned by a skill execution.
 */
export interface SkillResult {
  success: boolean;
  data?: unknown;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
  audit: {
    skillName: string;
    startTime: string;
    endTime: string;
    actions: AuditAction[];
  };
}

/**
 * Context passed to every skill execution.
 */
export interface ExecutionContext {
  sessionId: string;
  userId: string;
  requestId: string;
  authorizedCategories: SkillCategory[];
  timeout: number;
  retries: number;
  metadata: Record<string, unknown>;
}

/**
 * The core interface every skill plugin must implement.
 */
export interface ISkill {
  readonly name: string;
  readonly category: SkillCategory;
  readonly description: string;
  readonly paramSchema: JsonSchema;
  readonly resultSchema: JsonSchema;

  execute(params: unknown, context: ExecutionContext): Promise<SkillResult>;
  validate(params: unknown): ValidationResult;
}
```

- [ ] **Step 2: Create `tests/fixtures/mock-skill.ts`**

```typescript
import type { ISkill, SkillResult, ExecutionContext, ValidationResult, SkillCategory, JsonSchema } from '../../src/skills/types.js';

const DEFAULT_PARAM_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    action: { type: 'string' },
  },
  required: ['action'],
};

const DEFAULT_RESULT_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
  },
};

/**
 * Creates a mock ISkill for testing. Supports custom behavior via overrides.
 */
export function createMockSkill(overrides?: {
  name?: string;
  category?: SkillCategory;
  executeFn?: (params: unknown, context: ExecutionContext) => Promise<SkillResult>;
  validateFn?: (params: unknown) => ValidationResult;
}): ISkill {
  const name = overrides?.name ?? 'mock-skill';
  const category = overrides?.category ?? 'custom';

  return {
    name,
    category,
    description: `Mock skill: ${name}`,
    paramSchema: DEFAULT_PARAM_SCHEMA,
    resultSchema: DEFAULT_RESULT_SCHEMA,

    validate(params: unknown): ValidationResult {
      if (overrides?.validateFn) return overrides.validateFn(params);
      if (typeof params === 'object' && params !== null && 'action' in params) {
        return { valid: true };
      }
      return { valid: false, errors: [{ path: '/', message: 'Missing "action" field' }] };
    },

    async execute(params: unknown, context: ExecutionContext): Promise<SkillResult> {
      if (overrides?.executeFn) return overrides.executeFn(params, context);

      const now = new Date().toISOString();
      return {
        success: true,
        data: { action: (params as Record<string, unknown>).action },
        audit: {
          skillName: name,
          startTime: now,
          endTime: new Date().toISOString(),
          actions: [{
            type: 'mock-action',
            target: 'mock-target',
            input: params,
            timestamp: now,
          }],
        },
      };
    },
  };
}

/**
 * Creates a mock ExecutionContext for testing.
 */
export function createMockContext(overrides?: Partial<ExecutionContext>): ExecutionContext {
  return {
    sessionId: 'test-session-001',
    userId: 'test-user-001',
    requestId: crypto.randomUUID(),
    authorizedCategories: ['browser', 'api', 'notification', 'custom'],
    timeout: 5000,
    retries: 1,
    metadata: {},
    ...overrides,
  };
}
```

- [ ] **Step 3: Verify compilation**

Run: `npm run build`
Expected: Compiles without errors

- [ ] **Step 4: Commit**

```bash
git add src/skills/types.ts tests/fixtures/mock-skill.ts
git commit -m "feat: add core type definitions — ISkill, SkillResult, ExecutionContext"
```

---

### Task 3: Skill Registry

**Files:**
- Create: `src/core/registry.ts`
- Test: `tests/core/registry.test.ts`

- [ ] **Step 1: Write failing test `tests/core/registry.test.ts`**

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/core/registry.test.ts`
Expected: FAIL — `SkillRegistry` does not exist

- [ ] **Step 3: Implement `src/core/registry.ts`**

```typescript
import type { ISkill } from '../skills/types.js';

export class SkillRegistry {
  private readonly skills = new Map<string, ISkill>();

  /**
   * Register a skill plugin.
   * @throws If a skill with the same name is already registered.
   */
  register(skill: ISkill): void {
    if (this.skills.has(skill.name)) {
      throw new Error(`Skill "${skill.name}" is already registered`);
    }
    this.skills.set(skill.name, skill);
  }

  /**
   * Retrieve a skill by name.
   */
  get(name: string): ISkill | undefined {
    return this.skills.get(name);
  }

  /**
   * Check if a skill is registered.
   */
  has(name: string): boolean {
    return this.skills.has(name);
  }

  /**
   * List all registered skills.
   */
  list(): ISkill[] {
    return Array.from(this.skills.values());
  }

  /**
   * Unregister a skill by name.
   * @throws If the skill is not registered.
   */
  unregister(name: string): void {
    if (!this.skills.has(name)) {
      throw new Error(`Skill "${name}" is not registered`);
    }
    this.skills.delete(name);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/core/registry.test.ts`
Expected: All 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/core/registry.ts tests/core/registry.test.ts
git commit -m "feat: add SkillRegistry with register/get/list/unregister"
```

---

### Task 4: Router

**Files:**
- Create: `src/core/router.ts`
- Test: `tests/core/router.test.ts`

- [ ] **Step 1: Write failing test `tests/core/router.test.ts`**

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/core/router.test.ts`
Expected: FAIL — `Router` does not exist

- [ ] **Step 3: Implement `src/core/router.ts`**

```typescript
import type { ISkill } from '../skills/types.js';
import type { SkillRegistry } from './registry.js';

export interface RouterResult {
  skill: ISkill;
  params: unknown;
}

export class RouterError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'RouterError';
  }
}

export class Router {
  constructor(private readonly registry: SkillRegistry) {}

  /**
   * Resolve a skill name and params to a skill instance.
   * @throws RouterError with code UNKNOWN_SKILL if skill not found.
   */
  resolve(skillName: string, params: unknown): RouterResult {
    const skill = this.registry.get(skillName);
    if (!skill) {
      throw new RouterError(
        `Unknown skill: "${skillName}". Available: [${this.availableSkills().join(', ')}]`,
        'UNKNOWN_SKILL',
      );
    }
    return { skill, params };
  }

  /**
   * List names of all available skills.
   */
  availableSkills(): string[] {
    return this.registry.list().map(s => s.name);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/core/router.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/core/router.ts tests/core/router.test.ts
git commit -m "feat: add Router for skill name → ISkill resolution"
```

---

### Task 5: Authorization Guard (AuthZ)

**Files:**
- Create: `src/core/authz.ts`
- Test: `tests/core/authz.test.ts`

- [ ] **Step 1: Write failing test `tests/core/authz.test.ts`**

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { AuthZGuard, InMemoryPolicyStore } from '../../src/core/authz.js';
import type { AuthPolicy, AuthGrant } from '../../src/core/authz.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('InMemoryPolicyStore', () => {
  it('should store and retrieve a policy', () => {
    const store = new InMemoryPolicyStore();
    const policy: AuthPolicy = {
      userId: 'user-1',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.set(policy);
    expect(store.get('user-1')).toEqual(policy);
  });

  it('should return undefined for unknown user', () => {
    const store = new InMemoryPolicyStore();
    expect(store.get('nobody')).toBeUndefined();
  });
});

describe('AuthZGuard', () => {
  let guard: AuthZGuard;
  let store: InMemoryPolicyStore;

  beforeEach(() => {
    store = new InMemoryPolicyStore();
    guard = new AuthZGuard(store);
    store.set({
      userId: 'user-1',
      grants: [
        { category: 'browser', allowed: true },
        { category: 'notification', allowed: false },
        { category: 'api', allowed: true, constraints: { allowedDomains: ['api.example.com'] } },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  it('should allow a skill whose category is authorized', () => {
    const skill = createMockSkill({ name: 'browser', category: 'browser' });
    expect(guard.check('user-1', skill.category)).toBe(true);
  });

  it('should deny a skill whose category is not authorized', () => {
    const skill = createMockSkill({ name: 'email', category: 'notification' });
    expect(guard.check('user-1', skill.category)).toBe(false);
  });

  it('should deny when no policy exists for the user', () => {
    expect(guard.check('unknown-user', 'browser')).toBe(false);
  });

  it('should deny a category not in the policy grants', () => {
    expect(guard.check('user-1', 'file')).toBe(false);
  });

  it('should respect constraints — allowedDomains', () => {
    const grant = store.get('user-1')!.grants.find(g => g.category === 'api')!;
    expect(grant.constraints?.allowedDomains).toContain('api.example.com');
    // Guard checks category level; domain-level is skill-specific enforcement
    expect(guard.check('user-1', 'api')).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/core/authz.test.ts`
Expected: FAIL — `AuthZGuard` does not exist

- [ ] **Step 3: Implement `src/core/authz.ts`**

```typescript
import type { SkillCategory } from '../skills/types.js';

/**
 * A single authorization grant for a category.
 */
export interface AuthGrant {
  category: SkillCategory;
  allowed: boolean;
  constraints?: {
    maxAmount?: number;
    allowedDomains?: string[];
    allowedApis?: string[];
    timeRestriction?: {
      start: string;
      end: string;
      timezone: string;
    };
  };
}

/**
 * Full authorization policy for a user.
 */
export interface AuthPolicy {
  userId: string;
  grants: AuthGrant[];
  createdAt: string;
  updatedAt: string;
}

/**
 * In-memory store for authorization policies.
 * Can be replaced with file/db-backed stores.
 */
export class InMemoryPolicyStore {
  private readonly policies = new Map<string, AuthPolicy>();

  get(userId: string): AuthPolicy | undefined {
    return this.policies.get(userId);
  }

  set(policy: AuthPolicy): void {
    this.policies.set(policy.userId, policy);
  }

  delete(userId: string): boolean {
    return this.policies.delete(userId);
  }
}

/**
 * Authorization guard — checks category-based pre-authorization.
 */
export class AuthZGuard {
  constructor(private readonly policyStore: InMemoryPolicyStore) {}

  /**
   * Check if a user is authorized to use a skill category.
   * Returns true if authorized, false otherwise.
   */
  check(userId: string, category: SkillCategory): boolean {
    const policy = this.policyStore.get(userId);
    if (!policy) return false;

    const grant = policy.grants.find(g => g.category === category);
    if (!grant) return false;

    return grant.allowed;
  }

  /**
   * Get the specific grant for a user + category.
   * Returns undefined if no grant exists.
   */
  getGrant(userId: string, category: SkillCategory): AuthGrant | undefined {
    const policy = this.policyStore.get(userId);
    if (!policy) return undefined;
    return policy.grants.find(g => g.category === category);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/core/authz.test.ts`
Expected: All 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/core/authz.ts tests/core/authz.test.ts
git commit -m "feat: add AuthZGuard with category-based pre-authorization"
```

---

### Task 6: Sensitive Data Redactor

**Files:**
- Create: `src/audit/redactor.ts`
- Test: `tests/audit/redactor.test.ts`

- [ ] **Step 1: Write failing test `tests/audit/redactor.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { redact } from '../../src/audit/redactor.js';

describe('redact', () => {
  it('should redact values of sensitive keys', () => {
    const input = {
      username: 'alice',
      password: 'secret123',
      token: 'abc-xyz',
    };
    const result = redact(input);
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
    const result = redact(input);
    expect((result.auth as Record<string, unknown>).apiKey).toBe('[REDACTED]');
    expect((result.auth as Record<string, unknown>).region).toBe('us-east');
  });

  it('should redact credit card numbers in strings', () => {
    const input = { message: 'Card 4111111111111111 charged' };
    const result = redact(input);
    expect(result.message).toBe('Card [REDACTED_CC] charged');
  });

  it('should redact email addresses in strings when configured', () => {
    const input = { body: 'Send to user@example.com please' };
    const result = redact(input, { redactEmails: true });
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/audit/redactor.test.ts`
Expected: FAIL — module does not exist

- [ ] **Step 3: Implement `src/audit/redactor.ts`**

```typescript
export interface RedactOptions {
  redactEmails?: boolean;
  redactCreditCards?: boolean;
}

const SENSITIVE_KEYS = new Set([
  'password', 'passwd', 'pwd',
  'secret', 'token', 'apiKey', 'api_key', 'apikey',
  'accessToken', 'access_token', 'refreshToken', 'refresh_token',
  'authorization', 'auth',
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/audit/redactor.test.ts`
Expected: All 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/audit/redactor.ts tests/audit/redactor.test.ts
git commit -m "feat: add sensitive data redactor for audit logs"
```

---

### Task 7: Audit Log Store (JSONL)

**Files:**
- Create: `src/audit/store.ts`
- Test: `tests/audit/store.test.ts`

- [ ] **Step 1: Write failing test `tests/audit/store.test.ts`**

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { AuditLogStore } from '../../src/audit/store.js';
import type { AuditLogEntry } from '../../src/audit/store.js';

describe('AuditLogStore', () => {
  let store: AuditLogStore;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-test-'));
    store = new AuditLogStore(tempDir);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  function makeEntry(overrides?: Partial<AuditLogEntry>): AuditLogEntry {
    return {
      id: crypto.randomUUID(),
      requestId: 'req-001',
      sessionId: 'sess-001',
      userId: 'user-001',
      skillName: 'browser',
      category: 'browser',
      action: 'navigate',
      target: 'https://example.com',
      input: {},
      output: {},
      result: 'success',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 100,
      metadata: {},
      ...overrides,
    };
  }

  it('should append an entry to the JSONL file', async () => {
    const entry = makeEntry();
    await store.append(entry);

    const files = await store.listFiles();
    expect(files.length).toBeGreaterThanOrEqual(1);

    const content = readFileSync(files[0], 'utf-8');
    const lines = content.trim().split('\n');
    expect(lines).toHaveLength(1);

    const parsed = JSON.parse(lines[0]);
    expect(parsed.id).toBe(entry.id);
    expect(parsed.skillName).toBe('browser');
  });

  it('should append multiple entries', async () => {
    await store.append(makeEntry({ id: '1' }));
    await store.append(makeEntry({ id: '2' }));
    await store.append(makeEntry({ id: '3' }));

    const files = await store.listFiles();
    const content = readFileSync(files[0], 'utf-8');
    const lines = content.trim().split('\n');
    expect(lines).toHaveLength(3);
  });

  it('should query entries by filters', async () => {
    await store.append(makeEntry({ userId: 'alice', skillName: 'browser' }));
    await store.append(makeEntry({ userId: 'bob', skillName: 'email' }));
    await store.append(makeEntry({ userId: 'alice', skillName: 'browser' }));

    const aliceLogs = await store.query({ userId: 'alice' });
    expect(aliceLogs).toHaveLength(2);

    const emailLogs = await store.query({ skillName: 'email' });
    expect(emailLogs).toHaveLength(1);

    const all = await store.query({});
    expect(all).toHaveLength(3);
  });

  it('should get entry by id', async () => {
    const entry = makeEntry({ id: 'find-me-123' });
    await store.append(entry);

    const found = await store.getById('find-me-123');
    expect(found).toBeDefined();
    expect(found!.id).toBe('find-me-123');
  });

  it('should return undefined for non-existent id', async () => {
    const found = await store.getById('ghost');
    expect(found).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/audit/store.test.ts`
Expected: FAIL — module does not exist

- [ ] **Step 3: Implement `src/audit/store.ts`**

```typescript
import { appendFile, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SkillCategory } from '../skills/types.js';

export type AuditResult = 'success' | 'failure' | 'timeout' | 'unauthorized';

export interface AuditLogEntry {
  id: string;
  requestId: string;
  sessionId: string;
  userId: string;
  skillName: string;
  category: SkillCategory;
  action: string;
  target: string;
  input: unknown;
  output: unknown;
  result: AuditResult;
  startTime: string;
  endTime: string;
  duration: number;
  error?: string;
  metadata: Record<string, unknown>;
}

export interface AuditQueryFilter {
  userId?: string;
  skillName?: string;
  category?: SkillCategory;
  result?: AuditResult;
  startTime?: string;
  endTime?: string;
}

/**
 * JSONL-based append-only audit log store.
 */
export class AuditLogStore {
  private currentFile: string;

  constructor(
    private readonly logDir: string,
    private readonly maxFileSize = 10 * 1024 * 1024, // 10 MB
  ) {
    const date = new Date().toISOString().slice(0, 10);
    this.currentFile = join(logDir, `audit-${date}.jsonl`);
  }

  /**
   * Append an entry to the current JSONL log file.
   */
  async append(entry: AuditLogEntry): Promise<void> {
    const line = JSON.stringify(entry) + '\n';
    await appendFile(this.currentFile, line, 'utf-8');
  }

  /**
   * List all JSONL log files in the log directory.
   */
  async listFiles(): Promise<string[]> {
    try {
      const files = await readdir(this.logDir);
      return files
        .filter(f => f.endsWith('.jsonl'))
        .sort()
        .map(f => join(this.logDir, f));
    } catch {
      return [];
    }
  }

  /**
   * Query audit log entries with filters.
   */
  async query(filter: AuditQueryFilter): Promise<AuditLogEntry[]> {
    const files = await this.listFiles();
    const allEntries: AuditLogEntry[] = [];

    for (const file of files) {
      const content = await readFile(file, 'utf-8');
      const lines = content.trim().split('\n').filter(Boolean);
      for (const line of lines) {
        const entry: AuditLogEntry = JSON.parse(line);
        if (this.matchesFilter(entry, filter)) {
          allEntries.push(entry);
        }
      }
    }

    return allEntries;
  }

  /**
   * Get a specific entry by ID.
   */
  async getById(id: string): Promise<AuditLogEntry | undefined> {
    const results = await this.query({});
    return results.find(e => e.id === id);
  }

  private matchesFilter(entry: AuditLogEntry, filter: AuditQueryFilter): boolean {
    if (filter.userId && entry.userId !== filter.userId) return false;
    if (filter.skillName && entry.skillName !== filter.skillName) return false;
    if (filter.category && entry.category !== filter.category) return false;
    if (filter.result && entry.result !== filter.result) return false;
    if (filter.startTime && entry.startTime < filter.startTime) return false;
    if (filter.endTime && entry.endTime > filter.endTime) return false;
    return true;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/audit/store.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/audit/store.ts tests/audit/store.test.ts
git commit -m "feat: add JSONL-based audit log store with query support"
```

---

### Task 8: Audit Logger

**Files:**
- Create: `src/audit/logger.ts`
- Test: `tests/audit/logger.test.ts`

- [ ] **Step 1: Write failing test `tests/audit/logger.test.ts`**

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { AuditLogger } from '../../src/audit/logger.js';
import { AuditLogStore } from '../../src/audit/store.js';
import { createMockContext } from '../fixtures/mock-skill.js';

describe('AuditLogger', () => {
  let logger: AuditLogger;
  let store: AuditLogStore;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-audit-'));
    store = new AuditLogStore(tempDir);
    logger = new AuditLogger(store);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should log a successful skill execution', async () => {
    const context = createMockContext({ userId: 'audit-user' });
    const logId = await logger.logExecution({
      context,
      skillName: 'browser',
      category: 'browser',
      action: 'navigate',
      target: 'https://example.com',
      input: { url: 'https://example.com' },
      output: { title: 'Example Domain' },
      result: 'success',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 150,
    });

    expect(logId).toBeDefined();

    const entry = await store.getById(logId);
    expect(entry).toBeDefined();
    expect(entry!.userId).toBe('audit-user');
    expect(entry!.skillName).toBe('browser');
    expect(entry!.result).toBe('success');
  });

  it('should redact sensitive input fields', async () => {
    const context = createMockContext();
    const logId = await logger.logExecution({
      context,
      skillName: 'rest-api',
      category: 'api',
      action: 'api-call',
      target: 'https://api.example.com/login',
      input: { username: 'admin', password: 'secret123' },
      output: { token: 'abc-xyz' },
      result: 'success',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 200,
    });

    const entry = await store.getById(logId);
    expect((entry!.input as Record<string, unknown>).password).toBe('[REDACTED]');
    expect((entry!.output as Record<string, unknown>).token).toBe('[REDACTED]');
  });

  it('should log an unauthorized attempt', async () => {
    const context = createMockContext({ userId: 'blocked-user' });
    const logId = await logger.logExecution({
      context,
      skillName: 'email',
      category: 'notification',
      action: 'send',
      target: 'user@example.com',
      input: {},
      output: null,
      result: 'unauthorized',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 0,
    });

    const entry = await store.getById(logId);
    expect(entry!.result).toBe('unauthorized');
  });

  it('should log a failed execution with error', async () => {
    const context = createMockContext();
    const logId = await logger.logExecution({
      context,
      skillName: 'browser',
      category: 'browser',
      action: 'click',
      target: '#submit-btn',
      input: {},
      output: null,
      result: 'failure',
      startTime: new Date().toISOString(),
      endTime: new Date().toISOString(),
      duration: 5000,
      error: 'Element not found: #submit-btn',
    });

    const entry = await store.getById(logId);
    expect(entry!.result).toBe('failure');
    expect(entry!.error).toBe('Element not found: #submit-btn');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/audit/logger.test.ts`
Expected: FAIL — module does not exist

- [ ] **Step 3: Implement `src/audit/logger.ts`**

```typescript
import { redact } from './redactor.js';
import { AuditLogStore } from './store.js';
import type { AuditResult } from './store.js';
import type { ExecutionContext, SkillCategory } from '../skills/types.js';

export interface LogExecutionParams {
  context: ExecutionContext;
  skillName: string;
  category: SkillCategory;
  action: string;
  target: string;
  input: unknown;
  output: unknown;
  result: AuditResult;
  startTime: string;
  endTime: string;
  duration: number;
  error?: string;
}

/**
 * High-level audit logger.
 * Redacts sensitive data and delegates storage to AuditLogStore.
 */
export class AuditLogger {
  constructor(private readonly store: AuditLogStore) {}

  /**
   * Log a skill execution event. Returns the audit log entry ID.
   */
  async logExecution(params: LogExecutionParams): Promise<string> {
    const id = crypto.randomUUID();
    await this.store.append({
      id,
      requestId: params.context.requestId,
      sessionId: params.context.sessionId,
      userId: params.context.userId,
      skillName: params.skillName,
      category: params.category,
      action: params.action,
      target: params.target,
      input: redact(params.input),
      output: redact(params.output),
      result: params.result,
      startTime: params.startTime,
      endTime: params.endTime,
      duration: params.duration,
      error: params.error,
      metadata: params.context.metadata,
    });
    return id;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/audit/logger.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/audit/logger.ts tests/audit/logger.test.ts
git commit -m "feat: add AuditLogger with automatic sensitive data redaction"
```

---

### Task 9: Skill Runner (timeout + retry)

**Files:**
- Create: `src/core/runner.ts`
- Test: `tests/core/runner.test.ts`

- [ ] **Step 1: Write failing test `tests/core/runner.test.ts`**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SkillRunner } from '../../src/core/runner.js';
import { createMockSkill, createMockContext } from '../fixtures/mock-skill.js';
import type { SkillResult, ExecutionContext } from '../../src/skills/types.js';

describe('SkillRunner', () => {
  let runner: SkillRunner;

  beforeEach(() => {
    runner = new SkillRunner({ defaultTimeout: 2000, defaultRetries: 2 });
  });

  it('should execute a skill and return its result', async () => {
    const skill = createMockSkill({ name: 'test' });
    const context = createMockContext();
    const result = await runner.run(skill, { action: 'hello' }, context);
    expect(result.success).toBe(true);
  });

  it('should validate params before execution', async () => {
    const skill = createMockSkill({
      name: 'strict',
      validateFn: () => ({ valid: false, errors: [{ path: '/', message: 'Invalid' }] }),
    });
    const context = createMockContext();
    await expect(runner.run(skill, {}, context)).rejects.toThrow(/validation failed/);
  });

  it('should retry on retryable errors', async () => {
    let callCount = 0;
    const skill = createMockSkill({
      name: 'flaky',
      executeFn: async (_params, _ctx): Promise<SkillResult> => {
        callCount++;
        if (callCount < 3) {
          return {
            success: false,
            error: { code: 'TIMEOUT', message: 'Timed out', retryable: true },
            audit: {
              skillName: 'flaky',
              startTime: new Date().toISOString(),
              endTime: new Date().toISOString(),
              actions: [],
            },
          };
        }
        return {
          success: true,
          audit: {
            skillName: 'flaky',
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            actions: [],
          },
        };
      },
    });
    const context = createMockContext({ retries: 3 });
    const result = await runner.run(skill, {}, context);
    expect(result.success).toBe(true);
    expect(callCount).toBe(3);
  });

  it('should not retry on non-retryable errors', async () => {
    let callCount = 0;
    const skill = createMockSkill({
      name: 'fatal',
      executeFn: async (_params, _ctx): Promise<SkillResult> => {
        callCount++;
        return {
          success: false,
          error: { code: 'INVALID_STATE', message: 'Bad state', retryable: false },
          audit: {
            skillName: 'fatal',
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            actions: [],
          },
        };
      },
    });
    const context = createMockContext({ retries: 3 });
    const result = await runner.run(skill, {}, context);
    expect(result.success).toBe(false);
    expect(callCount).toBe(1);
  });

  it('should timeout if execution exceeds the limit', async () => {
    const skill = createMockSkill({
      name: 'slow',
      executeFn: async (_params, _ctx): Promise<SkillResult> => {
        await new Promise(resolve => setTimeout(resolve, 5000));
        return {
          success: true,
          audit: {
            skillName: 'slow',
            startTime: new Date().toISOString(),
            endTime: new Date().toISOString(),
            actions: [],
          },
        };
      },
    });
    const context = createMockContext({ timeout: 100 });
    await expect(runner.run(skill, {}, context)).rejects.toThrow(/timed out/);
  });

  it('should propagate execution errors', async () => {
    const skill = createMockSkill({
      name: 'crash',
      executeFn: async () => {
        throw new Error('Browser crashed');
      },
    });
    const context = createMockContext();
    await expect(runner.run(skill, {}, context)).rejects.toThrow('Browser crashed');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/core/runner.test.ts`
Expected: FAIL — module does not exist

- [ ] **Step 3: Implement `src/core/runner.ts`**

```typescript
import type { ISkill, SkillResult, ExecutionContext } from '../skills/types.js';

export interface RunnerOptions {
  defaultTimeout: number;
  defaultRetries: number;
}

export class RunnerError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'RunnerError';
  }
}

/**
 * Executes skills with timeout and retry logic.
 */
export class SkillRunner {
  constructor(private readonly options: RunnerOptions) {}

  /**
   * Run a skill with validation, timeout, and retry.
   */
  async run(
    skill: ISkill,
    params: unknown,
    context: ExecutionContext,
  ): Promise<SkillResult> {
    // Validate params
    const validation = skill.validate(params);
    if (!validation.valid) {
      const errorMsg = validation.errors?.map(e => `${e.path}: ${e.message}`).join('; ') ?? 'Unknown validation error';
      throw new RunnerError(`Param validation failed for "${skill.name}": ${errorMsg}`, 'VALIDATION_FAILED');
    }

    const maxAttempts = context.retries + 1;
    let lastResult: SkillResult | undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const result = await this.executeWithTimeout(skill, params, context);

      if (result.success) return result;

      lastResult = result;

      // If error is not retryable, stop
      if (result.error && !result.error.retryable) {
        return result;
      }

      // If this was the last attempt, return the failure
      if (attempt === maxAttempts) {
        return result;
      }

      // Brief delay before retry
      await new Promise(resolve => setTimeout(resolve, 200 * attempt));
    }

    // Should not reach here, but just in case
    return lastResult!;
  }

  private executeWithTimeout(
    skill: ISkill,
    params: unknown,
    context: ExecutionContext,
  ): Promise<SkillResult> {
    const timeout = context.timeout || this.options.defaultTimeout;

    return new Promise<SkillResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new RunnerError(
          `Skill "${skill.name}" timed out after ${timeout}ms`,
          'TIMEOUT',
        ));
      }, timeout);

      skill.execute(params, context)
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(err => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/core/runner.test.ts`
Expected: All 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/core/runner.ts tests/core/runner.test.ts
git commit -m "feat: add SkillRunner with timeout and retry logic"
```

---

### Task 10: Engine (Orchestrator)

**Files:**
- Create: `src/core/engine.ts`
- Test: `tests/core/engine.test.ts`

- [ ] **Step 1: Write failing test `tests/core/engine.test.ts`**

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Engine } from '../../src/core/engine.js';
import { createMockSkill } from '../fixtures/mock-skill.js';
import type { SkillResult } from '../../src/skills/types.js';

describe('Engine', () => {
  let engine: Engine;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-engine-'));
    engine = new Engine({
      auditLogDir: tempDir,
      defaultTimeout: 5000,
      defaultRetries: 1,
    });
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should register and execute a skill end-to-end', async () => {
    const skill = createMockSkill({ name: 'test-skill', category: 'browser' });
    engine.registerSkill(skill);

    // Authorize browser category for test user
    engine.setAuthPolicy({
      userId: 'test-user',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const result = await engine.execute('test-skill', { action: 'navigate' }, {
      userId: 'test-user',
      sessionId: 'sess-001',
    });

    expect(result.success).toBe(true);
    expect(result.requestId).toBeDefined();
    expect(result.auditLogId).toBeDefined();
  });

  it('should reject unauthorized skill execution', async () => {
    const skill = createMockSkill({ name: 'email', category: 'notification' });
    engine.registerSkill(skill);

    engine.setAuthPolicy({
      userId: 'test-user',
      grants: [{ category: 'notification', allowed: false }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await expect(
      engine.execute('email', { action: 'send' }, { userId: 'test-user', sessionId: 'sess-001' }),
    ).rejects.toThrow(/unauthorized/i);
  });

  it('should reject unknown skill', async () => {
    await expect(
      engine.execute('ghost', {}, { userId: 'test-user', sessionId: 'sess-001' }),
    ).rejects.toThrow(/unknown skill/i);
  });

  it('should list available skills', () => {
    engine.registerSkill(createMockSkill({ name: 'a' }));
    engine.registerSkill(createMockSkill({ name: 'b' }));
    const skills = engine.listSkills();
    expect(skills).toHaveLength(2);
    expect(skills.map(s => s.name)).toContain('a');
  });

  it('should record audit logs for all operations', async () => {
    const skill = createMockSkill({ name: 'audited', category: 'browser' });
    engine.registerSkill(skill);

    engine.setAuthPolicy({
      userId: 'test-user',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const result = await engine.execute('audited', { action: 'test' }, {
      userId: 'test-user',
      sessionId: 'sess-001',
    });

    const logs = await engine.queryAuditLogs({ userId: 'test-user' });
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].skillName).toBe('audited');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/core/engine.test.ts`
Expected: FAIL — module does not exist

- [ ] **Step 3: Implement `src/core/engine.ts`**

```typescript
import type { ISkill, SkillCategory, SkillResult } from '../skills/types.js';
import { SkillRegistry } from './registry.js';
import { Router } from './router.js';
import { AuthZGuard, InMemoryPolicyStore, type AuthPolicy } from './authz.js';
import { SkillRunner } from './runner.js';
import { AuditLogger } from '../audit/logger.js';
import { AuditLogStore } from '../audit/store.js';
import type { AuditQueryFilter } from '../audit/store.js';

export interface EngineOptions {
  auditLogDir: string;
  defaultTimeout: number;
  defaultRetries: number;
}

export interface ExecuteOptions {
  userId: string;
  sessionId: string;
  timeout?: number;
  retries?: number;
  metadata?: Record<string, unknown>;
}

export interface EngineResult {
  success: boolean;
  data?: unknown;
  error?: { code: string; message: string; retryable: boolean };
  audit: SkillResult['audit'];
  requestId: string;
  auditLogId: string;
}

/**
 * Top-level orchestrator: ties together registry, router, authz, runner, and audit.
 */
export class Engine {
  private readonly registry: SkillRegistry;
  private readonly router: Router;
  private readonly authz: AuthZGuard;
  private readonly runner: SkillRunner;
  private readonly auditLogger: AuditLogger;
  private readonly auditStore: AuditLogStore;
  private readonly policyStore: InMemoryPolicyStore;
  private readonly options: EngineOptions;

  constructor(options: EngineOptions) {
    this.options = options;
    this.registry = new SkillRegistry();
    this.router = new Router(this.registry);
    this.policyStore = new InMemoryPolicyStore();
    this.authz = new AuthZGuard(this.policyStore);
    this.runner = new SkillRunner({
      defaultTimeout: options.defaultTimeout,
      defaultRetries: options.defaultRetries,
    });
    this.auditStore = new AuditLogStore(options.auditLogDir);
    this.auditLogger = new AuditLogger(this.auditStore);
  }

  /**
   * Register a skill plugin.
   */
  registerSkill(skill: ISkill): void {
    this.registry.register(skill);
  }

  /**
   * Set the authorization policy for a user.
   */
  setAuthPolicy(policy: AuthPolicy): void {
    this.policyStore.set(policy);
  }

  /**
   * List all registered skills.
   */
  listSkills(): ISkill[] {
    return this.registry.list();
  }

  /**
   * Execute a skill by name with full lifecycle: route → authorize → validate → run → audit.
   */
  async execute(
    skillName: string,
    params: unknown,
    options: ExecuteOptions,
  ): Promise<EngineResult> {
    const requestId = crypto.randomUUID();
    const startTime = new Date().toISOString();

    // 1. Route
    const { skill } = this.router.resolve(skillName, params);

    // 2. Authorize
    const authorized = this.authz.check(options.userId, skill.category);
    if (!authorized) {
      await this.auditLogger.logExecution({
        context: {
          requestId,
          userId: options.userId,
          sessionId: options.sessionId,
          authorizedCategories: [],
          timeout: options.timeout ?? this.options.defaultTimeout,
          retries: options.retries ?? this.options.defaultRetries,
          metadata: options.metadata ?? {},
        },
        skillName: skill.name,
        category: skill.category,
        action: 'execute',
        target: skillName,
        input: params,
        output: null,
        result: 'unauthorized',
        startTime,
        endTime: new Date().toISOString(),
        duration: Date.now() - new Date(startTime).getTime(),
      });

      throw new Error(`Unauthorized: user "${options.userId}" is not authorized for category "${skill.category}"`);
    }

    // 3. Build execution context
    const context = {
      requestId,
      userId: options.userId,
      sessionId: options.sessionId,
      authorizedCategories: this.policyStore.get(options.userId)?.grants
        .filter(g => g.allowed)
        .map(g => g.category) ?? [],
      timeout: options.timeout ?? this.options.defaultTimeout,
      retries: options.retries ?? this.options.defaultRetries,
      metadata: options.metadata ?? {},
    };

    // 4. Run
    try {
      const result = await this.runner.run(skill, params, context);
      const endTime = new Date().toISOString();

      // 5. Audit
      const auditLogId = await this.auditLogger.logExecution({
        context,
        skillName: skill.name,
        category: skill.category,
        action: 'execute',
        target: skillName,
        input: params,
        output: result.data,
        result: result.success ? 'success' : 'failure',
        startTime,
        endTime,
        duration: new Date(endTime).getTime() - new Date(startTime).getTime(),
        error: result.error?.message,
      });

      return {
        success: result.success,
        data: result.data,
        error: result.error,
        audit: result.audit,
        requestId,
        auditLogId,
      };
    } catch (err: unknown) {
      const endTime = new Date().toISOString();
      const errorMessage = err instanceof Error ? err.message : String(err);

      await this.auditLogger.logExecution({
        context,
        skillName: skill.name,
        category: skill.category,
        action: 'execute',
        target: skillName,
        input: params,
        output: null,
        result: 'failure',
        startTime,
        endTime,
        duration: new Date(endTime).getTime() - new Date(startTime).getTime(),
        error: errorMessage,
      });

      throw err;
    }
  }

  /**
   * Query audit logs.
   */
  async queryAuditLogs(filter: AuditQueryFilter) {
    return this.auditStore.query(filter);
  }
}
```

- [ ] **Step 4: Update `src/index.ts` to re-export Engine**

```typescript
export { Engine } from './core/engine.js';
export type { ISkill, SkillResult, SkillCategory, ExecutionContext, AuditAction, ValidationResult, JsonSchema } from './skills/types.js';
export type { AuthPolicy, AuthGrant } from './core/authz.js';
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test -- tests/core/engine.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 6: Commit**

```bash
git add src/core/engine.ts src/index.ts tests/core/engine.test.ts
git commit -m "feat: add Engine orchestrator tying registry, router, authz, runner, audit"
```

---

### Task 11: BrowserSkill Actions & Types

**Files:**
- Create: `src/skills/browser/actions.ts`

- [ ] **Step 1: Create `src/skills/browser/actions.ts`**

```typescript
/**
 * All supported browser action types.
 */
export type BrowserActionType =
  | 'navigate'
  | 'click'
  | 'type'
  | 'select'
  | 'submit'
  | 'screenshot'
  | 'waitFor'
  | 'extract';

/**
 * A single browser action to execute.
 */
export interface BrowserAction {
  type: BrowserActionType;
  target: string;       // URL for navigate, CSS selector for others
  value?: string;       // Text to type, option value for select, wait timeout for waitFor
  attribute?: string;   // For extract: which attribute to read (default: textContent)
}

/**
 * Parameters for BrowserSkill.execute().
 */
export interface BrowserSkillParams {
  actions: BrowserAction[];
}

/**
 * Result of a single browser action.
 */
export interface BrowserActionResult {
  action: BrowserActionType;
  success: boolean;
  data?: unknown;       // Extracted text, screenshot buffer, etc.
  error?: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/skills/browser/actions.ts
git commit -m "feat: add BrowserSkill action type definitions"
```

---

### Task 12: BrowserSkill Implementation

**Files:**
- Create: `src/skills/browser/index.ts`
- Test: `tests/skills/browser.test.ts`

- [ ] **Step 1: Write failing test `tests/skills/browser.test.ts`**

```typescript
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

  it('should expose a valid paramSchema', () => {
    expect(skill.paramSchema).toBeDefined();
    expect(skill.paramSchema.type).toBe('object');
  });

  it('should expose a valid resultSchema', () => {
    expect(skill.resultSchema).toBeDefined();
    expect(skill.resultSchema.type).toBe('object');
  });

  // Note: execute() tests require Playwright browser binaries.
  // These are integration tests that need `npx playwright install` first.
  // The unit tests above cover validation and metadata.
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/skills/browser.test.ts`
Expected: FAIL — module does not exist

- [ ] **Step 3: Implement `src/skills/browser/index.ts`**

```typescript
import { chromium, type Browser, type Page } from 'playwright';
import type { ISkill, SkillResult, ExecutionContext, ValidationResult, SkillCategory, JsonSchema } from '../types.js';
import type { BrowserAction, BrowserActionResult, BrowserSkillParams, BrowserActionType } from './actions.js';

const VALID_ACTION_TYPES = new Set<BrowserActionType>([
  'navigate', 'click', 'type', 'select', 'submit', 'screenshot', 'waitFor', 'extract',
]);

const PARAM_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['navigate', 'click', 'type', 'select', 'submit', 'screenshot', 'waitFor', 'extract'] },
          target: { type: 'string' },
          value: { type: 'string' },
          attribute: { type: 'string' },
        },
        required: ['type', 'target'],
      },
      minItems: 1,
    },
  },
  required: ['actions'],
};

const RESULT_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    data: { type: 'object' },
  },
};

export interface BrowserSkillOptions {
  headless: boolean;
  defaultTimeout: number;
}

/**
 * BrowserSkill — executes browser automation actions via Playwright.
 */
export class BrowserSkill implements ISkill {
  readonly name = 'browser';
  readonly category: SkillCategory = 'browser';
  readonly description = 'Browser automation via Playwright: navigate, click, type, extract, and more.';
  readonly paramSchema = PARAM_SCHEMA;
  readonly resultSchema = RESULT_SCHEMA;

  private browser: Browser | null = null;
  private readonly options: BrowserSkillOptions;

  constructor(options?: Partial<BrowserSkillOptions>) {
    this.options = {
      headless: options?.headless ?? true,
      defaultTimeout: options?.defaultTimeout ?? 30000,
    };
  }

  validate(params: unknown): ValidationResult {
    if (typeof params !== 'object' || params === null) {
      return { valid: false, errors: [{ path: '/', message: 'Params must be an object' }] };
    }

    const p = params as Record<string, unknown>;

    if (!Array.isArray(p.actions)) {
      return { valid: false, errors: [{ path: '/actions', message: 'Missing or invalid "actions" array' }] };
    }

    if (p.actions.length === 0) {
      return { valid: false, errors: [{ path: '/actions', message: 'Actions array must not be empty' }] };
    }

    for (let i = 0; i < p.actions.length; i++) {
      const action = p.actions[i] as Record<string, unknown>;
      if (!action.type || !VALID_ACTION_TYPES.has(action.type as BrowserActionType)) {
        return {
          valid: false,
          errors: [{ path: `/actions/${i}/type`, message: `Invalid action type: "${action.type}"` }],
        };
      }
      if (!action.target || typeof action.target !== 'string') {
        return {
          valid: false,
          errors: [{ path: `/actions/${i}/target`, message: 'Missing or invalid "target" string' }],
        };
      }
    }

    return { valid: true };
  }

  async execute(params: unknown, context: ExecutionContext): Promise<SkillResult> {
    const { actions } = params as BrowserSkillParams;
    const startTime = new Date().toISOString();
    const actionResults: BrowserActionResult[] = [];

    try {
      const browser = await this.getBrowser();
      const page = await browser.newPage();
      page.setDefaultTimeout(context.timeout || this.options.defaultTimeout);

      for (const action of actions) {
        const result = await this.executeAction(page, action);
        actionResults.push(result);
        if (!result.success) {
          await page.close();
          return {
            success: false,
            data: { actionResults },
            error: {
              code: 'ACTION_FAILED',
              message: result.error ?? `Action "${action.type}" failed`,
              retryable: true,
            },
            audit: {
              skillName: this.name,
              startTime,
              endTime: new Date().toISOString(),
              actions: actionResults.map((r, i) => ({
                type: actions[i].type,
                target: actions[i].target,
                input: actions[i].value,
                output: r.data,
                timestamp: startTime,
              })),
            },
          };
        }
      }

      await page.close();

      return {
        success: true,
        data: { actionResults },
        audit: {
          skillName: this.name,
          startTime,
          endTime: new Date().toISOString(),
          actions: actionResults.map((r, i) => ({
            type: actions[i].type,
            target: actions[i].target,
            input: actions[i].value,
            output: r.data,
            timestamp: startTime,
          })),
        },
      };
    } catch (err: unknown) {
      return {
        success: false,
        data: { actionResults },
        error: {
          code: 'EXECUTION_ERROR',
          message: err instanceof Error ? err.message : String(err),
          retryable: true,
        },
        audit: {
          skillName: this.name,
          startTime,
          endTime: new Date().toISOString(),
          actions: actionResults.map((r, i) => ({
            type: actions[i].type,
            target: actions[i].target,
            input: actions[i].value,
            output: r.data,
            timestamp: startTime,
          })),
        },
      };
    }
  }

  private async executeAction(page: Page, action: BrowserAction): Promise<BrowserActionResult> {
    try {
      switch (action.type) {
        case 'navigate':
          await page.goto(action.target, { waitUntil: 'domcontentloaded' });
          return { action: action.type, success: true, data: { url: page.url(), title: await page.title() } };

        case 'click':
          await page.click(action.target);
          return { action: action.type, success: true };

        case 'type':
          await page.fill(action.target, action.value ?? '');
          return { action: action.type, success: true };

        case 'select':
          await page.selectOption(action.target, action.value ?? '');
          return { action: action.type, success: true };

        case 'submit':
          await page.locator(action.target).press('Enter');
          return { action: action.type, success: true };

        case 'screenshot': {
          const buffer = await page.screenshot({ type: 'png' });
          return { action: action.type, success: true, data: { size: buffer.length } };
        }

        case 'waitFor':
          await page.waitForSelector(action.target, { timeout: parseInt(action.value ?? '5000', 10) });
          return { action: action.type, success: true };

        case 'extract': {
          const locator = page.locator(action.target).first();
          const data = action.attribute
            ? await locator.getAttribute(action.attribute)
            : await locator.textContent();
          return { action: action.type, success: true, data };
        }

        default:
          return { action: action.type, success: false, error: `Unknown action type: ${action.type}` };
      }
    } catch (err: unknown) {
      return {
        action: action.type,
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      this.browser = await chromium.launch({ headless: this.options.headless });
    }
    return this.browser;
  }

  /**
   * Clean up browser resources. Call when shutting down.
   */
  async dispose(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- tests/skills/browser.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/skills/browser/index.ts tests/skills/browser.test.ts
git commit -m "feat: add BrowserSkill with Playwright-based automation"
```

---

### Task 13: Config Schema & Loader

**Files:**
- Create: `src/config/schema.ts`
- Create: `src/config/loader.ts`

- [ ] **Step 1: Create `src/config/schema.ts`**

```typescript
import { z } from 'zod';

export const ServerConfigSchema = z.object({
  port: z.number().default(3100),
  host: z.string().default('127.0.0.1'),
});

export const AuthConfigSchema = z.object({
  policyFile: z.string().default('./auth-policy.json'),
});

export const AuditConfigSchema = z.object({
  logDir: z.string().default('./audit-logs'),
  maxFileSize: z.number().default(10 * 1024 * 1024),
});

export const BrowserConfigSchema = z.object({
  headless: z.boolean().default(true),
  defaultTimeout: z.number().default(30000),
});

export const EngineConfigSchema = z.object({
  defaultTimeout: z.number().default(60000),
  defaultRetries: z.number().default(2),
  maxConcurrent: z.number().default(10),
});

export const AppConfigSchema = z.object({
  server: ServerConfigSchema.default({}),
  auth: AuthConfigSchema.default({}),
  audit: AuditConfigSchema.default({}),
  skills: z.object({
    browser: BrowserConfigSchema.default({}),
  }).default({}),
  engine: EngineConfigSchema.default({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

- [ ] **Step 2: Create `src/config/loader.ts`**

```typescript
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppConfigSchema, type AppConfig } from './schema.js';

const CONFIG_FILES = [
  'agenthands.config.json',
  'agenthands.config.jsonc',
  '.agenthandsrc.json',
];

/**
 * Load configuration from file, falling back to defaults.
 * Resolution order:
 * 1. Explicit path (if provided)
 * 2. Config files in CWD
 * 3. Defaults from schema
 */
export function loadConfig(explicitPath?: string): AppConfig {
  let configPath = explicitPath;

  if (!configPath) {
    for (const filename of CONFIG_FILES) {
      const candidate = resolve(process.cwd(), filename);
      if (existsSync(candidate)) {
        configPath = candidate;
        break;
      }
    }
  }

  if (configPath && existsSync(configPath)) {
    const raw = readFileSync(configPath, 'utf-8');
    // Strip JSONC comments (simple line comments only)
    const stripped = raw.replace(/\/\/.*$/gm, '');
    const parsed = JSON.parse(stripped);
    return AppConfigSchema.parse(parsed);
  }

  // Return defaults
  return AppConfigSchema.parse({});
}
```

- [ ] **Step 3: Verify compilation**

Run: `npm run build`
Expected: Compiles without errors

- [ ] **Step 4: Commit**

```bash
git add src/config/schema.ts src/config/loader.ts
git commit -m "feat: add config schema (zod) and loader with JSONC support"
```

---

### Task 14: HTTP API Server (Fastify)

**Files:**
- Create: `src/interfaces/http/routes.ts`
- Create: `src/interfaces/http/server.ts`
- Test: `tests/interfaces/http.test.ts`

- [ ] **Step 1: Write failing test `tests/interfaces/http.test.ts`**

```typescript
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify from 'fastify';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { registerRoutes } from '../../src/interfaces/http/routes.js';
import { Engine } from '../../src/core/engine.js';
import { createMockSkill } from '../fixtures/mock-skill.js';

describe('HTTP API', () => {
  let app: ReturnType<typeof Fastify>;
  let engine: Engine;
  let tempDir: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'agenthands-http-'));
    engine = new Engine({ auditLogDir: tempDir, defaultTimeout: 5000, defaultRetries: 1 });

    // Register a mock skill and auth policy
    engine.registerSkill(createMockSkill({ name: 'test-skill', category: 'browser' }));
    engine.setAuthPolicy({
      userId: 'http-user',
      grants: [{ category: 'browser', allowed: true }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    app = Fastify();
    registerRoutes(app, engine);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('GET /api/v1/health should return ok', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.status).toBe('ok');
  });

  it('GET /api/v1/skills should list registered skills', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/skills' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.skills).toHaveLength(1);
    expect(body.skills[0].name).toBe('test-skill');
  });

  it('POST /api/v1/execute should execute a skill', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'test-skill',
        params: { action: 'test' },
        userId: 'http-user',
        sessionId: 'http-sess-001',
      },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.requestId).toBeDefined();
  });

  it('POST /api/v1/execute should return 404 for unknown skill', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'nonexistent',
        params: {},
        userId: 'http-user',
        sessionId: 'http-sess-001',
      },
    });
    expect(response.statusCode).toBe(404);
  });

  it('POST /api/v1/execute should return 403 for unauthorized', async () => {
    engine.registerSkill(createMockSkill({ name: 'blocked-skill', category: 'notification' }));
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/execute',
      payload: {
        skill: 'blocked-skill',
        params: { action: 'send' },
        userId: 'http-user',
        sessionId: 'http-sess-001',
      },
    });
    expect(response.statusCode).toBe(403);
  });

  it('GET /api/v1/audit/logs should return logs', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/audit/logs' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(Array.isArray(body.logs)).toBe(true);
  });

  it('GET /api/v1/skills/:name/schema should return param schema', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/skills/test-skill/schema' });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.paramSchema).toBeDefined();
    expect(body.resultSchema).toBeDefined();
  });

  it('GET /api/v1/skills/:name/schema should return 404 for unknown skill', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/skills/ghost/schema' });
    expect(response.statusCode).toBe(404);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- tests/interfaces/http.test.ts`
Expected: FAIL — modules do not exist

- [ ] **Step 3: Implement `src/interfaces/http/routes.ts`**

```typescript
import type { FastifyInstance } from 'fastify';
import type { Engine } from '../../core/engine.js';

/**
 * Register all API routes on a Fastify instance.
 */
export function registerRoutes(app: FastifyInstance, engine: Engine): void {
  // Health check
  app.get('/api/v1/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // List skills
  app.get('/api/v1/skills', async () => {
    const skills = engine.listSkills();
    return {
      skills: skills.map(s => ({
        name: s.name,
        category: s.category,
        description: s.description,
      })),
    };
  });

  // Get skill schema
  app.get<{ Params: { name: string } }>('/api/v1/skills/:name/schema', async (request, reply) => {
    const { name } = request.params;
    const skill = engine.listSkills().find(s => s.name === name);
    if (!skill) {
      return reply.status(404).send({ error: `Skill "${name}" not found` });
    }
    return { paramSchema: skill.paramSchema, resultSchema: skill.resultSchema };
  });

  // Execute a skill
  app.post<{
    Body: {
      skill: string;
      params: unknown;
      userId: string;
      sessionId: string;
      options?: { timeout?: number; retries?: number };
    };
  }>('/api/v1/execute', async (request, reply) => {
    const { skill, params, userId, sessionId, options } = request.body;

    if (!skill || !userId || !sessionId) {
      return reply.status(400).send({ error: 'Missing required fields: skill, userId, sessionId' });
    }

    try {
      const result = await engine.execute(skill, params, {
        userId,
        sessionId,
        timeout: options?.timeout,
        retries: options?.retries,
      });
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.toLowerCase().includes('unauthorized')) {
        return reply.status(403).send({ error: message });
      }
      if (message.toLowerCase().includes('unknown skill')) {
        return reply.status(404).send({ error: message });
      }
      return reply.status(500).send({ error: message });
    }
  });

  // Query audit logs
  app.get<{
    Querystring: {
      userId?: string;
      skillName?: string;
      result?: string;
    };
  }>('/api/v1/audit/logs', async (request) => {
    const { userId, skillName, result } = request.query;
    const logs = await engine.queryAuditLogs({
      userId,
      skillName,
      result: result as 'success' | 'failure' | 'timeout' | 'unauthorized' | undefined,
    });
    return { logs };
  });

  // Get specific audit log
  app.get<{ Params: { id: string } }>('/api/v1/audit/logs/:id', async (request, reply) => {
    const logs = await engine.queryAuditLogs({});
    const log = logs.find(l => l.id === request.params.id);
    if (!log) {
      return reply.status(404).send({ error: 'Log not found' });
    }
    return log;
  });
}
```

- [ ] **Step 4: Implement `src/interfaces/http/server.ts`**

```typescript
import Fastify from 'fastify';
import pino from 'pino';
import { registerRoutes } from './routes.js';
import type { Engine } from '../../core/engine.js';
import type { AppConfig } from '../../config/schema.js';

const logger = pino({ name: 'agent-hands' });

/**
 * Create and configure the HTTP server.
 */
export async function createServer(engine: Engine, config: AppConfig) {
  const app = Fastify({
    logger: {
      level: 'info',
    },
  });

  registerRoutes(app, engine);

  return app;
}

/**
 * Start the HTTP server.
 */
export async function startServer(engine: Engine, config: AppConfig): Promise<void> {
  const app = await createServer(engine, config);

  const { port, host } = config.server;

  try {
    await app.listen({ port, host });
    logger.info(`Agent Hands server listening on ${host}:${port}`);
  } catch (err) {
    logger.error(err, 'Failed to start server');
    process.exit(1);
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test -- tests/interfaces/http.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 6: Commit**

```bash
git add src/interfaces/http/routes.ts src/interfaces/http/server.ts tests/interfaces/http.test.ts
git commit -m "feat: add HTTP API server with Fastify routes for execute, skills, health, audit"
```

---

### Task 15: CLI Entry Point

**Files:**
- Modify: `src/index.ts`

- [ ] **Step 1: Update `src/index.ts` to include CLI startup**

```typescript
export { Engine } from './core/engine.js';
export { BrowserSkill } from './skills/browser/index.js';
export type { ISkill, SkillResult, SkillCategory, ExecutionContext, AuditAction, ValidationResult, JsonSchema } from './skills/types.js';
export type { AuthPolicy, AuthGrant } from './core/authz.js';
export type { AppConfig } from './config/schema.js';
export { loadConfig } from './config/loader.js';
export { startServer } from './interfaces/http/server.js';

/**
 * CLI entry point — starts the HTTP server.
 */
async function main() {
  const { loadConfig } = await import('./config/loader.js');
  const { Engine } = await import('./core/engine.js');
  const { BrowserSkill } = await import('./skills/browser/index.js');
  const { startServer } = await import('./interfaces/http/server.js');

  const config = loadConfig();
  const engine = new Engine({
    auditLogDir: config.audit.logDir,
    defaultTimeout: config.engine.defaultTimeout,
    defaultRetries: config.engine.defaultRetries,
  });

  // Register built-in skills
  const browserSkill = new BrowserSkill(config.skills.browser);
  engine.registerSkill(browserSkill);

  // Start server
  await startServer(engine, config);
}

// Run if called directly
if (process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js')) {
  main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}
```

- [ ] **Step 2: Verify compilation**

Run: `npm run build`
Expected: Compiles without errors

- [ ] **Step 3: Commit**

```bash
git add src/index.ts
git commit -m "feat: add CLI entry point with config loading and server startup"
```

---

### Task 16: Full Test Suite & Coverage

**Files:**
- All test files already created in Tasks 3–12

- [ ] **Step 1: Run the full test suite**

Run: `npm run test`
Expected: All tests across all modules PASS

- [ ] **Step 2: Run coverage report**

Run: `npm run test:coverage`
Expected: ≥ 80% coverage for lines, functions, branches, statements

- [ ] **Step 3: Fix any coverage gaps if below 80%**

Add additional tests for uncovered branches. Key areas to check:
- Registry `unregister` for non-existent skill
- Router `availableSkills()`
- AuthZ `getGrant()`
- Runner retry delay path
- Redactor with `redactCreditCards: false`
- Engine `queryAuditLogs`

- [ ] **Step 4: Run coverage again to confirm**

Run: `npm run test:coverage`
Expected: All thresholds met (≥ 80%)

- [ ] **Step 5: Commit any additional tests**

```bash
git add tests/
git commit -m "test: ensure ≥80% coverage across all modules"
```

---

### Task 17: README Documentation

**Files:**
- Create: `README.md`

- [ ] **Step 1: Create `README.md`**

```markdown
# Agent Hands 🔧

> Agent 的"手"——可信执行引擎

Agent Hands 让 AI Agent 从"能看"进化到"能操作"。填表、下单、发邮件——Agent 只需说"帮我做"，Agent Hands 完成操作。

核心原则：**可信执行 = 用户授权 + Agent 调用 + 审计日志**

## Quick Start

```bash
# Install dependencies
npm install

# Install Playwright browsers
npx playwright install chromium

# Start the server
npm run dev
```

## Architecture

```
Agent → HTTP/MCP → Router → AuthZ → Runner → Skill → Audit
                                              ├── Browser (Playwright)
                                              ├── REST API
                                              └── Email
```

## HTTP API

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/execute` | Execute a skill |
| GET | `/api/v1/skills` | List available skills |
| GET | `/api/v1/skills/:name/schema` | Get skill parameter schema |
| GET | `/api/v1/audit/logs` | Query audit logs |
| GET | `/api/v1/health` | Health check |

### Execute Example

```bash
curl -X POST http://localhost:3100/api/v1/execute \
  -H "Content-Type: application/json" \
  -d '{
    "skill": "browser",
    "params": {
      "actions": [
        { "type": "navigate", "target": "https://example.com" },
        { "type": "extract", "target": "h1" }
      ]
    },
    "userId": "user-1",
    "sessionId": "session-1"
  }'
```

## Configuration

See `agenthands.config.json` for all options.

## Testing

```bash
npm test           # Run all tests
npm run test:coverage  # Run with coverage report
```

## License

MIT
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README with quick start, architecture, and API docs"
```

---

### Task 18: Final Verification & Integration Test

- [ ] **Step 1: Run full test suite one final time**

Run: `npm run test`
Expected: All tests PASS

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: No errors (warnings acceptable)

- [ ] **Step 3: Run build**

Run: `npm run build`
Expected: Compiles cleanly

- [ ] **Step 4: Verify server starts**

Run: `timeout 5 npx tsx src/index.ts || true`
Expected: Server starts listening on port 3100 (may timeout after 5s, that's expected)

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "chore: final verification — all tests pass, build clean"
```

---

## Plan Self-Review

### 1. Spec Coverage

| Spec Section | Task |
|-------------|------|
| §2 Architecture | Tasks 3-10 (all modules) |
| §3 Core Interfaces | Task 2 |
| §4 Authorization | Task 5 |
| §5.1 BrowserSkill | Tasks 11-12 |
| §6 Audit Logging | Tasks 6-8 |
| §7 HTTP API | Task 14 |
| §9 Project Structure | Task 1 |
| §10 Tech Stack | Task 1 |
| §11 Data Flow | Task 10 (Engine) |
| §12 Testing Strategy | Task 16 |
| §13 MVP Scope Phase 1 | All tasks |

Note: MCP Server (§8), RestApiSkill (§5.2), and EmailSkill (§5.3) are Phase 2 and excluded from this plan per spec §13.

### 2. Placeholder Scan

No TBD/TODO/fill-in-later found. All code blocks contain complete implementations.

### 3. Type Consistency

- `ISkill` interface defined in Task 2, used consistently across Tasks 3-12
- `SkillResult`, `ExecutionContext`, `SkillCategory` all defined in `src/skills/types.ts`
- `AuthPolicy`, `AuthGrant` defined in Task 5, used in Task 10
- `AuditLogEntry` defined in Task 7, used in Tasks 8, 10
- `BrowserAction`, `BrowserSkillParams` defined in Task 11, used in Task 12
- `EngineResult` defined in Task 10, returned by HTTP routes in Task 14
- All method signatures (`execute`, `validate`, `check`, `run`, `resolve`) consistent across tasks
