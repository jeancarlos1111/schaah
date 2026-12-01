import { defineConfig, devices } from '@playwright/test';
import path from 'path';

const RUTA_DB_E2E = path.resolve(__dirname, 'prisma/e2e.db');
const E2E_PORT = Number(process.env.E2E_PORT || 3942);
const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;
const SLOW_MO_MS = Number(process.env.E2E_SLOW_MO || 0);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: SLOW_MO_MS > 0 ? 180_000 : 45_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: E2E_BASE_URL,
    trace: 'on',
    video: {
      mode: 'on',
      size: { width: 1280, height: 720 },
    },
    screenshot: 'on',
    viewport: { width: 1280, height: 720 },
    headless: true,
    launchOptions: {
      slowMo: SLOW_MO_MS,
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: './node_modules/.bin/tsx e2e/start-e2e-server.ts',
    url: `${E2E_BASE_URL}/health`,
    reuseExistingServer: false,
    timeout: 45_000,
    env: {
      ...process.env,
      PORT: String(E2E_PORT),
      DATABASE_URL: `file:${RUTA_DB_E2E}`,
      NODE_ENV: 'test',
    },
  },
});
