import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  timeout: 75_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: process.env.ZYPHRATE_TEST_WEB || 'http://127.0.0.1:3000',
    colorScheme: 'dark',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  reporter: 'list',
});
