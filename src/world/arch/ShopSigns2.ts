// Street fix round 4 (`signs2`): the second pass of the signboards (docs/realism/street-fix/signs/NOTES.md, "Round 4").
//
// Round 3's boards (arch/ShopSigns.ts) are one quad each, lettered from eight bands of 256 x 32 texels: strokes and
// blocks that read as nonsense from the five-foot way, every board of a row the same height. Here a board is put
// together from CELLS side by side (a name, a mark, a second name), so a few cells give many boards:
//   - the lettering is real type at twice the height: ordinary TRADE WORDS in Malay, English and Chinese ("KEDAI KOPI",
//     "HARDWARE", "RUNCIT"). Never a business name, a brand or a logo, and nothing about who trades on a lot;
//   - paper cells (A) are white with the ink in the vertex colour, painted cells (B) take the board's paint and carry
//     white ink, tinted cells (C) take a light paint and carry dark ink;
//   - each quad's u carries a whole number (the texture repeats along u, so the picture does not move) that tells the
//     wall shader how the board is lit at night: a light box, lit letters, a floodlit board or none.
//
// Pure (no three.js): the plan per row and the atlas painting, safe under node and in a worker.

/** The atlas with `signs2` on: 32 rows of 128 px (4096 px tall; Low 2048). Row 20 (round 3's bands) holds the mall boxes, row 21 two more names. */
export const ROWS2 = 32;
const ROW_H = 128, W = 256;
const MALL_ROW = 20, NAME_ROW = 23, SIDE_ROW = 29, BLADE_ROW = 30;
export const NAME_CELLS = 14, SIDE_CELLS = 8, BLADE_CELLS = 4, MALL_CELLS = 2;

/** Ink groups: A white paper with tinted ink, B tinted board with white ink, C light tinted board with dark ink. */
export type Ink = 'A' | 'B' | 'C';
const NAMES: Record<Ink, readonly number[]> = { A: [0, 1, 2, 3, 4, 5], B: [6, 7, 8, 9, 12, 13], C: [10, 11] };
const SIDES: Record<Ink, readonly number[]> = { A: [0, 1, 2], B: [4, 5, 6, 7], C: [3] };
const BLADES: Record<Ink, readonly number[]> = { A: [0, 1], B: [2, 3], C: [] };

/** A cell's place in the atlas: [u at its left, u at its right, v at its foot, v at its head]. */
export type Cell = readonly [number, number, number, number];
function cellOf(x: number, y: number, w: number, h: number): Cell {
  const p = 0.75; // texels kept clear of the neighbours
  return [(x + p) / W, (x + w - p) / W, (y + h - p) / (ROWS2 * ROW_H), (y + p) / (ROWS2 * ROW_H)];
}
const nameY = (i: number): number => (i < 12 ? NAME_ROW * ROW_H + i * 64 : (MALL_ROW + 1) * ROW_H + (i - 12) * 64);
export const nameCell = (i: number): Cell => cellOf(0, nameY(i), 256, 64);
export const sideCell = (i: number): Cell => cellOf((i & 3) * 64, SIDE_ROW * ROW_H + (i >> 2) * 64, 64, 64);
export const bladeCell = (i: number): Cell => cellOf(i * 64, BLADE_ROW * ROW_H, 64, 256);
export const mallCell = (i: number): Cell => cellOf(0, MALL_ROW * ROW_H + i * 64, 256, 64);

/** GLSL: 1 on the rows whose quads are signs of this pass (v grows down the atlas). */
export const SIGN_V_GLSL = `(step(${(MALL_ROW / ROWS2).toFixed(6)}, vMapUv.y) * step(vMapUv.y, ${((MALL_ROW + 2) / ROWS2).toFixed(6)}) + step(${(NAME_ROW / ROWS2).toFixed(6)}, vMapUv.y))`;

/** How a board is lit at night (the whole number in u, modulo 4). */
export const LIT = { off: 0, box: 1, letters: 2, flood: 3 } as const;

/** Sizes, metres; heights are above the first-floor level (the ground storey's head). */
export const SIGN2 = {
  /** On the wall: the foot, and how proud. On a canopy's front edge: the foot (just under the soffit). */
  foot: 0.16, proud: 0.12, canopyFoot: -0.2, canopyMin: 0.72,
  /** Board heights drawn from the photographs: low bands, the usual board, tall ones. */
  heights: [0.78, 0.92, 1.05, 1.05, 1.2, 1.42],
  /** A two-lot board. */
  wide: 1.45,
  /** Upper boards on the spandrels of the second floor and up: foot above that floor, heights. */
  upFoot: 0.08, upH: [0.7, 0.82, 0.95],
  /** Blade signs: out from the wall, thickness; the tall one's width and height, the box sign's side; feet. */
  bladeOut: 0.16, bladeT: 0.16, tallW: 0.62, tallH: 2.35, boxS: 0.86, bladeFoot: 0.5,
};

/** Paints. Paper boards list their ink. */
const PAPER = 0xf4f2ec;
const INKS_A: readonly [number, number][] = [[0xb3221c, 5], [0x1f4b94, 4], [0x1d1d1f, 2], [0x1f6b3e, 1]];
const PAINT_B: readonly [number, number][] = [[0xb22a24, 5], [0x23508f, 4], [0x2c6e46, 2], [0x252628, 2], [0xc9622a, 1], [0x6b2338, 1]];
const PAINT_C: readonly [number, number][] = [[0xe3bd3c, 3], [0xeadfbd, 2], [0xa9cbdc, 1]];

/** Horizontal layouts: cells across the board and its natural length in board heights (a name is 4, a mark 1). */
export type Part = 'name' | 'name2' | 'side' | 'side2';
export const LAYOUTS: readonly { parts: readonly Part[]; len: number }[] = [
  { parts: ['name'], len: 4 }, { parts: ['side', 'name'], len: 5 }, { parts: ['name', 'side'], len: 5 },
  { parts: ['side', 'name', 'side2'], len: 6 }, { parts: ['name', 'side', 'name2'], len: 9 }, { parts: ['side', 'name', 'side2', 'name2'], len: 10 },
];
const PART_LEN = (p: Part): number => (p === 'name' || p === 'name2' ? 4 : 1);

export interface Seg { cell: Cell; /** share of the board's length */ w: number; /** vertex colour (sRGB hex) */ hex: number }
export interface Sign2 {
  kind: 'board' | 'wide' | 'upper' | 'tall' | 'box';
  /** Lots covered (a blade: the lot line at q0). */
  q0: number; q1: number;
  /** Height (m); for `upper` also the storey whose spandrel it hangs on (2 = the second floor). */
  h: number; storey: number;
  /** Share of the lot's width (1: from lot line to lot line). */
  span: number;
  /** Lengthwise pieces, left to right as read. */
  segs: Seg[];
  /** Whole number added to u: LIT + 4 x brightness step (0..3). */
  lit: number;
}

function mix32(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
/** A small stream of numbers from one lot hash. */
function stream(seed: number): (n: number) => number {
  let a = mix32(seed ^ 0x9e3779b9);
  return (n) => { a = mix32((a + 0x6d2b79f5) >>> 0); return a % n; };
}
function weighted(list: readonly [number, number][], r: (n: number) => number): number {
  let k = r(list.reduce((s, p) => s + p[1], 0));
  for (const [hex, w] of list) { if (k < w) return hex; k -= w; }
  return list[0][0];
}

/** How a board is lit: mostly light boxes, some lit letters, some floodlit, one in five dark (closed). */
function litOf(r: (n: number) => number): number {
  const k = r(100), mode = k < 48 ? LIT.box : k < 60 ? LIT.letters : k < 80 ? LIT.flood : LIT.off;
  return mode + 4 * r(4);
}

/** One of `from`, none of `not` if that can be had: with too few cells to avoid them all, the first in the list count first. */
function pick(from: readonly number[], not: readonly number[], r: (n: number) => number): number {
  for (let k = not.length; ; k--) { const free = from.filter((c) => !not.slice(0, k).includes(c)); if (free.length) return free[r(free.length)]; }
}
/** The pieces of one board `len` board-heights long; `avoid`, `avoidS`: name cells and marks its neighbours carry, the nearest first. */
export function boardSegs(ink: Ink, hex: number, len: number, avoid: readonly number[], avoidS: readonly number[], r: (n: number) => number): { segs: Seg[]; names: number[]; sides: number[] } {
  let best = Infinity;
  for (const l of LAYOUTS) best = Math.min(best, Math.abs(Math.log(len / l.len)));
  const fit = LAYOUTS.filter((l) => Math.abs(Math.log(len / l.len)) < Math.max(best + 0.02, 0.2));
  const lay = fit[r(fit.length)], total = lay.len;
  const n1 = pick(NAMES[ink], avoid, r), n2 = pick(NAMES[ink], [n1, ...avoid], r), s1 = pick(SIDES[ink], avoidS, r), s2 = pick(SIDES[ink], [s1, ...avoidS], r);
  // now and then the mark at the end stands on a field of another paint
  const other = ink === 'B' && r(4) === 0 ? weighted(PAINT_B, r) : hex;
  const segs = lay.parts.map((p): Seg => ({
    cell: p === 'name' ? nameCell(n1) : p === 'name2' ? nameCell(n2) : sideCell(p === 'side' ? s1 : s2),
    w: PART_LEN(p) / total, hex: p === 'side' || p === 'side2' ? other : hex,
  }));
  return { segs, names: lay.parts.includes('name2') ? [n2, n1] : [n1], sides: lay.parts.includes('side2') ? [s1, s2] : lay.parts.includes('side') ? [s1] : [] };
}

function paintOf(r: (n: number) => number): { ink: Ink; hex: number } {
  const k = r(100);
  if (k < 42) return { ink: 'A', hex: weighted(INKS_A, r) };
  if (k < 86) return { ink: 'B', hex: weighted(PAINT_B, r) };
  return { ink: 'C', hex: weighted(PAINT_C, r) };
}

/**
 * The signs of one street wall of `count` lots, `width` m each. `lotHash(q)`: the lot's own hash. Deterministic; boards
 * of one storey never overlap; neighbours never carry the same name cell, nor (paints with only two words
 * apart) do the boards one above the other on a lot.
 */
export function planSigns2(count: number, width: number, lotHash: (q: number) => number, storeys: number): Sign2[] {
  const out: Sign2[] = [];
  let last: number[] = [], lastS: number[] = [], lastUp: number[] = [], lastBlade: number[] = [];
  for (let q = 0; q < count; q++) {
    const r = stream(lotHash(q));
    if (q > 0) {
      const k = r(100);
      if (k < 22) {
        const tall = k < 10, p = r(100) < 45 ? { ink: 'A' as Ink, hex: weighted(INKS_A, r) } : { ink: 'B' as Ink, hex: weighted(PAINT_B, r) };
        const c = tall ? pick(BLADES[p.ink], lastBlade, r) : pick(SIDES[p.ink], lastS, r), cell = tall ? bladeCell(c) : sideCell(c);
        if (tall) lastBlade = [c, ...lastBlade].slice(0, 3);
        out.push({ kind: tall ? 'tall' : 'box', q0: q, q1: q, h: tall ? SIGN2.tallH : SIGN2.boxS, storey: 1, span: 0, segs: [{ cell, w: 1, hex: p.hex }], lit: litOf(r) });
      }
    }
    const upper = (lot: number, below: readonly number[]): number[] => {
      for (let s = 2; s < storeys; s++) {
        if (r(100) >= (s === 2 ? 30 : 12)) continue;
        const p = paintOf(r), h = SIGN2.upH[r(3)], span = [0.55, 0.72, 0.9][r(3)];
        const b = boardSegs(p.ink, p.hex, (width * span) / h, [...below, ...lastUp], [], r);
        lastUp = [...b.names, ...lastUp].slice(0, 3);
        out.push({ kind: 'upper', q0: lot, q1: lot, h, storey: s, span, segs: b.segs, lit: litOf(r) });
        return b.names; // one upper board a lot
      }
      return [];
    };
    const k = r(100), p = paintOf(r);
    const above = upper(q, []);
    if (k < 6) { lastS = []; continue; } // no board
    const wide = k < 16 && q + 1 < count;
    const h = wide ? SIGN2.wide : SIGN2.heights[r(SIGN2.heights.length)], span = wide || r(5) ? 1 : 0.82;
    const b = boardSegs(p.ink, p.hex, ((wide ? 2 : 1) * width * span) / h, [...last.slice(0, 1), ...above, ...last.slice(1)], lastS, r);
    last = [...b.names, ...last].slice(0, 4); lastS = b.sides;
    out.push({ kind: wide ? 'wide' : 'board', q0: q, q1: wide ? q + 1 : q, h, storey: 1, span, segs: b.segs, lit: litOf(r) });
    if (wide) { q++; upper(q, b.names); }
  }
  return out;
}

/** One small board over about one door in seven of a terrace row on a through road: a trade run from the house. */
export function planTerrace(count: number, width: number, lotHash: (q: number) => number): Sign2[] {
  const out: Sign2[] = [];
  for (let q = 0; q < count; q++) {
    const r = stream(lotHash(q) ^ 0x7e44ace);
    if (r(7)) continue;
    const p = paintOf(r), h = SIGN2.upH[r(3)], span = [0.4, 0.5, 0.62][r(3)];
    out.push({ kind: 'board', q0: q, q1: q, h, storey: 1, span, segs: boardSegs(p.ink, p.hex, (width * span) / h, [], [], r).segs, lit: litOf(r) });
  }
  return out;
}

/** The lit box of one wall of a generic mall: its cell and paint. */
export function mallSign(hash: number): Seg & { lit: number } {
  const r = stream(hash ^ 0x3a11);
  const i = r(MALL_CELLS);
  return { cell: mallCell(i), w: 1, hex: weighted(PAINT_B, r), lit: LIT.box + 4 * 3 };
}

// ---- the atlas cells ---------------------------------------------------------------------------------------------

type G = CanvasRenderingContext2D;
const SANS = '"Arial Black", "Arial", "Roboto", "Noto Sans", sans-serif', PLAIN = '"Arial", "Roboto", "Noto Sans", sans-serif';
const COND = '"Impact", "Arial Narrow", "Roboto Condensed", sans-serif-condensed, "Arial", sans-serif', SERIF = 'Georgia, "Noto Serif", "Times New Roman", serif';
const HEI = '"Microsoft YaHei", "SimHei", "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", "Droid Sans Fallback", sans-serif';
const KAI = '"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif CJK SC", "Microsoft YaHei", "Noto Sans CJK SC", serif';

/** Whether this browser can draw Chinese: without a font every character is the same empty box. */
function hasHan(c: G): boolean {
  const cv = c.canvas, make = (): G | null => {
    try { const n = cv.ownerDocument ? cv.ownerDocument.createElement('canvas') : null; if (!n) return null; n.width = n.height = 24; return n.getContext('2d', { willReadFrequently: true }); } catch { return null; }
  };
  const g = make();
  if (!g) return false;
  const shot = (ch: string): string => { g.clearRect(0, 0, 24, 24); g.font = `20px ${HEI}`; g.textBaseline = 'middle'; g.fillText(ch, 1, 12); return g.getImageData(0, 0, 24, 24).data.join(','); };
  return shot('\u4e94') !== shot('\u8336');
}

/** Ink colours on the three layers. `tint`: takes the vertex colour. */
interface Tone { col: string; tint: boolean }
const WHITE: Tone = { col: '#ffffff', tint: false }, VERT: Tone = { col: '#ffffff', tint: true }, DARK: Tone = { col: '#2c2c2e', tint: false };
const RED: Tone = { col: '#a8201a', tint: false }, YEL: Tone = { col: '#ffd54a', tint: false };

/**
 * Paint every cell: colour `c`, tint mask `m` and night layer `g` (green: the ink, for boards whose letters alone are
 * lit; the wall shader lights a light box's whole face). Coordinates are full-resolution atlas pixels; the caller's
 * contexts may be scaled.
 */
export function paintSigns2(c: G, m: G, g: G): void {
  const han = hasHan(c);
  const lit = (on: boolean): string => (on ? 'rgb(0,255,0)' : '#000');
  const all = (tone: Tone, draw: (k: G) => void, ink = true): void => {
    c.fillStyle = c.strokeStyle = tone.col; draw(c);
    m.fillStyle = m.strokeStyle = tone.tint ? '#fff' : '#000'; draw(m);
    g.fillStyle = g.strokeStyle = lit(ink); draw(g);
  };
  const rect = (x: number, y: number, w: number, h: number, tone: Tone, ink = true): void => all(tone, (k) => k.fillRect(x, y, w, h), ink);
  /** One line of type fitted into the box (x, y, w, h): `h` is the capitals' height, squeezed when too long. */
  const type = (s: string, x: number, y: number, w: number, h: number, tone: Tone, font: string, weight = 700, align: 'l' | 'c' | 'r' = 'c'): void => {
    const px = h / 0.72;
    c.font = `${weight} ${px}px ${font}`;
    const tw = c.measureText(s).width, sx = Math.min(1.18, w / tw), used = tw * sx;
    const x0 = align === 'l' ? x : align === 'r' ? x + w - used : x + (w - used) / 2;
    all(tone, (k) => { k.save(); k.font = `${weight} ${px}px ${font}`; k.textAlign = 'left'; k.textBaseline = 'alphabetic'; k.translate(x0, y + h); k.scale(sx, 1); k.fillText(s, 0, 0); k.restore(); });
  };
  /** Chinese characters spread over the box, side by side or one under the other. */
  const zh = (s: string, x: number, y: number, w: number, h: number, tone: Tone, font = HEI, down = false): void => {
    const n = [...s].length, size = down ? Math.min(w, h / n) : Math.min(h, w / n), step = down ? h / n : w / n;
    all(tone, (k) => {
      k.save(); k.font = `700 ${size * 0.96}px ${font}`; k.textAlign = 'center'; k.textBaseline = 'middle';
      [...s].forEach((ch, i) => k.fillText(ch, down ? x + w / 2 : x + (i + 0.5) * step, (down ? y + (i + 0.5) * step : y + h / 2) + size * 0.04));
      k.restore();
    });
  };
  /** The board under a cell and the thin shaded frame at its head and foot. */
  const board = (x: number, y: number, w: number, h: number, ink: Ink): void => {
    rect(x, y, w, h, ink === 'A' ? { col: '#f4f2ec', tint: false } : VERT, false);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, y, w, 2); c.fillRect(x, y + h - 2.5, w, 2.5);
  };
  /** Name cell: Latin and Chinese in one of four arrangements. */
  const name = (i: number, ink: Ink, lay: number, latin: string, han1: string, small: string, font: string): void => {
    const y = nameY(i);
    board(0, y, W, 64, ink);
    const main = ink === 'A' ? VERT : ink === 'B' ? WHITE : DARK, second = ink === 'A' ? DARK : ink === 'B' ? YEL : RED;
    if (!han && lay !== 3) lay = 0;
    if (lay === 0) { // one big line, a small one under it
      type(latin, 10, y + 9, 236, 30, main, font);
      type(small, 24, y + 47, 208, 9, second, PLAIN);
    } else if (lay === 1) { // Chinese at the left, Latin and a small line at the right
      const n = [...han1].length, w = n * 42;
      zh(han1, 8, y + 9, w, 46, main);
      type(latin, w + 18, y + 13, 230 - w, 22, main, font);
      type(small, w + 18, y + 45, 230 - w, 9, second, PLAIN);
    } else if (lay === 2) { // Chinese spaced over the Latin
      zh(han1, 30, y + 5, 196, 32, main, KAI);
      type(latin, 20, y + 43, 216, 14, second, font);
    } else { // one line, as large as it goes
      type(latin, 10, y + 14, 236, 36, main, font);
    }
  };
  // A: paper boards, the ink in the vertex colour
  name(0, 'A', 1, 'KEDAI KOPI', '\u8336\u5ba4', 'MAKANAN & MINUMAN', SANS);
  name(1, 'A', 0, 'HARDWARE', '\u4e94\u91d1', 'ALAT BINAAN \u00b7 CAT \u00b7 PAIP', SANS);
  name(2, 'A', 2, 'RESTORAN', '\u9910\u5385', 'MAKANAN & MINUMAN', SERIF);
  name(3, 'A', 0, 'ALAT GANTI', '\u6c7d\u8f66', 'KERETA & MOTOSIKAL', COND);
  name(4, 'A', 1, 'KLINIK', '\u8bca\u6240', 'WAKTU BUKA 8 - 5', PLAIN);
  name(5, 'A', 3, 'Dobi & Laundry', '\u6d17\u8863', '', SERIF);
  // B: painted boards, white ink
  name(6, 'B', 1, 'ELEKTRIK', '\u7535\u5668', 'JUALAN & SERVIS', SANS);
  name(7, 'B', 0, 'KEDAI RUNCIT', '\u6742\u8d27', 'BARANGAN HARIAN', COND);
  name(8, 'B', 2, 'KEDAI EMAS', '\u91d1\u94fa', '', SERIF);
  name(9, 'B', 0, 'FOTOSTAT', '\u6587\u5177', 'ALAT TULIS \u00b7 BUKU \u00b7 CETAK', SANS);
  name(12, 'B', 1, 'PERABOT', '\u5bb6\u5177', 'KATIL \u00b7 MEJA \u00b7 KERUSI', PLAIN);
  name(13, 'B', 3, 'Kedai Telefon', '\u624b\u673a', '', SANS);
  // C: light painted boards, dark ink
  name(10, 'C', 1, 'TAYAR', '\u8f6e\u80ce', 'TAYAR & BATERI', SANS);
  name(11, 'C', 0, 'KEDAI MAKAN', '\u5c0f\u98df', 'SARAPAN \u00b7 MAKAN TENGAH HARI', COND);

  // marks and small panels: plain shapes, never a brand's
  const side = (i: number, ink: Ink, draw: (x: number, y: number, main: Tone, back: Tone) => void): void => {
    const x = (i & 3) * 64, y = SIDE_ROW * ROW_H + (i >> 2) * 64;
    board(x, y, 64, 64, ink);
    draw(x, y, ink === 'A' ? VERT : ink === 'B' ? WHITE : DARK, ink === 'A' ? { col: '#f4f2ec', tint: false } : VERT);
  };
  const disc = (x: number, y: number, r: number, tone: Tone, ink = true): void => all(tone, (k) => { k.beginPath(); k.arc(x, y, r, 0, Math.PI * 2); k.fill(); }, ink);
  const poly = (pts: readonly number[][], tone: Tone, ink = true): void => all(tone, (k) => { k.beginPath(); pts.forEach(([x, y], n) => (n ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); k.fill(); }, ink);
  const star = (x: number, y: number, r: number, n: number, dip: number, tone: Tone, ink = true): void =>
    poly(Array.from({ length: n * 2 }, (_, k) => { const a = (k * Math.PI) / n - Math.PI / 2, q = k & 1 ? r * dip : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), tone, ink);
  side(0, 'A', (x, y, main, back) => { disc(x + 32, y + 32, 24, main); star(x + 32, y + 32, 17, 5, 0.42, back, false); });
  side(1, 'A', (x, y, main) => { type('24', x + 7, y + 10, 50, 25, main, SANS); type('JAM', x + 10, y + 43, 44, 11, DARK, SANS); });
  side(2, 'A', (x, y, main, back) => { poly([[x + 32, y + 7], [x + 57, y + 32], [x + 32, y + 57], [x + 7, y + 32]], main); disc(x + 32, y + 32, 10, back, false); });
  side(3, 'C', (x, y) => { disc(x + 32, y + 32, 24, RED); star(x + 32, y + 32, 16, 8, 0.6, YEL); });
  side(4, 'B', (x, y, main, back) => { disc(x + 32, y + 32, 24, main); disc(x + 32, y + 32, 18, back, false); star(x + 32, y + 32, 15, 6, 0.5, main); });
  side(5, 'B', (x, y) => { rect(x + 6, y + 10, 52, 44, YEL); type('BUKA', x + 10, y + 16, 44, 14, RED, SANS); type('SETIAP HARI', x + 10, y + 40, 44, 7, DARK, PLAIN); });
  side(6, 'B', (x, y, main) => { if (han) zh('\u6b22\u8fce', x + 14, y + 6, 36, 52, main, HEI, true); else star(x + 32, y + 32, 22, 4, 0.4, main); });
  side(7, 'B', (x, y, main, back) => { rect(x + 8, y + 12, 48, 40, main); [[14, 0.2], [26, 0.55], [38, 0.35]].forEach(([dx, f]) => rect(x + dx, y + 16 + 28 * f, 9, 32 - 28 * f, back, false)); });

  // blade signs, read downwards
  const blade = (i: number, ink: Ink, draw: (x: number, y: number, main: Tone, second: Tone) => void): void => {
    const x = i * 64, y = BLADE_ROW * ROW_H;
    rect(x, y, 64, 256, ink === 'A' ? { col: '#f4f2ec', tint: false } : VERT, false);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, y, 64, 2.5); c.fillRect(x, y + 253.5, 64, 2.5); c.fillRect(x, y, 2.5, 256); c.fillRect(x + 61.5, y, 2.5, 256);
    draw(x, y, ink === 'A' ? VERT : WHITE, ink === 'A' ? DARK : YEL);
  };
  const down = (s: string, x: number, y: number, h: number, tone: Tone, font: string): void => { const n = s.length, st = h / n; [...s].forEach((ch, k) => type(ch, x + 12, y + st * k + st * 0.14, 40, st * 0.72, tone, font)); };
  blade(0, 'A', (x, y, main, second) => { if (han) { zh('\u8336\u9910\u5ba4', x + 7, y + 10, 50, 196, main, HEI, true); type('KOPI', x + 8, y + 222, 48, 16, second, SANS); } else down('KOPI', x, y + 14, 226, main, SANS); });
  blade(1, 'A', (x, y, main) => down('SALON', x, y + 12, 232, main, SANS));
  blade(2, 'B', (x, y, main, second) => { if (han) { zh('\u4e94\u91d1\u884c', x + 7, y + 10, 50, 196, main, HEI, true); type('CAT', x + 8, y + 222, 48, 16, second, SANS); } else down('PAIP', x, y + 14, 226, main, SANS); });
  blade(3, 'B', (x, y, main) => down('OPTIK', x, y + 12, 232, main, COND));

  // the light boxes of generic malls: what such a building sells, not its name
  ['PASARAYA', 'SUPERMARKET'].forEach((s, i) => { const y = MALL_ROW * ROW_H + i * 64; board(0, y, W, 64, 'B'); type(s, 12, y + 15, 232, 34, WHITE, SANS); });
}
