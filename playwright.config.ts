import { defineConfig } from '@playwright/test';

const externalBaseURL = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: externalBaseURL ?? 'http://127.0.0.1:8787',
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  ...(externalBaseURL
    ? {}
    : {
        webServer: {
          command: 'npm run start',
          url: 'http://127.0.0.1:8787/api/health',
          reuseExistingServer: true,
          timeout: 30_000,
        },
      }),
});
