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
