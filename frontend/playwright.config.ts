import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests against two real DeenPath instances built from production assets:
 *  - "ai":       Gemini enabled (real API key from .env), live UmmahAPI
 *  - "fallback": Gemini deliberately broken (invalid key) → keyword fallback, live UmmahAPI
 * Run with `npm run test:e2e` (builds the frontend first). Requires network access to UmmahAPI.
 */
const AI = 'http://127.0.0.1:8100'
const FALLBACK = 'http://127.0.0.1:8101'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { trace: 'off', screenshot: 'only-on-failure', locale: 'en-US' },
  projects: [
    { name: 'ai', testMatch: /(journeys|a11y-rtl)\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: AI } },
    { name: 'fallback', testMatch: /fallback\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: FALLBACK } },
  ],
  webServer: [
    { command: './e2e/serve.sh 8100 ai', url: `${AI}/api/health`, timeout: 60_000, reuseExistingServer: false },
    { command: './e2e/serve.sh 8101 fallback', url: `${FALLBACK}/api/health`, timeout: 60_000, reuseExistingServer: false },
  ],
})
