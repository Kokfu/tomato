// Street fix round 2, the trees package (flag `trees`, docs/FLAGS.md; notes: docs/realism/street-fix/trees/NOTES.md).
// Built from Antigravity's plan (branch antigravity/trees-plan, docs/realism/trees/PLAN.md), not from its prototype:
//  A. colour: a warm sunlit top over a cooler, darker underside baked into every crown, and a wider spread of leaf
//     colours from tree to tree (VegetationBuilder.ts `leafColour`);
//  B. silhouette: crowns of separate, uneven lobes. The rain tree is a cap, three clumps round it and seven on the
//     rim, flat underneath, with sky between two pairs of them; the round-headed tree has two shapes (a broad one and a taller one) of six and seven coarse lobes;
//  D. wood: a flared, darker root base on every trunk and five crooked limbs under a rain tree's pads;
//  and the royal palm (Roystonea regia) of Kuching's avenues: a stout pale stem, a green crownshaft, a full head.
// Every shape is opaque geometry: no texture, no alpha test, nothing new to draw on the Low preset (trees are baked
// into one mesh per chunk there). Crown vertices are welded (a lobe of 20 triangles has 12 vertices, not 60), and a
// rain tree's clump is a dome of 50 triangles, not a ball of 80.
// Leaf cards (flag `leaves`, leaves.ts): with it, the round and rain crowns are a core shrunk to LEAF_CORE plus
// alpha-tested cards on every clump, in the same geometry (attributes `uv` and `leaf`); everything else is as above.
//
// Unit frames (the same as the kit this replaces, so measure() in VegetationBuilder.ts is unchanged):
//   round crown   x, z scaled by the crown radius, y by its vertical radius; reaches about 0.8 above the centre, 0.55 below
//   rain tree     x, z scaled by the canopy radius, y by the tree's height (wood and crown share the frame)
//   trunk, palm   y scaled by the stem's height; fronds scaled evenly by their length
import * as THREE from 'three';
import { getFlags } from '../flags.ts';
import { LEAF_CELLS, LEAF_CORE, LEAF_TILE_REPEAT, leavesEnabled, palmFrondsEnabled, rng } from './leaves.ts';
import { RAIN_BEND, RAIN_CLUMP, RAIN_SHAPES, bentGeometry, rainSphere, rainVaryEnabled } from './rainShapes.ts';

let override: boolean | null = null;
/** Explicit override (tests, tools). Pass null to follow the URL again. */
export function setTrees(v: boolean | null): void { override = v; }
export function treesEnabled(): boolean { return override !== null ? override : getFlags().trees; }

export interface TreeKit {
  trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry; crownTall: THREE.BufferGeometry;
  palmTrunk: THREE.BufferGeometry; fronds: THREE.BufferGeometry;
  rainWood: THREE.BufferGeometry; rainCrown: THREE.BufferGeometry;
  royalTrunk: THREE.BufferGeometry; royalFronds: THREE.BufferGeometry;
  /** Rain tree shapes (rainShapes.ts), for the Low bake: shape k's wood and crown, built when first asked for. */
  rainShape?: (k: number) => { wood: THREE.BufferGeometry; crown: THREE.BufferGeometry };
}

/**
 * Leaf tint of a crown's vertex colours: sunlit top (a little yellow) and shaded underside (darker, cooler, still
 * green). The tint multiplies linear light: 0.5 is only a quarter darker to the eye, and a low sun lights an underside
 * whose normal was turned up (MIN_UP) in full, so the underside's tint is a third of the top's, not a half.
 */
const WARM = [1.04, 1.04, 0.8], COOL = [0.26, 0.37, 0.31];
/** No stored crown normal points lower than this: an underside keeps some of the sun, as light through leaves does. */
const MIN_UP = 0.3;

/** A shape's vertices; `uv` and `leaf` only on a leaf crown (leaves.ts: atlas place, and pivot / card flag; here the
 * pivot itself, in the geometry the offset to it). */
interface Part { pos: number[]; nor: number[]; col: number[]; idx: number[]; uv?: number[]; leaf?: number[]; lobe?: number[] }
const part = (): Part => ({ pos: [], nor: [], col: [], idx: [] });
function build(parts: Part[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], uv: number[] = [], leaf: number[] = [];
  const cards = parts.some((p) => p.leaf);
  for (const p of parts) {
    const base = pos.length / 3; pos.push(...p.pos); nor.push(...p.nor); col.push(...p.col); for (const i of p.idx) idx.push(base + i);
    if (!cards) continue;
    // (`leaf` is stored as the offset from the vertex to its pivot: small numbers, which the Low bake can hold in half
    // floats; a part without cards keeps still: its pivot is the vertex itself, offset 0)
    if (p.leaf) {
      uv.push(...p.uv!);
      for (let i = 0; i < p.pos.length / 3; i++) leaf.push(p.leaf[i * 4] - p.pos[i * 3], p.leaf[i * 4 + 1] - p.pos[i * 3 + 1], p.leaf[i * 4 + 2] - p.pos[i * 3 + 2], p.leaf[i * 4 + 3]);
    } else for (let i = 0; i < p.pos.length; i += 3) { uv.push(0, 0); leaf.push(0, 0, 0, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (cards) { g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 4)); }
  // (which lobe each vertex belongs to, -1 none: only the rain tree's shapes ask, and it is taken off again)
  if (parts.some((p) => p.lobe)) g.userData.lobe = parts.flatMap((p) => p.lobe ?? new Array<number>(p.pos.length / 3).fill(-1));
  g.setIndex(idx);
  return g;
}

/** The corners and faces of an icosahedron subdivided `detail` times, welded: 12 corners / 20 faces, or 42 / 80. */
function ball(detail: number): { dirs: number[][]; faces: number[] } {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), seen = new Map<string, number>();
  const dirs: number[][] = [], faces: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let k = seen.get(key);
    if (k === undefined) { k = dirs.length; seen.set(key, k); dirs.push([x, y, z]); }
    faces.push(k);
  }
  g.dispose();
  return { dirs, faces };
}
/**
 * A clump of foliage seen from the street: a dome over a shallow underside (27 corners, 50 faces), for crowns whose
 * lobes are flat underneath. Most of an icosphere's lower half would be spent where nobody sees it.
 */
function domeBall(): { dirs: number[][]; faces: number[] } {
  const dirs: number[][] = [[0, 1, 0]], faces: number[] = [], ring = (n: number, elev: number, turn: number) => {
    for (let i = 0; i < n; i++) { const a = (i / n + turn) * Math.PI * 2; dirs.push([Math.cos(a) * Math.cos(elev), Math.sin(elev), Math.sin(a) * Math.cos(elev)]); }
  };
  ring(5, 0.87, 0); ring(10, 0.21, 0); ring(10, -0.35, 0.05);
  dirs.push([0, -0.6, 0]);
  const r1 = (i: number) => 1 + (i % 5), r2 = (j: number) => 6 + (j % 10), r3 = (j: number) => 16 + (j % 10);
  const tri = (a: number, b: number, c: number) => {
    // wound to face outwards, whichever way it was listed
    const [ax, ay, az] = dirs[a], [bx, by, bz] = dirs[b], [cx, cy, cz] = dirs[c];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (nx * (ax + bx + cx) + ny * (ay + by + cy + 0.3) + nz * (az + bz + cz) >= 0) faces.push(a, b, c); else faces.push(a, c, b);
  };
  for (let i = 0; i < 5; i++) {
    tri(0, r1(i), r1(i + 1));
    tri(r1(i), r2(2 * i), r2(2 * i + 1)); tri(r1(i), r2(2 * i + 1), r1(i + 1)); tri(r1(i + 1), r2(2 * i + 1), r2(2 * i + 2));
  }
  for (let j = 0; j < 10; j++) { tri(r2(j), r3(j), r2(j + 1)); tri(r2(j + 1), r3(j), r3(j + 1)); tri(26, r3(j), r3(j + 1)); }
  return { dirs, faces };
}
/** A smooth number in [-1, 1] of a direction: the same corner always moves the same way. */
const wobble = (x: number, y: number, z: number, seed: number): number =>
  0.6 * Math.sin(x * 3.1 + seed * 1.7) * Math.cos(y * 2.7 + seed * 2.3) + 0.4 * Math.sin(z * 3.7 + x * 1.9 + seed * 0.9);
const mix3 = (a: number[], b: number[], t: number): number[] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (t: number): number => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/** One lobe of a crown: centre, radius, vertical squash, and how many times its icosahedron is subdivided. */
type Lobe = [x: number, y: number, z: number, r: number, sy: number];
interface CrownSpec {
  lobes: Lobe[]; detail: number;
  /** How far a corner is pushed in or out, as a share of the radius. */
  rough: number;
  /** The dome the whole crown is lit as: normals point away from (0, cy, 0), heights divided by `flat`. */
  cy: number; flat: number;
  /** Share of each lobe's own normal in the stored normal (0: one smooth dome, as before; more: each lobe reads). */
  own: number;
  /** Heights of the crown's underside and top for the colour gradient, and the share the whole crown has in it. */
  lo: number; hi: number; whole: number;
  /** How much of a lobe's lower half is kept (1: a ball; less: a clump with a flatter base, as foliage hangs). */
  under: number;
  /**
   * Coarse lobes (20 triangles) take the plain gradient only: straight in height, which a triangle carries exactly.
   * An eased gradient or a shade of the lobe's own breaks at every edge, and the crown reads as cut facets.
   */
  plain?: boolean;
  /** Lobes are domes with a shallow underside (domeBall, 50 triangles) instead of whole balls; `detail` is not used. */
  domes?: boolean;
  /** How far a lobe may lean from upright, radians (0.5 without it). */
  lean?: number;
  /** Leaf cards (leaves.ts): the core is shrunk to LEAF_CORE and each clump carries cards. */
  cards?: CardSpec;
}
/** Leaf cards on a crown's clumps (unit frame of the crown). */
interface CardSpec {
  /** Cards on a clump of radius r: round(r x perR), at least 2. */
  perR: number;
  /** Card centres stand this share of the clump's radius from its centre; the card's half width is `half` of it. */
  place: number; half: number;
  /** Physical height of a unit of y over a unit of x (the frame is scaled unevenly): cards stay about square. */
  aspect: number;
  /** The atlas cells to draw from, and how often the core's tile repeats per unit of the frame. */
  cells: readonly (readonly [number, number])[]; tile: number;
  /** Lowest card direction (y of a unit vector; -1: all round), and a seed. */
  low: number; seed: number;
}
function crownOf(s: CrownSpec): THREE.BufferGeometry {
  const { dirs, faces } = s.domes ? domeBall() : ball(s.detail), out = part(), n = new THREE.Vector3(), d = new THREE.Vector3();
  const cs = s.cards, core = cs ? LEAF_CORE : 1;
  /** Colour and stored normal (r, g, b, nx, ny, nz) of a crown point (x, y, z) whose own direction in its clump is (dx, dy, dz). */
  const shadeAt = (x: number, y: number, z: number, dx: number, dy: number, dz: number, sy: number, away: number, lx: number, lz: number, card: boolean) => {
    d.set(x, (y - s.cy) / s.flat, z).normalize();
    n.set(dx, dy / sy, dz).normalize().multiplyScalar(s.own).addScaledVector(d, 1 - s.own).normalize();
    if (n.y < MIN_UP) { n.y = MIN_UP; n.normalize(); }
    const raw = s.whole * ((y - s.lo) / (s.hi - s.lo)) + (1 - s.whole) * (dy * 0.5 + 0.5);
    const t = s.plain ? Math.max(0, Math.min(1, raw)) : smooth(raw);
    const inner = !s.plain && away > 0.05 ? Math.max(0, -(dx * lx + dz * lz) / away) * Math.min(1, away / 0.5) : 0;
    // (a card's texel is a little darker than 1 on average: its colour is lifted a little)
    const c = mix3(COOL, WARM, t), shade = (1 - 0.16 * inner) * (card ? 1.02 : 1);
    return [c[0] * shade, c[1] * shade, c[2] * shade, n.x, n.y, n.z];
  };
  if (cs) { out.uv = []; out.leaf = []; out.lobe = []; }
  s.lobes.forEach(([lx, ly, lz, r0, sy], k) => {
    const r = r0 * core;
    const base = out.pos.length / 3, away = Math.hypot(lx, lz);
    // each lobe is turned its own way (a yaw and a lean), or every lobe would show the same six-sided outline
    const yaw = k * 2.1 + lx * 2.1 + lz, lean = (s.lean ?? 0.5) * Math.sin(k * 1.3 + 0.7), cyw = Math.cos(yaw), syw = Math.sin(yaw), cl = Math.cos(lean), sl = Math.sin(lean);
    for (const [ux, uy, uz] of dirs) {
      const ty = uy * cl - uz * sl, tz = uy * sl + uz * cl, dx = ux * cyw + tz * syw, dy = ty, dz = tz * cyw - ux * syw;
      const f = 1 + s.rough * wobble(dx, dy, dz, k * 2.39 + r0 * 7);
      const x = lx + dx * r * f, y = ly + dy * r * sy * f * (dy < 0 ? s.under : 1), z = lz + dz * r * f;
      out.pos.push(x, y, z);
      // lit as part of one dome, with enough of the lobe's own roundness to tell the lobes apart; sunlit above, cool
      // below, within the lobe and over the whole crown; darker where a lobe faces the stem
      // (a core vertex is shaded where it stands once grown back, so the core keeps the crown's gradient: shaded
      // where it stands shrunk, it read cooler and darker than the crown without cards, near and far)
      const c = shadeAt(lx + (x - lx) / core, ly + (y - ly) / core, lz + (z - lz) / core, dx, dy, dz, sy, away, lx, lz, false);
      out.nor.push(c[3], c[4], c[5]);
      out.col.push(c[0], c[1], c[2]);
      // (the core grows back to the crown's size far away, where the cards are gone)
      // (far away the core grows back about its clump's centre to the clump of the kit without cards)
      // The core shows the atlas's tile of leaves with dark gaps (leaves.ts), laid on from above and repeated
      if (cs) {
        out.uv!.push(x * cs.tile + k * 0.37, z * cs.tile + y * 0.5 * cs.tile);
        out.leaf!.push(lx, ly, lz, -(1 / core - 1));
      }
    }
    for (const i of faces) out.idx.push(base + i);
    if (cs) { addCards(out, cs, lx, ly, lz, r0, sy, k, away, shadeAt); while (out.lobe!.length < out.pos.length / 3) out.lobe!.push(k); }
  });
  return build([out]);
}

/**
 * The cards of one clump (centre lx, ly, lz, radius r, squash sy): spread over the clump's surface (a golden spiral,
 * jittered, from the top down to `low`), each turned its own way about the outward direction so that at the clump's
 * edge some face the viewer and carry the outline past the core, as a crown's outer leaves do.
 */
function addCards(out: Part, cs: CardSpec, lx: number, ly: number, lz: number, r: number, sy: number, k: number, away: number,
  shadeAt: (x: number, y: number, z: number, dx: number, dy: number, dz: number, sy: number, away: number, lx: number, lz: number, card: boolean) => number[]): void {
  const rand = rng(cs.seed * 977 + k * 131), count = Math.max(2, Math.round(r * cs.perR)), half = r * cs.half;
  const m = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), tmp = new THREE.Vector3();
  // two fifths of the cards stand round the clump's rim, tipped to face down and out: the rim is the clump's outline
  // from the side and from below; the rest are spread over the clump from the top down to `low`
  const rim = Math.ceil(count * 0.4);
  for (let i = 0; i < count; i++) {
    // direction from the clump's centre, jittered
    const onRim = i < rim, f = onRim ? 0 : (i - rim + 0.5 + (rand() - 0.5) * 0.6) / (count - rim);
    const dy = onRim ? -0.3 + 0.45 * rand() : 1 - f * (1 - cs.low), ring = Math.sqrt(Math.max(0, 1 - dy * dy));
    const az = onRim ? ((i + 0.3 * rand()) / rim) * Math.PI * 2 + k : i * 2.39996 + rand() * 0.8 + k;
    const dx = Math.cos(az) * ring, dz = Math.sin(az) * ring;
    const cx = lx + dx * r * cs.place, cy = ly + dy * r * sy * cs.place, cz = lz + dz * r * cs.place;
    // the card's plane: about the outward direction (a rim card's tipped down), tipped a random way by up to about 50 degrees
    m.set(dx + (rand() - 0.5) * 1.3, (onRim ? -0.7 : dy * 0.8) + (rand() - 0.5) * 1.3, dz + (rand() - 0.5) * 1.3).normalize();
    tmp.set(Math.abs(m.y) < 0.9 ? 0 : 1, Math.abs(m.y) < 0.9 ? 1 : 0, 0);
    u.crossVectors(tmp, m).normalize(); v.crossVectors(m, u);
    const spin = rand() * Math.PI * 2, cu = Math.cos(spin), su = Math.sin(spin);
    tmp.copy(u).multiplyScalar(cu).addScaledVector(v, su); v.copy(v).multiplyScalar(cu).addScaledVector(u, -su); u.copy(tmp);
    const cell = cs.cells[Math.floor(rand() * cs.cells.length)], base = out.pos.length / 3;
    // every corner takes the crown's normal at the card's centre: a card is lit as the crown is there, not as a flat plane
    const nc = shadeAt(cx, cy, cz, dx, dy, dz, sy, away, lx, lz, true);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      // (y is shortened by the frame's aspect so the card is square in metres)
      const x = cx + (u.x * a + v.x * b) * half, y = cy + (u.y * a + v.y * b) * half * cs.aspect, z = cz + (u.z * a + v.z * b) * half;
      // the corner's own direction in the clump, for the colour and the normal
      const ox = x - lx, oy = (y - ly) / Math.max(sy, 1e-3), oz = z - lz, ol = Math.hypot(ox, oy, oz) || 1;
      const c = shadeAt(x, y, z, ox / ol, oy / ol, oz / ol, sy, away, lx, lz, true);
      out.nor.push(nc[3], nc[4], nc[5]);
      out.pos.push(x, y, z);
      out.col.push(c[0], c[1], c[2]);
      out.uv!.push(cell[0] + (a + 1) * 0.25, cell[1] + (b + 1) * 0.25);
      out.leaf!.push(cx, cy, cz, 1);
    }
    out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/**
 * A tube along a path (rings joined edge to edge, open at both ends). `tone(i)`: the colour of ring i.
 * Rings stay untwisted: each one's frame is the one before it, turned into the new direction.
 */
function tube(path: number[][], radii: number[], sides: number, tone: (i: number) => number[]): Part {
  const out = part(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < path.length; i++) {
    a.fromArray(path[Math.max(0, i - 1)]); b.fromArray(path[Math.min(path.length - 1, i + 1)]);
    t.subVectors(b, a).normalize();
    if (i === 0) { u.set(1, 0, 0).addScaledVector(t, -t.x); if (u.lengthSq() < 0.01) u.set(0, 0, 1).addScaledVector(t, -t.z); }
    else u.addScaledVector(t, -u.dot(t));
    u.normalize(); v.crossVectors(t, u);
    const c = tone(i);
    for (let j = 0; j < sides; j++) {
      const ang = (j / sides) * Math.PI * 2, cx = Math.cos(ang), sx = Math.sin(ang);
      const nx = u.x * cx + v.x * sx, ny = u.y * cx + v.y * sx, nz = u.z * cx + v.z * sx;
      out.pos.push(path[i][0] + nx * radii[i], path[i][1] + ny * radii[i], path[i][2] + nz * radii[i]);
      out.nor.push(nx, ny, nz); out.col.push(c[0], c[1], c[2]);
    }
    if (i > 0) for (let j = 0; j < sides; j++) {
      const p0 = (i - 1) * sides + j, p1 = (i - 1) * sides + ((j + 1) % sides), q0 = i * sides + j, q1 = i * sides + ((j + 1) % sides);
      out.idx.push(p0, p1, q0, p1, q1, q0);
    }
  }
  return out;
}
const grey = (k: number): number[] => [k, k, k];

/** A frond with a rib: three vertices across, the two edges hanging `hang` of the half width below the rib (a feather). */
function foldedFrond(azimuth: number, segs: number, shape: (t: number) => [number, number], width: (t: number) => number, at: number[], tone: (t: number) => number[], hang: number, feather = false): Part {
  const out = part(); if (feather) { out.uv = []; out.leaf = []; }
  const ca = Math.cos(azimuth), sa = Math.sin(azimuth);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, [o, up] = shape(t), [o2, up2] = shape(Math.min(1, t + 0.02)), [o1, up1] = shape(Math.max(0, t - 0.02));
    const dl = Math.hypot(o2 - o1, up2 - up1) || 1, dO = (o2 - o1) / dl, dU = (up2 - up1) / dl, w = width(t) / 2, c = tone(t);
    for (const side of [-1, 0, 1]) {
      out.pos.push(at[0] + ca * o - sa * w * side, at[1] + up - Math.abs(side) * w * hang, at[2] + sa * o + ca * w * side);
      // the rib's normal faces up along the frond; each half leans outwards
      let nx = -dU * ca - sa * side * hang, ny = dO, nz = -dU * sa + ca * side * hang;
      if (ny < 0.2) ny = 0.2;
      const l = Math.hypot(nx, ny, nz);
      out.nor.push(nx / l, ny / l, nz / l);
      const k = side === 0 ? 1 : 0.86;
      out.col.push(c[0] * k, c[1] * k, c[2] * k);
      // (round 4 `palmfronds`: where on the frond, for its leaflets, and the rib beside it: leaves.ts)
      if (feather) { out.uv!.push(t, side); out.leaf!.push(at[0] + ca * o, at[1] + up, at[2] + sa * o, 2); }
    }
    if (i > 0) { const k = (i - 1) * 3; out.idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); }
  }
  return out;
}

/** A bent strip from the stem outwards (a palm frond): `shape(t)` gives [out, up] at t = 0..1, `width(t)` its width. */
function frond(azimuth: number, segs: number, shape: (t: number) => [number, number], width: (t: number) => number, at: number[], tone: (t: number) => number[], hang = 0): Part {
  if (hang > 0) return foldedFrond(azimuth, segs, shape, width, at, tone, hang);
  const out = part(), ca = Math.cos(azimuth), sa = Math.sin(azimuth);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, [o, up] = shape(t), [o2, up2] = shape(Math.min(1, t + 0.02)), [o1, up1] = shape(Math.max(0, t - 0.02));
    // normal: across the strip is (-sa, 0, ca); along it is (ca * do, dup, sa * do); the normal is their cross product, facing up
    const dl = Math.hypot(o2 - o1, up2 - up1) || 1, dO = (o2 - o1) / dl, dU = (up2 - up1) / dl;
    let nx = -dU * ca, ny = dO, nz = -dU * sa;
    if (ny < 0.15) { ny = 0.15; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; }
    const w = width(t) / 2, c = tone(t);
    for (const side of [-1, 1]) {
      out.pos.push(at[0] + ca * o - sa * w * side, at[1] + up, at[2] + sa * o + ca * w * side);
      out.nor.push(nx, ny, nz); out.col.push(c[0], c[1], c[2]);
    }
    if (i > 0) { const k = (i - 1) * 2; out.idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return out;
}

const kits = new Map<string, TreeKit>();
/** The shared tree shapes of the `trees` flag (built once; with leaf cards when `leaves` is on). */
export function treeKit(): TreeKit {
  const leaves = leavesEnabled(), vary = rainVaryEnabled(), feather = palmFrondsEnabled(), key = `${leaves},${vary},${feather}`, known = kits.get(key);
  if (known) return known;
  // Leaf cards (leaves.ts): about twenty on a round crown, five to seven on each of a rain tree's eleven clumps
  const roundCards: CardSpec | undefined = leaves ? { perR: 7, place: 0.84, half: 0.48, aspect: 0.8, cells: LEAF_CELLS.round, tile: LEAF_TILE_REPEAT.round, low: -0.5, seed: 1 } : undefined;
  const rainCards: CardSpec | undefined = leaves ? { perR: 18, place: 0.84, half: 0.45, aspect: 0.6, cells: LEAF_CELLS.rain, tile: LEAF_TILE_REPEAT.rain, low: -0.85, seed: 2 } : undefined;
  // --- the round-headed tree: a core, a cap and lobes that stand out from them, so the outline is uneven ---
  // (A lobe stands a quarter of its radius out of the core, no more: further out and the crown reads as separate
  // crystals, each a plain icosahedron. The normals are almost the dome's alone, so the lobes show in the outline
  // and in the colour, not as facets. The gradient's foot is below the crown's own: the Low preset has no light from
  // below, and a round crown's underside at the full underside tint was a near-black patch there.)
  const round: CrownSpec = { lobes: [], detail: 0, rough: 0.08, cy: -0.55, flat: 0.8, own: 0, lo: -0.8, hi: 0.9, whole: 1, under: 0.9, plain: true };
  const crown = crownOf({ ...round, cards: roundCards, lobes: [
    [0, -0.04, 0, 0.9, 0.72], [0.1, 0.4, -0.06, 0.6, 0.74], [0.64, -0.1, 0.2, 0.56, 0.72],
    [-0.42, -0.04, 0.56, 0.58, 0.74], [-0.58, -0.14, -0.4, 0.54, 0.7], [0.26, -0.16, -0.64, 0.5, 0.7],
  ] });
  const crownTall = crownOf({ ...round, cards: roundCards && { ...roundCards, seed: 3 }, lobes: [
    [0, -0.14, 0, 0.78, 0.84], [-0.06, 0.3, 0.08, 0.6, 0.86], [0.1, 0.56, -0.08, 0.4, 0.86], [0.52, -0.12, -0.22, 0.48, 0.8],
    [-0.5, 0, -0.26, 0.48, 0.78], [0.18, -0.24, 0.54, 0.5, 0.76], [-0.36, -0.28, 0.44, 0.42, 0.72],
  ] });
  // --- trunk: a root flare at the foot (darker: the ground's shade), then the stem ---
  const rootTone = (i: number) => grey([0.55, 0.82, 1, 1][i]);
  // (the most numerous shape in the city: five sides, a flare and a stem, 20 triangles)
  const trunk = build([tube([[0, 0, 0], [0, 0.08, 0], [0, 1, 0]], [0.4, 0.24, 0.14], 5, (i) => grey([0.55, 0.9, 1][i]))]);
  const palmTrunk = build([tube([[0, 0, 0], [0, 0.04, 0], [0.03, 0.5, 0.02], [0, 1, 0]], [0.24, 0.16, 0.125, 0.09], 5, rootTone)]);
  // --- coconut palm: the fronds of the kit before (eight that arch and droop, five that stand up), shaded by height ---
  const leafTone = (lo: number, hi: number) => (t: number) => mix3([0.62, 0.7, 0.66], [1.06, 1.06, 0.86], smooth(lo + (hi - lo) * t));
  const cocoParts: Part[] = [];
  // Round 4 (`palmfronds`): twelve feathers, folded along the rib, wider than the strips (a third of it is air): eight
  // that arch and hang, each a little different, four that stand up. A bare stalk at the foot of each.
  const plume = (t: number) => 0.05 + 0.43 * Math.sin(Math.min(1, Math.max(0, t - 0.06) * 2.6) * Math.PI * 0.5) * (1 - 0.72 * Math.max(0, t - 0.35) / 0.65);
  for (let i = 0; feather && i < 12; i++) {
    const upper = i >= 8, j = Math.sin(i * 7.3 + 1), a = upper ? ((i - 8) / 4) * Math.PI * 2 + 0.55 + j * 0.25 : (i / 8) * Math.PI * 2 + j * 0.2;
    const len = upper ? 0.72 : 0.97 + 0.07 * j, rise = upper ? 0.75 : 0.36 + 0.12 * j, fall = upper ? 0.3 : 0.66 + 0.2 * Math.cos(i * 4.7);
    cocoParts.push(foldedFrond(a, upper ? 2 : 3, (t) => [len * Math.sin(t * 1.45) / Math.sin(1.45), rise * Math.sin(t * 2.2) - fall * t * t], plume, [0, 0, 0], upper ? leafTone(0.5, 1) : leafTone(0.9, 0.2), 0.55, true));
  }
  for (let i = 0; !feather && i < 13; i++) {
    const upper = i >= 8, a = upper ? ((i - 8) / 5) * Math.PI * 2 + 0.4 : (i / 8) * Math.PI * 2 + (i % 2) * 0.2;
    cocoParts.push(frond(a, 4, upper ? (t) => [t * 0.62, 0.62 * Math.sin(t * 1.9) - 0.12 * t * t] : (t) => [t, 0.28 * Math.sin(t * 2.4) - 0.5 * t * t],
      (t) => 0.36 * (1 - t * 0.75), [0, 0, 0], upper ? leafTone(0.55, 1) : leafTone(1, 0.1)));
  }
  const fronds = build(cocoParts);
  // --- rain tree (Samanea saman): a short thick bole, five crooked limbs, an umbrella of eleven clumps ---
  // The crown: a cap, three clumps round it and seven lower ones on the rim. Neighbours run into each other except
  // at two places on the rim, where the sky shows; the rim clumps stand at uneven distances, so the outline is ragged.
  const pads: Lobe[] = [
    [0.02, 0.87, 0.02, 0.5, 0.29],
    [0.42, 0.83, 0.23, 0.4, 0.35], [-0.39, 0.84, 0.29, 0.39, 0.36], [-0.06, 0.83, -0.48, 0.4, 0.34],
    [0.8, 0.775, 0.0, 0.33, 0.4], [0.5, 0.77, 0.58, 0.34, 0.38], [-0.1, 0.78, 0.8, 0.32, 0.4], [-0.7, 0.765, 0.33, 0.35, 0.38],
    [-0.74, 0.78, -0.28, 0.3, 0.4], [-0.16, 0.77, -0.82, 0.34, 0.38], [0.5, 0.775, -0.6, 0.33, 0.4],
  ];
  const rainCrown = crownOf({ lobes: pads, detail: 1, domes: true, lean: 0.22, rough: 0.1, cy: 0.42, flat: 0.5, own: 0.22, lo: 0.7, hi: 1.0, whole: 0.55, under: 0.7, cards: rainCards });
  const barkTone = (i: number) => grey([0.6, 0.86, 1, 1, 1][i]);
  const wood: Part[] = [tube([[0, 0, 0], [0, 0.03, 0], [0, 0.1, 0], [0.01, 0.36, -0.01]], [0.105, 0.07, 0.058, 0.046], 6, barkTone)];
  // each limb leaves the fork, kinks, and ends under a rim pad (the fifth goes up into the middle)
  const reach: [Lobe, number][] = [[pads[4], 0.07], [pads[6], -0.06], [pads[8], 0.08], [pads[9], -0.07], [pads[2], 0.05]];
  reach.forEach(([[px, py, pz], kink], i) => {
    // (the tip ends inside its clump, above the clump's underside: seen from below no limb ends in open air)
    const y0 = 0.3 + 0.025 * (i % 3), ex = px * 0.87, ez = pz * 0.87, ey = py + 0.012;
    // the elbow: halfway out, lifted, pushed sideways
    const mx = ex * 0.42 - ez * kink * 1.6, mz = ez * 0.42 + ex * kink * 1.6, my = y0 + (ey - y0) * 0.7;
    wood.push(tube([[0, y0, 0], [mx, my, mz], [ex, ey, ez]], [0.034, 0.022, 0.009], 4, () => grey(1)));
  });
  if (vary) {
    // round 4: a side branch from the nearest limb's elbow to each clump that no limb ends in; it goes with its clump
    const elbow = (i: number): number[] => { const [[px, , pz], kink] = reach[i], y0 = 0.3 + 0.025 * (i % 3); return [px * 0.87 * 0.42 - pz * 0.87 * kink * 1.6, y0 + (reach[i][0][1] + 0.012 - y0) * 0.7, pz * 0.87 * 0.42 + px * 0.87 * kink * 1.6]; };
    for (const [pad, limb] of [[5, 1], [7, 4], [10, 3], [3, 3]]) {
      const [px, py, pz] = pads[pad], t = tube([elbow(limb), [px * 0.85, py + 0.01, pz * 0.85]], [0.017, 0.007], 4, () => grey(1));
      t.lobe = new Array<number>(t.pos.length / 3).fill(pad);
      wood.push(t);
    }
  }
  const rainWood = build(wood);
  // --- royal palm: a stout pale stem, swollen below the middle; a smooth green crownshaft; a full, drooping head ---
  const royalTrunk = build([tube([[0, 0, 0], [0, 0.035, 0], [0, 0.34, 0], [0, 0.72, 0], [0, 1, 0]], [0.37, 0.29, 0.32, 0.26, 0.2], 6, (i) => grey([0.6, 0.88, 1, 1, 1.04][i]))]);
  const SHAFT = 0.4, shaftGreen = [1.25, 1.42, 0.86];
  const royal: Part[] = [tube([[0, 0, 0], [0, SHAFT * 0.5, 0], [0, SHAFT, 0]], [0.066, 0.072, 0.04], 5, () => shaftGreen)];
  for (let i = 0; feather && i < 16; i++) {
    // round 4 (`palmfronds`): sixteen feathers of four pieces for seventeen strips of five. (twenty looked no fuller and
    // cost High 6 to 9 % of a frame's graphics time on the avenues: feathers overlap, and each pixel is tested)
    const tier = i < 7 ? 0 : i < 13 ? 1 : 2, a = (i * 2.399963) % (Math.PI * 2), j = Math.sin(i * 5.1);
    const rise = [0.2, 0.52, 0.8][tier] + 0.06 * j, droop = [1.0, 0.62, 0.2][tier] + 0.1 * j, len = [1, 0.97, 0.7][tier];
    royal.push(foldedFrond(a, 4, (t) => [len * Math.sin(t * 1.5) * 0.98, rise * Math.sin(t * 2.3) - droop * t * t], (t) => plume(t) * 0.95,
      [0, SHAFT, 0], tier === 0 ? leafTone(0.9, 0.05) : tier === 1 ? leafTone(1, 0.3) : leafTone(0.7, 1), 0.6, true));
  }
  for (let i = 0; !feather && i < 17; i++) {
    // three tiers: eight that droop below the crownshaft's top, six that arch, three that stand
    const tier = i < 8 ? 0 : i < 14 ? 1 : 2, a = (i * 2.399963) % (Math.PI * 2);
    const rise = [0.16, 0.5, 0.8][tier], droop = [1.0, 0.62, 0.2][tier], len = [1, 0.95, 0.66][tier];
    royal.push(frond(a, 5, (t) => [len * Math.sin(t * 1.5) * 0.98, rise * Math.sin(t * 2.3) - droop * t * t], (t) => 0.27 * Math.sin(Math.min(1, t * 2.2 + 0.1) * Math.PI * 0.5) * (1 - t * 0.55),
      [0, SHAFT, 0], tier === 0 ? leafTone(0.9, 0.05) : tier === 1 ? leafTone(1, 0.3) : leafTone(0.7, 1), 0.75));
  }
  const royalFronds = build(royal);
  const kit: TreeKit = { trunk, crown, crownTall, palmTrunk, fronds, rainWood, rainCrown, royalTrunk, royalFronds };
  if (vary) {
    // the wood is drawn with the crowns' ambient-occlusion material, which reads `leaf`: it carries it, at rest
    const nw = rainWood.getAttribute('position').count, lobe = rainCrown.userData.lobe as number[];
    rainWood.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(nw * 2), 2));
    rainWood.setAttribute('leaf', new THREE.Float32BufferAttribute(new Float32Array(nw * 4), 4));
    rainWood.setAttribute('k3rain', new THREE.Float32BufferAttribute((rainWood.userData.lobe as number[]).map((l) => RAIN_CLUMP[l] ?? RAIN_BEND), 1));
    rainCrown.setAttribute('k3rain', new THREE.Float32BufferAttribute(lobe.map((l) => RAIN_CLUMP[l] ?? RAIN_BEND), 1));
    rainSphere(rainWood); rainSphere(rainCrown);
    const bent: { wood: THREE.BufferGeometry; crown: THREE.BufferGeometry }[] = new Array(RAIN_SHAPES);
    kit.rainShape = (k) => (bent[k] ??= { wood: bentGeometry(rainWood, k), crown: bentGeometry(rainCrown, k) });
  }
  for (const g of [crown, crownTall, rainCrown, rainWood]) delete g.userData.lobe;
  kits.set(key, kit);
  return kit;
}
/** Height of the royal palm's crownshaft and head above the stem's top, in frond lengths. */
export const ROYAL_HEAD = 0.75;
