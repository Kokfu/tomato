// N3-M3: which lights the shaders get this frame (see nightRain.ts). The fixed lights (lamps, lit shops, festoon
// strings) are gathered twice a second from the chunk meshes that carry them; headlights are handed in by the host
// every frame. The slots go to the lights nearest a point ten metres ahead of the camera. A light about to lose its
// slot has already faded to nothing (its weight falls to 0 as its distance reaches the first one left out), so lights
// never pop on or off as the player moves.
import * as THREE from 'three';
import { LIGHT_KIND, LIGHT_STRIDE, LOW_LIGHTS, NL, NL_MAX, syncShaderLights } from './nightRain.ts';

/** Colour and strength by kind (multiplied by the darkness of the hour). */
const KIND_LIGHT: Record<number, { col: [number, number, number]; ground: number }> = {
  [LIGHT_KIND.lamp]: { col: [1.0, 0.7, 0.42], ground: 0 },
  [LIGHT_KIND.shop]: { col: [1.0, 0.84, 0.62], ground: 0.8 },
  [LIGHT_KIND.festoon]: { col: [1.0, 0.86, 0.58], ground: 0 },
};
const HEAD = { col: [1.0, 0.95, 0.86] as const, range: 26, cone: 0.8 };
/** Fixed lights farther than this from the camera are not considered. */
const REACH = 90;
/** Metres over which a light fades out as it nears the first light left without a slot. */
const FADE = 8;

export class NightLights {
  /** Headlights for this frame, set by the host: x, y, z, heading, priority (1 = the player's car) per vehicle. */
  readonly heads: number[] = [];
  /** Slots in use at most (Low: fewer). */
  max = NL_MAX;
  /** Strength by kind (lamp, shop, festoon) and of a headlight. */
  readonly gain = { [LIGHT_KIND.lamp]: 6, [LIGHT_KIND.shop]: 3.6, [LIGHT_KIND.festoon]: 2.4, head: 16 } as Record<number | 'head', number>;
  /** Headlight slots at most (the player's car first). */
  maxHeads = 2;
  private root: THREE.Object3D;
  /** Gathered fixed lights: x, y, z, range, strength, kind. */
  private cand = new Float32Array(LIGHT_STRIDE * 512);
  private n = 0;
  private gatherIn = 0;
  private empty = false;
  private readonly cam = new THREE.Vector3();
  private readonly fwd = new THREE.Vector3();
  /** Indices of the best fixed lights, nearest first, and their scores (one more than the slots: the first left out). */
  private best: number[] = [];
  private bestS: number[] = [];
  private headS: number[] = [];
  private headOrder: number[] = [];

  /** `root`: the group whose children (chunk groups) hold meshes with `userData.lights`. */
  constructor(root: THREE.Object3D) {
    this.root = root;
  }

  /** Count of fixed lights gathered (tests). */
  get gathered(): number { return this.n; }

  /** Lit slots by kind this frame (tests): fixed lights by `LIGHT_KIND`, and headlights. */
  get lit(): { total: number; heads: number; lamps: number; shops: number; festoons: number } {
    const out = { total: 0, heads: 0, lamps: 0, shops: 0, festoons: 0 };
    for (let i = 0; i < NL_MAX && NL.uNLPos.value[i].w > 0; i++) {
      out.total++;
      if (NL.uNLDir.value[i].w > -1.5) out.heads++;
      else {
        const p = NL.uNLPos.value[i], k = this.kindAt(p.x, p.z);
        if (k === LIGHT_KIND.shop) out.shops++; else if (k === LIGHT_KIND.festoon) out.festoons++; else out.lamps++;
      }
    }
    return out;
  }

  private kindAt(x: number, z: number): number {
    for (let i = 0; i < this.n; i++) if (this.cand[i * LIGHT_STRIDE] === Math.fround(x) && this.cand[i * LIGHT_STRIDE + 2] === Math.fround(z)) return this.cand[i * LIGHT_STRIDE + 5];
    return -1;
  }

  setLow(low: boolean): void {
    this.max = low ? LOW_LIGHTS : NL_MAX;
    this.maxHeads = low ? 1 : 2;
    // (merge, diagnostic: `?nlfix=` fixed and `?nlheads=` headlight slots on Low, to measure what each costs the phone)
    if (low) {
      const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
      const fix = q?.get('nlfix'), heads = q?.get('nlheads');
      if (heads !== null && heads !== undefined) this.maxHeads = Math.max(0, Math.min(2, +heads || 0));
      if (fix !== null && fix !== undefined) this.max = this.maxHeads + Math.max(0, Math.min(NL_MAX - 2, +fix || 0));
    }
  }

  /** `dark`: darkness of the hour 0..1 (no rain share). */
  update(dt: number, camera: THREE.Camera, dark: number): void {
    const pos = NL.uNLPos.value, col = NL.uNLCol.value, dir = NL.uNLDir.value;
    if (dark < 0.02) {
      if (!this.empty) { for (const p of pos) p.w = 0; this.empty = true; syncShaderLights(camera.matrixWorldInverse); }
      this.gatherIn = 0;
      return;
    }
    this.empty = false;
    camera.getWorldPosition(this.cam);
    this.gatherIn -= dt;
    if (this.gatherIn <= 0) { this.gatherIn = 0.5; this.gather(); }
    camera.getWorldDirection(this.fwd);
    const fl = Math.hypot(this.fwd.x, this.fwd.z) || 1;
    const fx = this.cam.x + (this.fwd.x / fl) * 10, fz = this.cam.z + (this.fwd.z / fl) * 10;
    let slot = 0;

    // Headlights: the player's car first, then the nearest traffic ahead, each fading out as it nears the first car
    // left without a slot (as the lamps do below), so two cars swapping places never pop.
    const h = this.heads, nh = h.length / 5, hs = this.headS, ho = this.headOrder;
    hs.length = ho.length = 0;
    for (let i = 0; i < nh; i++) {
      const s = h[i * 5 + 4] > 0.5 ? -1 : Math.hypot(h[i * 5] - fx, h[i * 5 + 2] - fz);
      if (s >= 45) continue;
      let j = ho.length;
      while (j > 0 && hs[j - 1] > s) j--;
      ho.splice(j, 0, i);
      hs.splice(j, 0, s);
    }
    const headCut = ho.length > this.maxHeads ? hs[this.maxHeads] : 45;
    for (let k = 0; k < this.maxHeads && k < ho.length; k++) {
      const bi = ho[k], bs = hs[k];
      const x = h[bi * 5], y = h[bi * 5 + 1], z = h[bi * 5 + 2], a = h[bi * 5 + 3], sx = Math.sin(a), sz = Math.cos(a);
      const w = bs < 0 ? 1 : Math.min(1, (headCut - bs) / FADE) * (1 - smooth(30, 45, bs));
      if (w <= 0) continue;
      pos[slot].set(x + sx * 2.1, y + 0.75, z + sz * 2.1, HEAD.range);
      col[slot].set(HEAD.col[0], HEAD.col[1], HEAD.col[2], 0).multiplyScalar(this.gain.head * dark * w);
      col[slot].w = 0;
      dir[slot].set(sx, -0.1, sz, HEAD.cone);
      slot++;
    }

    // Fixed lights: the best `k` by distance from the point ahead, plus the first one left out. (`k` does not depend on
    // how many headlights are in view, so a car coming or going never moves the cut between the lamps.)
    const k = this.max - this.maxHeads, c = this.cand, best = this.best, bestS = this.bestS;
    best.length = bestS.length = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * LIGHT_STRIDE, s = Math.hypot(c[o] - fx, c[o + 2] - fz) - c[o + 3] * 0.25;
      if (best.length > k && s >= bestS[k]) continue;
      let j = best.length;
      while (j > 0 && bestS[j - 1] > s) j--;
      best.splice(j, 0, i);
      bestS.splice(j, 0, s);
      if (best.length > k + 1) { best.pop(); bestS.pop(); }
    }
    // (with fewer lights gathered than slots, the cut is the edge of reach: lights are gathered from farther out than
    // that, so none can enter with a weight above 0)
    const cut = best.length > k ? Math.min(bestS[k], REACH) : REACH;
    for (let j = 0; j < k && j < best.length; j++) {
      const o = best[j] * LIGHT_STRIDE, kind = KIND_LIGHT[c[o + 5]] ?? KIND_LIGHT[LIGHT_KIND.lamp];
      const dc = Math.hypot(c[o] - this.cam.x, c[o + 2] - this.cam.z);
      const w = Math.min(1, (cut - bestS[j]) / FADE) * (1 - smooth(REACH - 25, REACH, dc));
      if (w <= 0) continue;
      pos[slot].set(c[o], c[o + 1], c[o + 2], c[o + 3]);
      col[slot].set(kind.col[0], kind.col[1], kind.col[2], 0).multiplyScalar((this.gain[c[o + 5]] ?? 1) * c[o + 4] * dark * w);
      col[slot].w = kind.ground;
      dir[slot].set(0, 0, 0, -2);
      slot++;
    }
    for (let i = slot; i < NL_MAX; i++) pos[i].w = 0;
    // (merge: the shaders' flat, view-space copy; getWorldPosition above refreshed the camera's matrices)
    syncShaderLights(camera.matrixWorldInverse);
  }

  /** Collect the fixed lights within reach from the chunk meshes (world position = chunk group + local). */
  private gather(): void {
    let n = 0;
    const cx = this.cam.x, cz = this.cam.z;
    for (const g of this.root.children) {
      // (a chunk group sits at its south-west corner; its meshes are in chunk-local metres)
      const gx = g.position.x, gy = g.position.y, gz = g.position.z;
      for (const o of g.children) {
        const L = o.userData.lights as number[] | undefined;
        if (!L) continue;
        for (let i = 0; i + LIGHT_STRIDE <= L.length; i += LIGHT_STRIDE) {
          const x = gx + L[i], z = gz + L[i + 2];
          if (Math.abs(x - cx) > REACH + 30 || Math.abs(z - cz) > REACH + 30) continue;
          if (n * LIGHT_STRIDE + LIGHT_STRIDE > this.cand.length) {
            const more = new Float32Array(this.cand.length * 2);
            more.set(this.cand);
            this.cand = more;
          }
          const q = n * LIGHT_STRIDE;
          this.cand[q] = x; this.cand[q + 1] = gy + L[i + 1]; this.cand[q + 2] = z;
          this.cand[q + 3] = L[i + 3]; this.cand[q + 4] = L[i + 4]; this.cand[q + 5] = L[i + 5];
          n++;
        }
      }
    }
    this.n = n;
  }
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
