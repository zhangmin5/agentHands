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

# Start the HTTP server
npm run dev

# Or start as MCP server
npx tsx src/index.ts --mcp
```

## Architecture

```
Agent → HTTP/MCP → Router → AuthZ → Runner → Skill → Audit
                                              ├── Browser (Playwright)
                                              ├── REST API (fetch)
                                              └── Email (nodemailer)
```

### Core Modules

| Module | Responsibility |
|--------|---------------|
| **Router** | Maps skill name + params to skill instance |
| **AuthZ Guard** | Category-based pre-authorization |
| **Skill Runner** | Execution with timeout + retry |
| **Skill Registry** | Plugin registration & lookup |
| **Audit Logger** | Full audit trail with sensitive data redaction |

### Built-in Skills

| Skill | Category | Description |
|-------|----------|-------------|
| **BrowserSkill** | `browser` | Playwright-based browser automation |
| **RestApiSkill** | `api` | REST API caller with auth management |
| **EmailSkill** | `notification` | Email sending via SMTP |

## HTTP API

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/execute` | Execute a skill |
| GET | `/api/v1/skills` | List available skills |
| GET | `/api/v1/skills/:name/schema` | Get skill parameter schema |
| GET | `/api/v1/audit/logs` | Query audit logs |
| GET | `/api/v1/audit/logs/:id` | Get specific audit log |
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

### REST API Example

```bash
curl -X POST http://localhost:3100/api/v1/execute \
  -H "Content-Type: application/json" \
  -d '{
    "skill": "rest-api",
    "params": {
      "requests": [
        {
          "method": "POST",
          "url": "https://api.example.com/data",
          "body": { "name": "Alice" },
          "auth": { "type": "bearer", "token": "your-token" }
        }
      ]
    },
    "userId": "user-1",
    "sessionId": "session-1"
  }'
```

## MCP Integration

Agent Hands can run as an MCP Server. Each skill is exposed as an MCP Tool:

```bash
# Start as MCP server
npx tsx src/index.ts --mcp
```

Tools registered:
- `browser_execute` — Execute browser automation actions
- `rest-api_execute` — Execute REST API requests
- `email_execute` — Send emails
- `list_skills` — List all available skills

## Browser Actions

| Action | Description | Target |
|--------|-------------|--------|
| `navigate` | Open URL | URL string |
| `click` | Click element | CSS selector |
| `type` | Type text into input | CSS selector |
| `select` | Select dropdown option | CSS selector |
| `submit` | Submit form | CSS selector |
| `screenshot` | Capture page | (unused) |
| `waitFor` | Wait for element | CSS selector |
| `extract` | Extract text/attribute | CSS selector |

## REST API Auth Types

| Type | Config | Description |
|------|--------|-------------|
| `bearer` | `{ type: "bearer", token: "..." }` | Bearer token auth |
| `apikey` | `{ type: "apikey", headerName: "X-Key", keyValue: "..." }` | API key in header |
| `basic` | `{ type: "basic", username: "...", password: "..." }` | Basic auth |

## Authorization

Authorization uses category-based pre-authorization. Users are granted access to skill categories:

```json
{
  "userId": "user-1",
  "grants": [
    { "category": "browser", "allowed": true },
    { "category": "notification", "allowed": false }
  ]
}
```

## Audit Logging

Every operation is logged with:
- Who executed it (userId, sessionId)
- What was done (skillName, action, target)
- When (timestamps, duration)
- Result (success/failure/timeout/unauthorized)
- Sensitive data is automatically redacted (passwords, tokens, credit cards)

## Configuration

See `agenthands.config.json`:

```json
{
  "server": { "port": 3100, "host": "127.0.0.1" },
  "audit": { "logDir": "./audit-logs" },
  "engine": { "defaultTimeout": 60000, "defaultRetries": 2 },
  "skills": {
    "browser": { "headless": true, "defaultTimeout": 30000 }
  }
}
```

## Testing

```bash
npm test               # Run all tests (119 tests)
npm run test:watch     # Watch mode
npm run test:coverage  # Coverage report
npm run lint           # Lint check
npm run build          # TypeScript build
```

## Project Structure

```
src/
├── core/              # Engine, Router, AuthZ, Runner, Registry
├── skills/            # Skill plugins
│   ├── types.ts       # ISkill interface & core types
│   ├── browser/       # Playwright-based browser skill
│   ├── rest-api/      # REST API caller skill
│   └── email/         # Email sending skill
├── audit/             # Audit logging, redaction, JSONL store
├── interfaces/
│   ├── http/          # Fastify HTTP API
│   └── mcp/           # MCP Server adapter
├── config/            # Zod schema + loader
└── index.ts           # Entry point (HTTP/MCP/CLI)
```

## Roadmap

- [x] **Phase 1**: Core engine + BrowserSkill + HTTP API + Audit
- [x] **Phase 2**: RestApiSkill + EmailSkill + MCP Server adapter
- [ ] **Phase 3**: Custom Skill SDK + Dashboard + Multi-user sessions + Rate limiting

## License

MIT
