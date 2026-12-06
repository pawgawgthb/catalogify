import Fastify from 'fastify';
import staticFiles from '@fastify/static';
import httpProxy from '@fastify/http-proxy';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveApiTarget } from './config.ts';

interface AppOptions {
  apiTarget: string;
  distDir?: string;
  logger?: boolean;
}
export async function createServer({
  apiTarget,
  distDir = fileURLToPath(new URL('../dist/', import.meta.url)),
  logger = true,
}: AppOptions) {
  const app = Fastify({ logger, bodyLimit: 20 * 1024 * 1024 });
  app.get('/healthz', async () => ({ status: 'ok' }));
  // Preserve the Symfony route prefix, status, payload, cookies and Authorization header.
  await app.register(httpProxy, {
    upstream: resolveApiTarget(apiTarget),
    prefix: '/api',
    rewritePrefix: '/api',
  });
  await app.register(staticFiles, {
    root: resolve(distDir),
    cacheControl: false,
    setHeaders(response, filename) {
      response.header('X-Content-Type-Options', 'nosniff');
      response.header(
        'Cache-Control',
        filename.includes(`${sep}assets${sep}`)
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      );
    },
  });
  app.setNotFoundHandler((request, reply) => {
    const pathname = new URL(request.url, 'http://frontend').pathname;
    if (
      (request.method === 'GET' || request.method === 'HEAD') &&
      !extname(pathname) &&
      !/^\/api(?:\/|$)/.test(pathname) &&
      request.headers.accept?.includes('text/html')
    ) {
      return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
    }
    return reply.code(404).send({ error: 'Not Found' });
  });
  return app;
}
