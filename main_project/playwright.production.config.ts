import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Exercise real compiled assets and the PDF worker, without Vite source-module test hooks. */
export default defineConfig({
  ...base,
  testMatch: ['**/electricalEngineering.spec.ts', '**/transcript.spec.ts', '**/systemAudit.spec.ts', '**/catalogAvailability.spec.ts'],
  outputDir: 'test-results-production',
  use: { ...base.use, baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
