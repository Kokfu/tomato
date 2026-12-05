// PROTOTYPE ONLY — measurement harness for docs/realism/trees/PLAN.md (branch antigravity/trees-plan).
// Controlled strictly by URL parameter `?treeproto=<mode>`:
//   cards      — alpha-tested leaf cards on High/Medium near trees
//   cards_all  — alpha-tested leaf cards on ALL presets (incl. Low, for Mali-G51 phone measurement)
//   decals     — transparent alpha-blended ground shade discs under every near tree
//   impostors  — alpha-tested crossed-quad impostors in place of 8-tri far tree octahedra
//   cheap      — zero-overdraw package preview (warm/cool crown gradient, irregular lobes, 3D leaf noise,
//                terrain-baked shade patch, vertex-shader wind sway)
// Off by default; never changes the default game when `?treeproto` is absent.
import * as THREE from 'three';

export interface TreeProtoFlags {
  cards: boolean;
  cardsAll: boolean;
  decals: boolean;
  impostors: boolean;
  cheap: boolean;
}

const NONE: TreeProtoFlags = Object.freeze({ cards: false, cardsAll: false, decals: false, impostors: false, cheap: false });
let cached: TreeProtoFlags | null = null;

export function treeProto(): TreeProtoFlags {
  if (cached) return cached;
  try {
    const raw = new URLSearchParams(globalThis.location?.search ?? '').get('treeproto') ?? '';
    if (!raw) return (cached = NONE);
    const set = new Set(raw.split(',').map((s) => s.trim().toLowerCase()));
    cached = Object.freeze({
      cards: set.has('cards') || set.has('cards_all'),
      cardsAll: set.has('cards_all'),
      decals: set.has('decals'),
      impostors: set.has('impostors'),
      cheap: set.has('cheap'),
    });
  } catch {
    cached = NONE;
  }
  return cached;
}

/** Deterministic PRNG for prototype geometry & canvas sprites. */
function rng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/** Procedural 128x128 alpha-tested feathery leaf-cluster sprite (for `cards`). */
export function makeLeafCardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 128);
  const r = rng(4217);
  // Radial spray of small oval leaflets leaving ~40% open sky holes
  for (let i = 0; i < 68; i++) {
    const ang = r() * Math.PI * 2;
    const dist = Math.sqrt(r()) * 48;
    const x = 64 + Math.cos(ang) * dist;
    const y = 64 + Math.sin(ang) * dist;
    const rw = 5 + r() * 7;
    const rh = 3 + r() * 4;
    const shade = 165 + Math.floor(r() * 80);
    g.save();
    g.translate(x, y);
    g.rotate(ang + (r() - 0.5) * 0.8);
    g.fillStyle = `rgb(${Math.round(shade * 0.92)},${shade},${Math.round(shade * 0.84)})`;
    g.beginPath();
    g.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural 64x64 soft radial ground shade disc (for `decals`). */
export function makeShadeDecalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  grad.addColorStop(0, 'rgba(12, 22, 18, 0.44)');
  grad.addColorStop(0.55, 'rgba(14, 24, 20, 0.28)');
  grad.addColorStop(0.85, 'rgba(16, 26, 22, 0.08)');
  grad.addColorStop(1, 'rgba(16, 26, 22, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural 128x128 alpha-tested far-tree silhouette sprite (for `impostors`). */
export function makeImpostorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 128);
  // Subtle trunk stub at bottom
  g.fillStyle = '#5a4a38';
  g.fillRect(60, 82, 8, 44);
  // Irregular clumpy foliage silhouette
  const r = rng(9001);
  const clumps: [number, number, number][] = [
    [64, 48, 28], [40, 56, 22], [88, 56, 22], [50, 32, 20], [78, 34, 20], [32, 68, 16], [96, 66, 16],
  ];
  for (const [cx, cy, rad] of clumps) {
    for (let k = 0; k < 18; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, sr = 6 + r() * 9;
      const topness = 1 - Math.max(0, Math.min(1, (y - 16) / 76));
      const cr = Math.round(110 + topness * 120);
      const cg = Math.round(130 + topness * 115);
      const cb = Math.round(115 + topness * 75);
      g.fillStyle = `rgb(${cr},${cg},${cb})`;
      g.beginPath();
      g.arc(x, y, sr, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Build a cluster of alpha-tested leaf cards (with valid normals, UVs, and vertical colour tint). */
export function buildLeafCardCrown(rain: boolean): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const r = rng(rain ? 1337 : 2771);
  const count = rain ? 16 : 12;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const baseCorners: [number, number, number, number, number][] = [
    [-0.5, -0.5, 0, 0, 0],
    [0.5, -0.5, 0, 1, 0],
    [0.5, 0.5, 0, 1, 1],
    [-0.5, 0.5, 0, 0, 1],
  ];
  for (let i = 0; i < count; i++) {
    let cx: number, cy: number, cz: number, sx: number, sy: number;
    if (rain) {
      const a = (i / count) * Math.PI * 2 + (r() - 0.5) * 0.35;
      const rad = i < 4 ? 0.15 + r() * 0.25 : 0.45 + r() * 0.48;
      cx = Math.cos(a) * rad;
      cz = Math.sin(a) * rad;
      cy = 0.76 + (r() - 0.3) * 0.18 + (i < 4 ? 0.08 : 0);
      sx = 0.72 + r() * 0.28;
      sy = 0.26 + r() * 0.14;
      e.set((r() - 0.5) * 0.9, a + (r() - 0.5) * 0.8, (r() - 0.5) * 0.6);
    } else {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = 0.28 + r() * 0.42;
      cx = Math.sin(phi) * Math.cos(theta) * rad;
      cy = Math.cos(phi) * rad * 0.72;
      cz = Math.sin(phi) * Math.sin(theta) * rad;
      sx = 0.95 + r() * 0.4;
      sy = 0.8 + r() * 0.35;
      e.set((r() - 0.5) * 1.4, theta + (r() - 0.5) * 0.8, (r() - 0.5) * 0.8);
    }
    q.setFromEuler(e);
    const base = pos.length / 3;
    const t = rain ? THREE.MathUtils.clamp((cy - 0.68) / 0.3, 0, 1) : THREE.MathUtils.clamp((cy + 0.65) / 1.35, 0, 1);
    // Warm sunlit top -> cool darker blue-green underside
    const cr = 0.48 + 0.58 * t;
    const cg = 0.56 + 0.48 * t;
    const cb = 0.60 + 0.26 * t;
    for (const [lx, ly, lz, u0, v0] of baseCorners) {
      v.set(lx * sx, ly * sy, lz).applyQuaternion(q).add(new THREE.Vector3(cx, cy, cz));
      pos.push(v.x, v.y, v.z);
      // Soft upward-biased dome normal so cards never render black from below
      n.set(v.x, (rain ? v.y - 0.5 : v.y + 0.4) * 1.2 + 0.55, v.z).normalize();
      nor.push(n.x, n.y, n.z);
      col.push(cr, cg, cb);
      uv.push(u0, v0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Unit horizontal quad for a ground shade decal (facing +Y with valid normals & UVs). */
export function buildShadeDecalGeo(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  return g;
}

/** Noise-displaced irregular crown + warm-to-cool blue-green vertex colour gradient (for `cheap`). */
export function applyCheapCrownStyle(
  g: THREE.BufferGeometry,
  lo: number,
  hi: number,
  displaceAmp: number,
): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // Position-hashed displacement so shared vertices move identically (no cracks)
    const n1 = Math.sin(v.x * 5.1 + v.y * 7.3 + v.z * 4.7) * Math.cos(v.x * 3.7 - v.z * 6.1);
    const n2 = Math.sin(v.x * 11.3 - v.y * 8.9 + v.z * 9.7);
    const d = 1 + displaceAmp * (0.65 * n1 + 0.35 * n2);
    v.multiplyScalar(d);
    p.setXYZ(i, v.x, v.y, v.z);
    const t = THREE.MathUtils.clamp((v.y - lo) / (hi - lo), 0, 1);
    // Warm sunlit chartreuse top (1.08, 1.08, 0.84) -> cool deep blue-green underside (0.40, 0.52, 0.56)
    c[i * 3] = 0.40 + 0.68 * t;
    c[i * 3 + 1] = 0.52 + 0.56 * t;
    c[i * 3 + 2] = 0.56 + 0.28 * t;
  }
  p.needsUpdate = true;
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
