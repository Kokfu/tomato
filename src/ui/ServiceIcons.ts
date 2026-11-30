// E1a: the minimap's icons for places to spend on (src/play/services.ts): a coloured disc with the kind's symbol, drawn
// once per kind and size into a small canvas, then copied (drawImage) wherever a place shows. 2D canvas only.
import { SERVICE_KINDS } from '../play/services.ts';
import type { ServiceGroup } from '../play/services.ts';

const cache = new Map<string, HTMLCanvasElement>();

/** The icon of a kind, `size` device pixels across; `goal`: the place the GPS is heading for (a ring round it). */
export function serviceSprite(group: ServiceGroup, size: number, goal = false): HTMLCanvasElement {
  const px = Math.max(8, Math.round(size));
  const key = `${group}|${px}|${goal ? 1 : 0}`;
  let c = cache.get(key);
  if (c) return c;
  const k = SERVICE_KINDS[group], pad = goal ? Math.round(px * 0.25) : 1, S = px + pad * 2;
  c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, r = px / 2, m = S / 2;
  if (goal) {
    g.beginPath();
    g.arc(m, m, r + pad - 1, 0, Math.PI * 2);
    g.fillStyle = 'rgba(242, 193, 78, 0.55)';
    g.fill();
  }
  g.beginPath();
  g.arc(m, m, r - 0.5, 0, Math.PI * 2);
  g.fillStyle = k.color;
  g.fill();
  g.lineWidth = Math.max(1, px / 12);
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.font = `${Math.round(px * 0.6)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(k.icon, m, m + px * 0.04);
  cache.set(key, c);
  return c;
}
