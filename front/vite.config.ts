import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolveApiTarget } from './server/config.ts';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    cacheDir: env.DEV_CACHE_DIR ?? 'node_modules/.vite',
    build: { sourcemap: false },
    server: {
      host: '127.0.0.1',
      allowedHosts: ['frontend'],
      proxy: {
        '^/api(?:/|$)': {
          target: resolveApiTarget(env.API_PROXY_TARGET),
          changeOrigin: true,
        },
      },
    },
    preview: { host: '127.0.0.1' },
  };
});
