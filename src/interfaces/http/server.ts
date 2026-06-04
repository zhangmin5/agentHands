import Fastify from 'fastify';
import { registerRoutes } from './routes.js';
import type { Engine } from '../../core/engine.js';
import type { loadConfig } from '../../config/loader.js';

type ResolvedConfig = ReturnType<typeof loadConfig>;

/**
 * Create and configure the HTTP server.
 */
export async function createServer(engine: Engine, _config: ResolvedConfig) {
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
export async function startServer(engine: Engine, config: ResolvedConfig): Promise<void> {
  const app = await createServer(engine, config);

  const { port, host } = config.server;

  try {
    await app.listen({ port, host });
    console.log(`Agent Hands server listening on ${host}:${port}`);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}
