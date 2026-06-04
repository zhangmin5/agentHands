# Agent Hands - Trusted Execution Engine Design

## 1. Vision

Agent Hands 是 Agent 的"手"——一个标准化可信执行引擎。Agent 能看但不能操作，Agent Hands 让 Agent 从"能看"进化到"能操作"：填表、下单、发邮件、操作开发工具。核心原则：**可信执行 = 用户授权 + Agent 调用 + 审计日志**。

## 2. Architecture: Plugin-based Skill Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Agent Hands Engine                     │
│                                                           │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────┐  │
│  │  MCP      │    │  HTTP/WS     │    │  CLI          │  │
│  │  Server   │    │  Server      │    │  Interface    │  │
│  └────┬─────┘    └──────┬───────┘    └──────┬────────┘  │
│       └────────────┬────┴───────────────────┘            │
│                    ▼                                      │
│           ┌────────────────┐                              │
│           │  Router        │  ← 解析请求，匹配 Skill      │
│           └────────┬───────┘                              │
│                    ▼                                      │
│           ┌────────────────┐                              │
│           │  AuthZ Guard   │  ← 分类预授权检查            │
│           └────────┬───────┘                              │
│                    ▼                                      │
│           ┌────────────────┐                              │
│           │  Skill Runner  │  ← 执行 + 超时/重试          │
│           └────────┬───────┘                              │
│                    ▼                                      │
│  ┌─────────────────────────────────────────────┐         │
│  │           Skill Registry (Plugins)           │         │
│  │  ┌──────────┐ ┌─────────┐ ┌──────────┐      │         │
│  │  │ Browser  │ │  REST   │ │  Email   │      │         │
│  │  │ Skill    │ │  Skill  │ │  Skill   │ ...  │         │
│  │  └──────────┘ └─────────┘ └──────────┘      │         │
│  └─────────────────────────────────────────────┘         │
│                    ▼                                      │
│           ┌────────────────┐                              │
│           │  Audit Logger  │  ← 全量操作日志              │
│           └────────────────┘                              │
└─────────────────────────────────────────────────────────┘
```

### Modules

| Module | Responsibility |
|--------|---------------|
| Interface Layer | MCP Server / HTTP API / CLI — three entry points sharing one engine |
| Router | Maps Agent request (skill name + params) to specific Skill |
| AuthZ Guard | Checks category-based pre-authorization; blocks unauthorized ops |
| Skill Runner | Executes Skill with timeout, retry, concurrency control |
| Skill Registry | Plugin registration center, dynamic loading and management |
| Audit Logger | Records full context of every operation (who, when, what, result) |

## 3. Core Interfaces

### 3.1 ISkill — Skill Plugin Interface

```typescript
interface ISkill {
  readonly name: string;                    // e.g. "browser", "email", "rest-api"
  readonly category: SkillCategory;         // e.g. "browser", "api", "notification"
  readonly description: string;             // Human-readable description
  readonly paramSchema: JSONSchema;         // JSON Schema for input validation
  readonly resultSchema: JSONSchema;        // JSON Schema for output validation

  execute(params: unknown, context: ExecutionContext): Promise<SkillResult>;
  validate(params: unknown): ValidationResult;
}
```

### 3.2 ExecutionContext — Execution Context

```typescript
interface ExecutionContext {
  sessionId: string;          // Agent session ID
  userId: string;             // End user ID
  requestId: string;          // Unique request ID (UUID)
  authorizedCategories: SkillCategory[];  // Pre-authorized categories
  timeout: number;            // Max execution time (ms)
  retries: number;            // Max retries
  metadata: Record<string, unknown>;  // Additional context
}
```

### 3.3 SkillResult — Execution Result

```typescript
interface SkillResult {
  success: boolean;
  data?: unknown;             // Skill-specific result data
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
  audit: {
    skillName: string;
    startTime: string;        // ISO 8601
    endTime: string;          // ISO 8601
    actions: AuditAction[];   // Detailed action log
  };
}

interface AuditAction {
  type: string;               // e.g. "click", "type", "api-call", "navigate"
  target: string;             // e.g. URL, element selector, API endpoint
  input?: unknown;            // What was sent
  output?: unknown;           // What was received (redacted if sensitive)
  timestamp: string;          // ISO 8601
}
```

### 3.4 SkillCategory — Authorization Categories

```typescript
type SkillCategory =
  | "browser"       // Browser automation: fill forms, click, navigate
  | "api"           // REST API calls: external service integration
  | "notification"  // Email, Slack, messaging
  | "office"        // Office automation: spreadsheets, documents
  | "devtools"      // Development tools: GitHub, JIRA, CI/CD
  | "file"          // File operations: read, write, upload
  | "custom";       // User-defined categories
```

## 4. Authorization Model: Category-based Pre-authorization

### 4.1 Authorization Policy

```typescript
interface AuthPolicy {
  userId: string;
  grants: AuthGrant[];
  createdAt: string;
  updatedAt: string;
}

interface AuthGrant {
  category: SkillCategory;
  allowed: boolean;
  constraints?: {
    maxAmount?: number;         // e.g. max order amount for e-commerce
    allowedDomains?: string[];  // e.g. only specific websites
    allowedApis?: string[];     // e.g. only specific API endpoints
    timeRestriction?: {         // e.g. only during business hours
      start: string;
      end: string;
      timezone: string;
    };
  };
}
```

### 4.2 Flow

1. User configures AuthPolicy via dashboard or config file
2. Agent sends request → AuthZ Guard checks category against policy
3. Authorized → proceed to execution
4. Unauthorized → return error with reason
5. All checks logged to Audit Logger

## 5. Skill Implementations (MVP)

### 5.1 BrowserSkill

Uses Playwright to automate browser interactions.

```typescript
class BrowserSkill implements ISkill {
  name = "browser";
  category: SkillCategory = "browser";

  // Core operations:
  // - navigate(url: string): Open a URL
  // - click(selector: string): Click an element
  // - type(selector: string, text: string): Type into an input
  // - select(selector: string, value: string): Select from dropdown
  // - screenshot(): Capture current page state
  // - submit(selector: string): Submit a form
  // - waitFor(selector: string, timeout: number): Wait for element
  // - extract(selector: string): Extract text/attribute from element

  // Supports step-by-step execution with state management:
  // Browser session persists across steps in same request
}
```

### 5.2 RestApiSkill

Standard REST API caller with auth management.

```typescript
class RestApiSkill implements ISkill {
  name = "rest-api";
  category: SkillCategory = "api";

  // Core operations:
  // - request(method, url, headers, body): Generic HTTP request
  // - Auth support: Bearer token, API key, OAuth2, Basic auth
  // - Response validation and transformation
  // - Rate limiting awareness
}
```

### 5.3 EmailSkill

Email sending via SMTP or email API.

```typescript
class EmailSkill implements ISkill {
  name = "email";
  category: SkillCategory = "notification";

  // Core operations:
  // - send(to, subject, body, options): Send email
  // - Supports HTML and plain text
  // - Attachment support
  // - Template support (placeholder substitution)
}
```

## 6. Audit Logging

### 6.1 Log Structure

```typescript
interface AuditLog {
  id: string;                  // UUID
  requestId: string;           // Links to ExecutionContext
  sessionId: string;           // Agent session
  userId: string;              // End user
  skillName: string;           // Which skill was used
  category: SkillCategory;     // Authorization category
  action: string;              // Specific action performed
  target: string;              // Target of action
  input: unknown;              // Input (sensitive fields redacted)
  output: unknown;             // Output (sensitive fields redacted)
  result: "success" | "failure" | "timeout" | "unauthorized";
  startTime: string;
  endTime: string;
  duration: number;            // ms
  error?: string;
  metadata: Record<string, unknown>;
}
```

### 6.2 Storage

- Default: JSONL file-based (append-only, rotation by size)
- Pluggable: support external backends (SQLite, PostgreSQL, Elasticsearch)
- Sensitive data redaction: passwords, tokens, credit card numbers auto-redacted

## 7. HTTP API Design

### 7.1 Endpoints

```
POST   /api/v1/execute              — Execute a skill
GET    /api/v1/skills               — List available skills
GET    /api/v1/skills/:name/schema  — Get skill parameter schema
GET    /api/v1/audit/logs           — Query audit logs
GET    /api/v1/audit/logs/:id       — Get specific log detail
POST   /api/v1/auth/policy          — Set authorization policy
GET    /api/v1/auth/policy           — Get current authorization policy
GET    /api/v1/health               — Health check
```

### 7.2 Execute Request/Response

```typescript
// POST /api/v1/execute
interface ExecuteRequest {
  skill: string;               // Skill name
  params: unknown;             // Skill-specific parameters
  options?: {
    timeout?: number;          // Override default timeout
    retries?: number;          // Override default retries
    async?: boolean;           // Execute asynchronously
  };
}

interface ExecuteResponse {
  requestId: string;
  status: "completed" | "failed" | "pending";
  result?: SkillResult;
  auditLogId: string;
}
```

## 8. MCP Integration

Agent Hands exposes itself as an MCP Server. Each Skill maps to an MCP Tool:

```typescript
// MCP Tool definition for a BrowserSkill
{
  name: "browser_execute",
  description: "Execute browser automation actions",
  inputSchema: {
    type: "object",
    properties: {
      actions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { enum: ["navigate", "click", "type", "select", "submit", "extract"] },
            target: { type: "string" },
            value: { type: "string" }
          }
        }
      }
    }
  }
}
```

## 9. Project Structure

```
agentHands/
├── src/
│   ├── core/
│   │   ├── engine.ts            # Main Engine class
│   │   ├── router.ts            # Request routing
│   │   ├── authz.ts             # Authorization guard
│   │   ├── runner.ts            # Skill runner with retry/timeout
│   │   └── registry.ts          # Skill plugin registry
│   ├── skills/
│   │   ├── types.ts             # ISkill, SkillResult, etc.
│   │   ├── browser/
│   │   │   ├── index.ts         # BrowserSkill implementation
│   │   │   └── actions.ts       # Browser action types
│   │   ├── rest-api/
│   │   │   └── index.ts         # RestApiSkill implementation
│   │   └── email/
│   │       └── index.ts         # EmailSkill implementation
│   ├── audit/
│   │   ├── logger.ts            # Audit logger
│   │   ├── redactor.ts          # Sensitive data redaction
│   │   └── store.ts             # Log storage (JSONL + pluggable)
│   ├── interfaces/
│   │   ├── http/
│   │   │   ├── server.ts        # HTTP server (Express/Fastify)
│   │   │   └── routes.ts        # API routes
│   │   ├── mcp/
│   │   │   └── server.ts        # MCP Server adapter
│   │   └── cli/
│   │       └── index.ts         # CLI interface
│   ├── config/
│   │   ├── schema.ts            # Configuration schema
│   │   └── loader.ts            # Config file loader
│   └── index.ts                 # Main entry point
├── tests/
│   ├── core/
│   │   ├── engine.test.ts
│   │   ├── router.test.ts
│   │   ├── authz.test.ts
│   │   └── runner.test.ts
│   ├── skills/
│   │   ├── browser.test.ts
│   │   ├── rest-api.test.ts
│   │   └── email.test.ts
│   ├── audit/
│   │   └── logger.test.ts
│   └── fixtures/
│       └── mock-skills.ts       # Mock skills for testing
├── package.json
├── tsconfig.json
├── .eslintrc.json
├── jest.config.ts
└── README.md
```

## 10. Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js 20+ |
| Language | TypeScript 5.x |
| Browser Automation | Playwright |
| HTTP Server | Fastify (fast, schema-based validation) |
| MCP SDK | @modelcontextprotocol/sdk |
| Email | nodemailer |
| Validation | ajv (JSON Schema) |
| Testing | Vitest |
| Logging | pino |
| Config | dotenv + zod validation |

## 11. Data Flow: Complete Request Lifecycle

```
1. Agent calls MCP Tool or HTTP POST /api/v1/execute
2. Router parses skill name + params from request
3. Router looks up Skill in Registry
4. AuthZ Guard checks category against user's AuthPolicy
   ├── Unauthorized → return 403 + log to audit
   └── Authorized → continue
5. Skill Runner calls skill.validate(params)
   ├── Invalid → return 400 + log to audit
   └── Valid → continue
6. Skill Runner calls skill.execute(params, context)
   ├── Timeout → retry if retries remaining, else fail
   ├── Error → retry if retryable, else fail
   └── Success → continue
7. Audit Logger records full execution details
8. Return SkillResult to caller
```

## 12. Testing Strategy

- **Unit tests**: Every core module (router, authz, runner, registry) + each Skill
- **Integration tests**: Full request lifecycle via HTTP API
- **E2E tests**: Browser skill against real web pages (using test fixtures)
- **Audit tests**: Verify every operation produces correct audit log
- **Authorization tests**: Verify unauthorized operations are correctly blocked

Coverage target: ≥ 80% for all modules.

## 13. MVP Scope

Phase 1 (Core + Browser):
- Engine core (router, authz, runner, registry)
- BrowserSkill (Playwright-based)
- HTTP API server
- Audit logger (JSONL)
- CLI interface
- Full test suite

Phase 2 (API + Email + MCP):
- RestApiSkill
- EmailSkill
- MCP Server adapter
- Dashboard (optional)

Phase 3 (Advanced):
- Custom Skill SDK (for users to write their own plugins)
- Advanced audit querying
- Multi-user session management
- Rate limiting
