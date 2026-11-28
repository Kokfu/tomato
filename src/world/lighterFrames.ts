// P2 (PLAN_SOUTH.md), "lighter frames": world-level changes that cost nothing in the picture.
//
// The sky dome was drawn first (renderOrder -10), so its fragment shader (five octaves of cloud noise, the sun glow) ran
// for every pixel of the screen before the city painted over most of them. Its vertices sit on the far plane
// (gl_Position = p.xyww), so drawn after the other opaque surfaces it passes the depth test only where nothing has been
// drawn: the same picture, with the sky shaded only where it is seen (2.9 ms of the phone's frame in tour view 14).
// Transparent surfaces (water, glass, decals, rain) are drawn after every opaque one, the sky included, as before.
// `?skylast=0` draws the sky first again.
import type * as THREE from 'three';

export function skyLastEnabled(): boolean {
  try { return new URLSearchParams(location.search).get('skylast') !== '0'; } catch { return true; }
}

/** After every other opaque draw (three.js sorts opaque draws by renderOrder first). */
export const SKY_LAST_ORDER = 1_000_000;

export function lighterFrames(world: { sky: THREE.Object3D }): void {
  if (skyLastEnabled()) world.sky.renderOrder = SKY_LAST_ORDER;
}
