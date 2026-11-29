// P1: the first module the chunk worker evaluates, before any builder module. Several modules read the page's feature
// flags (`src/flags.ts`, from `location.search`) when they are first evaluated (for example `src/v5/geo.ts`), and a
// worker's own `location` is the worker script's address. The main thread passes its `location.search` as the worker's
// name (`k3d-chunks?...`), and this module puts it where `getFlags` looks for it.
const name = (self as unknown as { name?: string }).name ?? '';
const rest = name.startsWith('k3d-chunks') ? name.slice('k3d-chunks'.length) : '';
// '!': the page runs in an automated browser (navigator.webdriver), which some modules read (a frozen game date)
const automated = rest.startsWith('!');
const search = automated ? rest.slice(1) : rest;
if (automated) try { Object.defineProperty(self.navigator, 'webdriver', { value: true, configurable: true }); } catch { /* left as is */ }
try {
  Object.defineProperty(globalThis, 'location', { value: { search, href: `worker:${search}`, host: '', hostname: '', pathname: '' }, configurable: true });
} catch { /* left as the worker's own location: every flag then reads as on */ }

export const WORKER_SEARCH = search;
