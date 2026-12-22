import { defineConfig } from '@playwright/test';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Browser tests run against the Vite dev server with the system Edge (Chromium) and GPU enabled.
// Set K3D_CHANNEL=chromium to use Playwright's bundled browser instead (npx playwright install chromium).
const channel = process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge';
// K3D_ANGLE picks the graphics backend. Over Remote Desktop, Windows may give Direct3D only its software renderer ("Microsoft
// Basic Render Driver"): slow, and tests time out. K3D_ANGLE=vulkan reaches the real GPU there (docs/boss/baseline.md).
const launchOptions = { args: [`--use-angle=${process.env.K3D_ANGLE ?? 'd3d11'}`, '--enable-gpu', '--ignore-gpu-blocklist'] };

// The suite must test the code of this checkout, so it always starts its own server and never reuses a running one
// (a server left over from another worktree was once tested without anyone noticing). Each checkout directory gets its
// own port in 5200-5999, so worktrees can run side by side. If the port is taken the run stops with "is already used";
// set K3D_E2E_PORT to pick another one.
const root = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.K3D_E2E_PORT) || 5200 + (createHash('sha256').update(root.toLowerCase()).digest().readUInt16BE(0) % 800);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e-results.json' }]],
  use: { baseURL: `http://localhost:${PORT}/`, channel, launchOptions, trace: 'off', video: 'off' },
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    // The HMR socket must come back to this server, not to whatever listens on the port in .env (usually 3000).
    env: { PUBLIC_PORT: String(PORT), K3D_FLAGS_DIR: join(tmpdir(), `k3d-e2e-flags-${PORT}`) },
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop-1920', use: { viewport: { width: 1920, height: 1080 } }, testIgnore: /touch|production/ },
    { name: 'laptop-1366', use: { viewport: { width: 1366, height: 768 } }, testMatch: /layout|production/ },
    { name: 'mobile-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, testMatch: /layout|touch/ },
    { name: 'mobile-360', use: { viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, testMatch: /layout|touch/ },
  ],
});
