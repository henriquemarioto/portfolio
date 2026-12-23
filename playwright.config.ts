import { defineConfig, devices } from '@playwright/test';

const PORT = 3210;
const STUB = 'http://127.0.0.1:3211';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } }
  ],
  webServer: [
    { command: 'node e2e/resend-stub.mjs', url: STUB, reuseExistingServer: false },
    {
      command: `npm run start -- -p ${PORT}`,
      url: `http://127.0.0.1:${PORT}`,
      reuseExistingServer: false,
      env: {
        RESEND_BASE_URL: STUB,
        RESEND_API_KEY: 're_test',
        CONTACT_TO_EMAIL: 'inbox@example.com',
        CONTACT_FROM_EMAIL: 'Portfolio <site@example.com>'
      }
    }
  ]
});
