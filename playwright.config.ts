import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 15_000,
  use: { baseURL: 'http://localhost:5199' },
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run dev -w web -- --port 5199 --strictPort',
    url: 'http://localhost:5199',
    env: { SAMPLE: '1', OFFICER_KEY: 'browser-test' },
  },
});
