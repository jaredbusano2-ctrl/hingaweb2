import { defineConfig, devices } from '@playwright/test';

// E2E runs against `vite preview` (production build) and the LOCAL Supabase stack.
export default defineConfig({
  testDir: './e2e',
  // Stops the run if a reused server's build (dist/) holds the demo content (e2e/global-setup.js).
  globalSetup: './e2e/global-setup.js',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
  },
  // Specs that add rows run on 'desktop' only; every other project skips them.
  // The iPhone projects use Playwright's own WebKit, which is newer than the Safari on most
  // iPhones: a layout bug that only older iOS Safari versions have can still pass here.
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'iphone-se', use: { ...devices['iPhone SE'] } }, // WebKit, 320 px
    { name: 'iphone-se-3', use: { ...devices['iPhone SE (3rd gen)'] } }, // WebKit, 375 px
    { name: 'iphone-14', use: { ...devices['iPhone 14'] } }, // WebKit, 390 px
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    // The e2e and performance checks expect the placeholders, never the demo content. A value
    // already in the environment beats .env.local, so this build has no demo content whatever
    // .env.local says (2026-12-13, after a run on a demo build failed the suggestions spec).
    env: { VITE_DEMO_CONTENT: 'false' },
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
