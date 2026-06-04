/* eslint-disable deprecation/deprecation */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import type { Engine } from '../../core/engine.js';
import type { ISkill } from '../../skills/types.js';

/**
 * Create an MCP Server that wraps the Agent Hands engine.
 * Each registered skill is exposed as an MCP Tool.
 */
export function createMcpServer(engine: Engine): McpServer {
  const server = new McpServer({
    name: 'agent-hands',
    version: '1.0.0',
  });

  // Register each skill as an MCP tool
  const skills = engine.listSkills();
  for (const skill of skills) {
    registerSkillAsTool(server, engine, skill);
  }

  // Register a tool to list all available skills
  server.tool(
    'list_skills',
    'List all available Agent Hands skills',
    {},
    async () => {
      const allSkills = engine.listSkills();
      return {
        content: [{
          type: 'text' as const,
          text: JSON.stringify(allSkills.map(s => ({
            name: s.name,
            category: s.category,
            description: s.description,
          })), null, 2),
        }],
      };
    },
  );

  return server;
}

/**
 * Register a single skill as an MCP tool.
 */
function registerSkillAsTool(server: McpServer, engine: Engine, skill: ISkill): void {
  const inputSchema = {
    params: z.string().describe(`JSON-encoded params for the ${skill.name} skill`),
    userId: z.string().describe('User ID for authorization'),
    sessionId: z.string().describe('Session ID for tracking'),
  };

  server.tool(
    `${skill.name}_execute`,
    skill.description,
    inputSchema,
    async (args: { params: string; userId: string; sessionId: string }) => {
      let parsedParams: unknown;
      try {
        parsedParams = JSON.parse(args.params);
      } catch {
        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify({ error: 'Invalid JSON in params' }),
          }],
          isError: true,
        };
      }

      try {
        const result = await engine.execute(skill.name, parsedParams, {
          userId: args.userId,
          sessionId: args.sessionId,
        });

        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify(result, null, 2),
          }],
        };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify({ error: message }),
          }],
          isError: true,
        };
      }
    },
  );
}

/**
 * Start the MCP server with stdio transport.
 */
export async function startMcpServer(engine: Engine): Promise<void> {
  const server = createMcpServer(engine);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Agent Hands MCP server running on stdio');
}
