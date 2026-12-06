export function resolveApiTarget(value = 'http://127.0.0.1:8080'): string {
  const target = new URL(value);
  if (
    !['http:', 'https:'].includes(target.protocol) ||
    target.username ||
    target.password ||
    target.pathname !== '/' ||
    target.search ||
    target.hash
  ) {
    throw new Error(
      'API_PROXY_TARGET must be an HTTP(S) origin without credentials or a path',
    );
  }
  return target.origin;
}
export function serverConfig(env: NodeJS.ProcessEnv = process.env) {
  const port = Number(env.PORT ?? '3000');
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be between 1 and 65535');
  return {
    host: env.HOST ?? '0.0.0.0',
    port,
    apiTarget: resolveApiTarget(env.API_PROXY_TARGET),
  };
}
