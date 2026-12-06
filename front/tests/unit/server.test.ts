import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { createServer } from '../../server/app';
import { resolveApiTarget, serverConfig } from '../../server/config';

let app: FastifyInstance;
let upstream: FastifyInstance;
let root: string;
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'catalogify-server-'));
  await mkdir(join(root, 'assets'));
  await writeFile(
    join(root, 'index.html'),
    '<!doctype html><title>Catalogify fixture</title>',
  );
  await writeFile(
    join(root, 'assets', 'app-hashed.js'),
    'export const ok=true;',
  );
  upstream = Fastify();
  upstream.post('/api/echo', async (request, reply) =>
    reply
      .code(201)
      .header('set-cookie', 'session=test; HttpOnly; SameSite=Lax')
      .send({
        url: request.url,
        authorization: request.headers.authorization,
        cookie: request.headers.cookie,
        body: request.body,
      }),
  );
  upstream.get('/api/private', async (_, reply) =>
    reply.code(401).send({ message: 'JWT Token not found' }),
  );
  upstream.get('/api/missing', async (_, reply) =>
    reply.code(404).send({ error: 'API route missing' }),
  );
  const target = await upstream.listen({ port: 0, host: '127.0.0.1' });
  app = await createServer({ apiTarget: target, distDir: root, logger: false });
  await app.ready();
});
afterAll(async () => {
  await app?.close();
  await upstream?.close();
  if (root) await rm(root, { recursive: true, force: true });
});

describe('Node production HTTP entrypoint', () => {
  it('serves a health endpoint independently of the API', async () => {
    const response = await app.inject('/healthz');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });
  it('serves HTML without long caching and hashes assets immutably', async () => {
    const html = await app.inject('/');
    expect(html.statusCode).toBe(200);
    expect(html.body).toContain('Catalogify fixture');
    expect(html.headers['cache-control']).toBe('no-cache');
    const asset = await app.inject('/assets/app-hashed.js');
    expect(asset.statusCode).toBe(200);
    expect(asset.headers['cache-control']).toContain('immutable');
  });
  it('returns the SPA only for HTML navigation, never for a missing asset', async () => {
    expect(
      (
        await app.inject({
          url: '/catalog/editor',
          headers: { accept: 'text/html' },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          url: '/assets/missing.js',
          headers: { accept: 'text/html' },
        })
      ).statusCode,
    ).toBe(404);
    expect((await app.inject('/server/index.ts')).statusCode).toBe(404);
  });
  it('proxies the unchanged API prefix, query, JSON body, JWT header and cookies', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/echo?record=2',
      headers: {
        authorization: 'Bearer test-token',
        cookie: 'session=request',
      },
      payload: { title: 'Telefon' },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      url: '/api/echo?record=2',
      authorization: 'Bearer test-token',
      cookie: 'session=request',
      body: { title: 'Telefon' },
    });
    expect(response.headers['set-cookie']).toContain('HttpOnly');
  });
  it('preserves Symfony authentication failures and API 404 responses', async () => {
    const unauthorized = await app.inject('/api/private');
    expect(unauthorized.statusCode).toBe(401);
    expect(unauthorized.json()).toEqual({ message: 'JWT Token not found' });
    const missing = await app.inject({
      url: '/api/missing',
      headers: { accept: 'text/html' },
    });
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toEqual({ error: 'API route missing' });
  });
  it('validates runtime configuration without bundling it into the SPA', () => {
    expect(resolveApiTarget('http://nginx:80')).toBe('http://nginx');
    expect(
      serverConfig({ PORT: '3000', API_PROXY_TARGET: 'http://php:80' })
        .apiTarget,
    ).toBe('http://php');
    expect(() => serverConfig({ PORT: 'invalid' })).toThrow();
    expect(() => resolveApiTarget('https://user:secret@example.com')).toThrow();
    expect(() => resolveApiTarget('http://nginx/api')).toThrow();
  });
});
