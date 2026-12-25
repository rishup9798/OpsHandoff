import { defineConfig } from '@playwright/test';

// Own ports and database, so it never touches your development data.
const API = 'http://localhost:5055';
const WEB = 'http://localhost:5174';

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: WEB,
    screenshot: 'only-on-failure',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: [
    {
      command: 'node scripts/reset-test-db.js && node server.js',
      cwd: '../server',
      url: `${API}/api/health`,
      env: {
        PORT: '5055',
        MONGO_URI: process.env.E2E_MONGO_URI || 'mongodb://127.0.0.1:27017/opshandoff_e2e_test',
        JWT_SECRET: 'e2e-only-secret',
        CLIENT_URL: WEB,
      },
    },
    {
      // --bypass-lock lets this run while your own `npm run client` is open.
      command: 'node node_modules/vite/bin/vite.js --port 5174 --strictPort --bypass-lock',
      cwd: '../client',
      url: WEB,
      env: { VITE_API_URL: `${API}/api` },
    },
  ],
});
