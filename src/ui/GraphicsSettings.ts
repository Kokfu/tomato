// Graphics presets. They only change rendering cost - never geography or collision rules.
export type QualityName = 'low' | 'medium' | 'high';

export interface Quality {
  name: QualityName;
  /** Chunk radius rendered with full detail. */
  highRadius: number;
  /** Chunk radius rendered with simplified detail (beyond highRadius). */
  lowRadius: number;
  /** Upper bound for devicePixelRatio. */
  maxPixelRatio: number;
  /** Shadow map size (0 = shadows off). */
  shadowMap: number;
  shadowRange: number;
  treeDensity: number;
  groundTex: number;
}

export const QUALITY: Record<QualityName, Quality> = {
  low: { name: 'low', highRadius: 1, lowRadius: 2, maxPixelRatio: 1.25, shadowMap: 0, shadowRange: 0, treeDensity: 0.35, groundTex: 256 },
  medium: { name: 'medium', highRadius: 1, lowRadius: 3, maxPixelRatio: 1.5, shadowMap: 1024, shadowRange: 70, treeDensity: 0.8, groundTex: 512 },
  high: { name: 'high', highRadius: 2, lowRadius: 5, maxPixelRatio: 2, shadowMap: 2048, shadowRange: 110, treeDensity: 1, groundTex: 512 },
};

export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export function defaultQuality(): QualityName {
  let saved: QualityName | null = null;
  try { saved = localStorage.getItem('k3d.quality') as QualityName | null; } catch { /* storage unavailable */ }
  if (saved && QUALITY[saved]) return saved;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  if (isTouchDevice() && small) return 'low';
  return 'medium';
}

export function saveQuality(q: QualityName): void {
  try { localStorage.setItem('k3d.quality', q); } catch { /* storage unavailable */ }
}

/**
 * Phone speed (docs/perf-phone/NOTES.md): on the Low preset the HUD buttons are drawn without the frosted backdrop
 * blur. Each blurred element over the 3D view is one more blur of the moving scene in the compositor, every frame:
 * the five round buttons cost the Mali-G51 phone about 7 ms a frame (A and C, frame mean 24 -> 17 ms). Their fill is
 * 72 % opaque already, so the blur barely shows. `?blur=0` takes it away on every preset, `?blur=1` keeps it on Low.
 */
export function applyHudBlur(q: QualityName): void {
  let flag: string | null = null;
  try { flag = new URLSearchParams(location.search).get('blur'); } catch { /* no location */ }
  document.documentElement.classList.toggle('noblur', flag === '0' || (q === 'low' && flag !== '1'));
}
