// The browser the tools and the character specs launch: the system Edge by default (the laptop), or the one named by
// K3D_CHANNEL, the same rule as playwright.config.ts: `chrome` for the system Chrome (boss has no Edge), `chromium` for
// Playwright's bundled browser (npx playwright install chromium), any other Playwright channel by name.
export const browserChannel = (): string | undefined => (process.env.K3D_CHANNEL === 'chromium' ? undefined : process.env.K3D_CHANNEL ?? 'msedge');
/** The graphics backend, the same rule as playwright.config.ts: K3D_ANGLE=vulkan where Remote Desktop leaves Direct3D without the GPU. */
export const angleArg = (): string => `--use-angle=${process.env.K3D_ANGLE ?? 'd3d11'}`;
