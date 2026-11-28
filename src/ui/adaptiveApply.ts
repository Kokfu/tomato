// P3: the adaptive quality controller (AdaptiveQuality.ts) joined to the game: the start-up setting, and the detail
// step applied to the traffic and the walkers. The render scale is applied by main.ts (applyResolution reads
// `adaptive.scale`). Nothing here changes chunk data or collision.
import { AdaptiveQuality, adaptStart } from './AdaptiveQuality.ts';

const STORE = 'k3d.adapt';

/** What the detail step acts on (Life, as far as it is needed). */
type Crowd = { crowd: number } | null | undefined;

/** The controller, switched on or off as the address and the saved setting say; the settings checkbox shows which. */
export function startAdaptive(): AdaptiveQuality {
  const a = new AdaptiveQuality();
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORE); } catch { /* storage unavailable */ }
  a.enabled = adaptStart(location.search, saved, navigator.webdriver === true);
  const force = new URLSearchParams(location.search).get('adaptforce')?.split(',').map(Number);
  if (force && force.every(Number.isFinite)) a.force(force[0] ?? 0, force[1] ?? 0);
  const box = document.getElementById('opt-adaptive') as HTMLInputElement | null;
  if (box) box.checked = a.enabled;
  return a;
}

/** Apply the controller's detail step. */
export function applyDetail(a: AdaptiveQuality, life: Crowd): void {
  if (life) life.crowd = a.detail.crowd;
}

/** The settings checkbox. Off: the chosen preset, exactly. */
export function setAdaptive(a: AdaptiveQuality, on: boolean, life: Crowd): void {
  try { localStorage.setItem(STORE, on ? '1' : '0'); } catch { /* storage unavailable */ }
  a.reset();
  a.enabled = on;
  applyDetail(a, life);
}
