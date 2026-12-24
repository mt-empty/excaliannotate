import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

// Run it with `mise run frontend:test-browser`, which builds both halves first.
const API = 'http://127.0.0.1:3100';
const APP = 'http://127.0.0.1:4173';

export const DATABASE = fileURLToPath(new URL('./node_modules/.tmp/browser-test.db', import.meta.url));

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'line',
  use: { baseURL: APP, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: [
    {
      command: './target/debug/excaliannotate-backend',
      cwd: '../backend',
      url: `${API}/health`,
      env: { DATABASE_URL: `sqlite://${DATABASE}`, BIND_ADDRESS: new URL(API).host },
    },
    {
      command: 'pnpm preview --host 127.0.0.1 --port 4173 --strictPort',
      url: APP,
      env: { API_PROXY_TARGET: API },
    },
  ],
});
