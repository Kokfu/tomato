// Street fix round 4 (`sarafix`): Saradise as tour views 17 and 18 show it on a phone, pure rules. On a 390 px frame
// 45 % of both views was bare grey carriageway and the ground floor read as white wall with dark openings. So:
//   - paint on the one-way loop roads (district/SaradisePaint.ts draws it into the chunk's road-marking mesh): a white
//     edge line either side, straight one-way arrows, and at every crossing site a yellow-barred speed hump followed by
//     a zebra crossing;
//   - the ground floor (landmarks/saradise.ts): a signboard on every lot's sign band in one of eight paints (no
//     lettering: the only names at Saradise are the OSM points' own boards, which hang over these), the five-foot way
//     in shade (darker back wall and ceiling), lit shopfront glass with a light strip and a display behind it.
// `?sarafix=0` is S3b's Saradise. Needs `saradise`. Notes: docs/realism/street-fix/saradise/NOTES.md.
//
// WHAT IS REAL (OpenStreetMap): the roads, that they are one-way and which way (the order of each way's nodes; flag 8
// in the chunk data), the blocks' outlines. NO LICENSED PHOTOGRAPH of Saradise exists (district/saradise.ts), so where
// each arrow, hump and crossing lies, the edge lines and every board's paint are APPROXIMATE (rule): what a Kuching
// commercial centre of the 2010s has on its internal roads.
import { CHUNK_SIZE } from '../config.ts';
import { getFlags } from '../../flags.ts';
import { hash3 } from '../arch/frontage.ts';
import { BAY_ROADS, SARADISE_ROADS, polyDist, saradiseEnabled, type SRoad } from './saradise.ts';

let override: boolean | null = null;
/** Explicit override (tests). Pass null to follow the URL again. */
export function setSaraFix(v: boolean | null): void { override = v; }
/** The fix dresses S3b's Saradise, so it needs `saradise` too. */
export function saraFixEnabled(): boolean { return (override !== null ? override : getFlags().sarafix) && saradiseEnabled(); }

/**
 * The paint, metres. Arrows: `arrowLen` long (a shaft `shaftW` wide and a head `headW` wide over the last `headLen`),
 * the first `arrowFirst` from the road's start and one every `arrowEvery`. A crossing site about every `siteEvery`: the
 * zebra's bars are `zebraLen` long and `bar` wide with `bar` between them; the hump lies `humpBefore` ahead of it (in
 * the direction of travel the hump comes first), `humpLen` long, with yellow bars `humpBar` wide. Nothing within
 * `endClear` of a road's end or `sideClear` of the edge of another carriageway. The edge line is `edgeW` wide, `edgeIn`
 * inside the carriageway's edge.
 */
export const SPAINT = {
  arrowLen: 4.5, shaftW: 0.22, headW: 1.1, headLen: 1.7, arrowFirst: 22, arrowEvery: 36,
  siteEvery: 80, siteMin: 60, zebraLen: 2.6, bar: 0.5, humpBefore: 5.5, humpLen: 1.2, humpBar: 0.45,
  endClear: 9, sideClear: 1.5, edgeIn: 0.22, edgeW: 0.1, inset: 0.45,
};

/** The one-way loop roads the paint goes on: the bay roads that are streets (type 5), not the parking aisles. */
export function saradiseLoopRoads(): SRoad[] {
  return BAY_ROADS.map((id) => SARADISE_ROADS.find((r) => r.id === id)).filter((r): r is SRoad => !!r && r.t === 5);
}
let loopIds: Set<number> | null = null;
export function isSaradiseLoopRoad(id: number): boolean {
  loopIds ??= new Set(saradiseLoopRoads().map((r) => r.id));
  return loopIds.has(id);
}

export interface SMark {
  road: number; kind: 'arrow' | 'hump' | 'zebra';
  /** Station of the mark's middle (metres from the way's first node), its world position and the direction of travel. */
  s: number; x: number; z: number; tx: number; tz: number;
  /** Half the carriageway's width. */
  hw: number;
}

/** Carriageways and footways (types 1 to 10), as the bays keep clear of. */
const CLEAR_TYPES = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

let allMarks: SMark[] | null = null;
/**
 * Every arrow, hump and zebra (world). Along each loop road: crossing sites at even spacing (one for 60 to 120 m, one
 * more for every further 80 m), each moved by up to 12 m to a straight stretch clear of every other carriageway, or
 * dropped; then arrows at 22 m and every 36 m, where the road is straight and clear and no site is near. The same
 * every time.
 */
export function saradiseRoadMarks(): SMark[] {
  if (allMarks) return allMarks;
  const P = SPAINT, out: SMark[] = [];
  for (const r of saradiseLoopRoads()) {
    const n = r.p.length / 2, cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]));
    const L = cum[n - 1], hw = r.w / 2;
    const at = (s: number) => {
      let i = 1;
      while (i < n - 1 && cum[i] < s) i++;
      const l = cum[i] - cum[i - 1] || 1, t = (s - cum[i - 1]) / l, ax = r.p[i * 2 - 2], az = r.p[i * 2 - 1], bx = r.p[i * 2], bz = r.p[i * 2 + 1];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / l, tz: (bz - az) / l };
    };
    /** Is the stretch s0..s1 straight (no bend of more than 6 degrees in or within 1 m of it) and clear of the other roads and the ends? */
    const clear = (s0: number, s1: number): boolean => {
      if (s0 < P.endClear || s1 > L - P.endClear) return false;
      for (let i = 1; i < n - 1; i++) {
        if (cum[i] < s0 - 1 || cum[i] > s1 + 1) continue;
        const a = at(cum[i] - 0.01), b = at(cum[i] + 0.01);
        if (a.tx * b.tx + a.tz * b.tz < Math.cos((6 * Math.PI) / 180)) return false;
      }
      const steps = Math.max(2, Math.ceil(s1 - s0));
      for (let k = 0; k <= steps; k++) {
        const p = at(s0 + ((s1 - s0) * k) / steps);
        for (const q of SARADISE_ROADS) if (q.id !== r.id && CLEAR_TYPES.has(q.t) && polyDist(p.x, p.z, q.p) < q.w / 2 + P.sideClear) return false;
      }
      return true;
    };
    const push = (kind: SMark['kind'], s: number) => { const p = at(s); out.push({ road: r.id, kind, s, x: p.x, z: p.z, tx: p.tx, tz: p.tz, hw }); };
    // crossing sites: the hump's far edge to the zebra's far edge must be clear
    const sites: number[] = [];
    const count = L < P.siteMin ? 0 : Math.max(1, Math.round(L / P.siteEvery));
    for (let k = 0; k < count; k++) {
      const s0 = (L * (k + 0.5)) / count;
      for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) {
        const s = s0 + d;
        if (!clear(s - P.humpBefore - P.humpLen / 2, s + P.zebraLen / 2)) continue;
        sites.push(s);
        push('hump', s - P.humpBefore);
        push('zebra', s);
        break;
      }
    }
    for (let s = P.arrowFirst; s <= L - P.endClear - P.arrowLen / 2; s += P.arrowEvery) {
      if (sites.some((c) => s + P.arrowLen / 2 > c - P.humpBefore - 4 && s - P.arrowLen / 2 < c + 4)) continue;
      if (clear(s - P.arrowLen / 2, s + P.arrowLen / 2)) push('arrow', s);
    }
  }
  allMarks = out;
  return out;
}

/** The marks of one road whose middle lies in this chunk (the chunk data clips each road at the chunk's edge). */
export function chunkRoadMarks(data: { cx: number; cz: number }, road: number): SMark[] {
  if (!saraFixEnabled() || !isSaradiseLoopRoad(road)) return [];
  return saradiseRoadMarks().filter((m) => m.road === road && Math.floor(m.x / CHUNK_SIZE) === data.cx && Math.floor(m.z / CHUNK_SIZE) === data.cz);
}

/**
 * The yellow bars of a hump and the white bars of a zebra across a carriageway `hw` half wide: [from, to] lateral
 * offsets (metres from the centre line), kept `inset` off the edge lines, spaced evenly so the first and the last bar
 * are whole.
 */
export function crossBars(hw: number, bar: number): [number, number][] {
  const W = hw - SPAINT.inset, n = Math.max(2, Math.round((2 * W + bar) / (2 * bar))), gap = (2 * W - n * bar) / (n - 1), out: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = -W + i * (bar + gap); out.push([a, a + bar]); }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// The ground floor: a signboard on every lot's sign band

/** Board paints (APPROXIMATE): the colours of Kuching signboards (places/Labels.ts SIGN_STYLES), with the trim each takes. */
export const BOARD_PAINTS: { board: number; trim: number }[] = [
  { board: 0xa3201c, trim: 0xe3c56a }, // red, gold trim
  { board: 0xf1eee5, trim: 0xb01c1c }, // white, red trim
  { board: 0x1f4d8f, trim: 0xdfe6f0 }, // blue, white trim
  { board: 0xe8b92e, trim: 0x1c1a17 }, // yellow, black trim
  { board: 0x17402c, trim: 0xc9ae5a }, // dark green, gold trim
  { board: 0x24221f, trim: 0xd8d2c4 }, // black, pale trim
  { board: 0xd9591f, trim: 0xf6efe0 }, // orange, cream trim
  { board: 0xece3cb, trim: 0x5a2f1a }, // cream, brown trim
];
/**
 * A lot's board: its paint, and whether the lot is dark (about one lot in nine has no board: the bare band, as an
 * empty unit). Never the same paint as the lot before it on the face.
 */
export function lotBoard(block: number, edge: number, lot: number): { paint: number; none: boolean } {
  const pick = (i: number) => hash3(block, edge * 131 + 7, i) % BOARD_PAINTS.length;
  let paint = pick(lot);
  if (lot > 0 && paint === lotBoard(block, edge, lot - 1).paint) paint = (paint + 1 + (hash3(block, edge, lot) % (BOARD_PAINTS.length - 2))) % BOARD_PAINTS.length;
  return { paint, none: hash3(block, edge * 17 + 3, lot * 5 + 1) % 9 === 0 };
}
