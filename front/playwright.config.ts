import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 1100 },
  },
  webServer: {
    command: 'npm run dev -- --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    env: { DEV_CACHE_DIR: 'node_modules/.vite-e2e' },
  },
});
