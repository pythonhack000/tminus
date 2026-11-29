import { defineConfig, devices } from '@playwright/test';

// E2E runs against the production build served by `vite preview` and the LOCAL Supabase stack.
// Prerequisites: `supabase start`, `supabase functions serve --env-file supabase/functions/.env`, `./scripts/seed-local.sh`.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4173/tminus/', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/tminus/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
