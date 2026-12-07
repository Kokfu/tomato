// Street fix round 3 (`signs`): signboard bands on the generic shop rows (docs/realism/street-fix/signs).
//
// Kuching's shop-office rows carry a signboard on nearly every lot, on the wall between the five-foot way's canopy and
// the first-floor windows: white boards with red or dark lettering most often, then red, blue and yellow boards, a few
// green, orange and black ones; some lots have none, a few boards run over two lots, some lots hang a vertical blade
// sign and some a second, smaller board higher up (south-penrissen-01, west-satok-east-02, south-zaidi-adruce-01).
//
// The lettering is GENERIC, drawn by code: strokes and blocks that read as Chinese, Malay or English text from the
// street. Never a real business name or a brand logo. It lives in two rows of the city atlas (arch/CityAtlas.ts), eight
// bands of one board each, so a board is one textured quad of the walls mesh: no new mesh, material or texture.
// The board's colour is the vertex colour (the band's background is tint mask 1); the ink is painted in the band, in a
// fixed colour (white, red, blue: mask 0) or in a dark grey that takes the board's colour (mask 1).
//
// Pure (no three.js): the plan per row and the atlas painting, safe under node and in a worker.

/** Sizes, metres. Boards hang on the wall of the ground storey's head (`y`: first-floor level). */
export const SIGN = {
  /** Board foot and head above the first-floor level; a wide (two-lot) board reaches higher. */
  foot: 0.24, head: 1.12, wideHead: 1.38,
  /** On a canopy's front edge (the canopy's soffit is 0.16 below the first-floor level): foot and heads. */
  canopyFoot: -0.2, canopyHead: 0.95, canopyWideHead: 1.2,
  /** How far a board stands proud of the wall, and its margin from a lot line. */
  proud: 0.07, margin: 0.2,
  /** Blade sign: its distance out from the wall, width, foot and height above the first-floor level, thickness. */
  bladeOut: 0.18, bladeW: 0.56, bladeFoot: 0.45, bladeH: 2.3, bladeT: 0.1,
  /** Upper board (second-floor spandrel): foot and head above the second-floor level, share of the lot's width. */
  upFoot: 0.12, upHead: 0.78, upShare: 0.62,
};

/** Board paints (sRGB hex) and how often each is drawn, from the photographs. `light`: takes the dark-ink bands. */
export const SIGN_PAINTS: readonly { hex: number; w: number; light: boolean }[] = [
  { hex: 0xf1efe9, w: 7, light: true }, // white
  { hex: 0xece1c2, w: 1, light: true }, // cream
  { hex: 0xe0c04c, w: 2, light: true }, // yellow
  { hex: 0xb53a30, w: 4, light: false }, // red
  { hex: 0x2e5c98, w: 3, light: false }, // blue
  { hex: 0x3f7b50, w: 1, light: false }, // green
  { hex: 0xd27a34, w: 1, light: false }, // orange
  { hex: 0x2b2c2e, w: 1, light: false }, // black
];
const PAINT_SUM = SIGN_PAINTS.reduce((s, p) => s + p.w, 0);

/** The eight lettering bands: ink and layout. Bands 0-2 carry light ink (dark boards), 3-7 dark ink (light boards). */
export const SIGN_BANDS = 8;
const LIGHT_INK_BANDS = [0, 1, 2], DARK_INK_BANDS = [3, 4, 5, 6, 7];
/** Bands whose left part is a column of Chinese glyphs (blade signs use them). */
const GLYPH_BANDS_LIGHT = [0, 2], GLYPH_BANDS_DARK = [3, 4, 7];

export interface SignPlan {
  kind: 'board' | 'wide' | 'upper' | 'blade';
  /** First and last lot it covers (a blade: the lot line at q0, between lots q0 - 1 and q0). */
  q0: number; q1: number;
  /** Board paint (sRGB hex) and lettering band 0..7. */
  hex: number; band: number;
  /** Mirror the band along the board (u runs the other way). */
  flip: boolean;
}

/**
 * murmur3's finaliser over the lot hash: neighbouring lots' hashes (frontage.ts hash3 of q and q + 1) share high bits
 * often enough that runs of five boards of one paint and one lettering showed on Jalan Satok (first blind round).
 */
function mix32(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function paintOf(h: number): { hex: number; light: boolean } {
  let r = h % PAINT_SUM;
  for (const p of SIGN_PAINTS) { if (r < p.w) return p; r -= p.w; }
  return SIGN_PAINTS[0];
}

/**
 * The signs of one street wall of `count` lots. `lotHash(q)` is the lot's own hash (the same that picks its paint);
 * `storeys` of the row. Deterministic; boards never overlap; a wide board takes two lots.
 */
export function planSigns(count: number, lotHash: (q: number) => number, storeys: number): SignPlan[] {
  const out: SignPlan[] = [];
  for (let q = 0; q < count; q++) {
    const h = mix32(lotHash(q)), r = (h >>> 4) % 100;
    const paint = paintOf(h >>> 9), bands = paint.light ? DARK_INK_BANDS : LIGHT_INK_BANDS;
    const band = bands[(h >>> 14) % bands.length], flip = false;
    // a vertical blade sign on the lot line to this lot's left, over the board
    if (q > 0 && (h >>> 18) % 100 < 13) {
      const bp = paintOf(h >>> 21), bb = bp.light ? GLYPH_BANDS_DARK : GLYPH_BANDS_LIGHT;
      out.push({ kind: 'blade', q0: q, q1: q, hex: bp.hex, band: bb[(h >>> 25) % bb.length], flip });
    }
    if (r < 6) continue; // no board
    if (r < 16 && q + 1 < count) { out.push({ kind: 'wide', q0: q, q1: q + 1, hex: paint.hex, band, flip }); q++; continue; }
    out.push({ kind: 'board', q0: q, q1: q, hex: paint.hex, band, flip });
    if (storeys >= 3 && (Math.imul(h ^ 0x5bd1e995, 2654435761) >>> 0) % 100 < 14) {
      const up = paintOf(h >>> 2), ub = up.light ? DARK_INK_BANDS : LIGHT_INK_BANDS;
      out.push({ kind: 'upper', q0: q, q1: q, hex: up.hex, band: ub[(h >>> 7) % ub.length], flip });
    }
  }
  return out;
}

// ---- the atlas bands ---------------------------------------------------------------------------------------------

type G = CanvasRenderingContext2D;
/** A band in the atlas: 256 px across (one u), 32 px tall. */
const BW = 256, BH = 32;

/** Small seeded random numbers (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Ink { col: string; tint: 0 | 1; lit: number }
const INK: Record<string, Ink> = {
  W: { col: '#f6f3ea', tint: 0, lit: 1 },
  Y: { col: '#f2d24a', tint: 0, lit: 1 },
  R: { col: '#b4261f', tint: 0, lit: 0.8 },
  B: { col: '#1d4c92', tint: 0, lit: 0.6 },
  D: { col: '#3b3b3b', tint: 1, lit: 0 },
  K: { col: '#2a2a2a', tint: 0, lit: 0 },
};

/**
 * Paint the eight bands into two atlas rows starting at canvas y `y0` (each row 128 px tall, 256 px wide, already filled
 * with tint-1 plaster): colour, tint mask and night layer. Coordinates are full-resolution atlas pixels (the caller's
 * contexts may be scaled).
 */
export function paintSignBands(c: G, m: G, g: G, y0: number): void {
  const fill = (x: number, y: number, w: number, h: number, ink: Ink): void => {
    c.fillStyle = ink.col; c.fillRect(x, y, w, h);
    m.fillStyle = ink.tint ? '#fff' : '#000'; m.fillRect(x, y, w, h);
    g.fillStyle = `rgb(0,${Math.round(ink.lit * 255)},0)`; g.fillRect(x, y, w, h);
  };
  /** One Chinese-looking glyph in the box: two to five strokes, often split left | right or top / bottom. */
  const glyph = (x: number, y: number, w: number, h: number, ink: Ink, r: () => number): void => {
    const t = Math.max(1.6, Math.min(w, h) * 0.13);
    const part = (px: number, py: number, pw: number, ph: number): void => {
      const n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const s = r();
        if (s < 0.38) { const yy = py + r() * (ph - t); fill(px + pw * r() * 0.15, yy, pw * (0.6 + r() * 0.4), t, ink); }
        else if (s < 0.7) { const xx = px + r() * (pw - t); fill(xx, py + ph * r() * 0.15, t, ph * (0.6 + r() * 0.4), ink); }
        else if (s < 0.86) { fill(px, py, pw, t, ink); fill(px, py + ph - t, pw, t, ink); fill(px, py, t, ph, ink); fill(px + pw - t, py, t, ph, ink); }
        else fill(px + r() * (pw - t * 1.4), py + r() * (ph - t * 1.4), t * 1.4, t * 1.4, ink);
      }
    };
    const s = r();
    if (s < 0.42) { const f = 0.35 + r() * 0.2; part(x, y, w * f - 1, h); part(x + w * f + 1, y, w * (1 - f) - 1, h); }
    else if (s < 0.7) { part(x, y, w, h * 0.45 - 1); part(x, y + h * 0.45 + 1, w, h * 0.55 - 1); }
    else part(x, y, w, h);
  };
  /** A Latin word of `n` letters, cap height `h`: blocks with counters, bars, the odd round letter. */
  const word = (x: number, y: number, n: number, h: number, ink: Ink, r: () => number, tight = 0.18): number => {
    const t = Math.max(1.4, h * 0.2);
    for (let k = 0; k < n; k++) {
      const w = h * (0.48 + r() * 0.32), s = r();
      if (s < 0.3) { fill(x, y, w, t, ink); fill(x, y + h - t, w, t, ink); fill(x, y, t, h, ink); fill(x + w - t, y, t, h, ink); } // O D B
      else if (s < 0.5) { fill(x, y, t, h, ink); fill(x + w - t, y, t, h, ink); fill(x, y + h * 0.45, w, t, ink); } // H N
      else if (s < 0.65) { fill(x, y, w, t, ink); fill(x + w / 2 - t / 2, y, t, h, ink); } // T
      else if (s < 0.8) { fill(x, y, t, h, ink); fill(x, y, w, t, ink); fill(x, y + h * 0.45, w * 0.8, t, ink); fill(x, y + h - t, w, t, ink); } // E
      else if (s < 0.9) { fill(x, y, t, h, ink); fill(x, y + h - t, w, t, ink); } // L
      else { fill(x, y, w, t, ink); fill(x, y + h / 2 - t / 2, w, t, ink); fill(x, y + h - t, w, t, ink); fill(x, y, t, h / 2, ink); fill(x + w - t, y + h / 2, t, h / 2, ink); } // S
      x += w + h * tight;
    }
    return x;
  };
  /** Small text: a run of short dark dashes (a phone number, an address line). */
  const small = (x: number, y: number, w: number, h: number, ink: Ink, r: () => number): void => {
    for (let u = x; u < x + w; ) { const l = 2 + r() * 5; fill(u, y, Math.min(l, x + w - u), h, ink); u += l + 1.2 + (r() < 0.2 ? 3 : 0); }
  };
  const layouts: ((x: number, y: number, a: Ink, b: Ink, r: () => number) => void)[] = [
    // 0: four glyphs, a name and a line of small text to their right
    (x, y, a, b, r) => { for (let k = 0; k < 4; k++) glyph(x + 10 + k * 31, y + 6, 26, 20, a, r); word(x + 140, y + 6, 6, 11, a, r); small(x + 140, y + 22, 96, 4, b, r); },
    // 1: a big name across the board, glyphs small under it
    (x, y, a, b, r) => { const e = word(x + 26, y + 4, 8, 15, a, r, 0.22); for (let k = 0; k < 7; k++) glyph(x + 40 + k * 17, y + 22, 13, 7, b, r); small(x + Math.min(e, 200) + 6, y + 23, 40, 4, b, r); },
    // 2: a round logo mark and five large glyphs
    (x, y, a, b, r) => { c.save(); c.fillStyle = b.col; m.fillStyle = b.tint ? '#fff' : '#000'; for (const k of [c, m]) { k.beginPath(); k.arc(x + 20, y + 16, 11, 0, Math.PI * 2); k.fill(); } c.restore(); glyph(x + 14, y + 10, 12, 12, a, r); for (let k = 0; k < 5; k++) glyph(x + 40 + k * 41, y + 5, 33, 22, a, r); },
    // 3: two lines of Latin text and a phone number
    (x, y, a, b, r) => { word(x + 14, y + 5, 9, 11, a, r); word(x + 14, y + 20, 7, 6, b, r); small(x + 176, y + 21, 64, 5, b, r); },
  ];
  // bands: [ink, second ink, layout]
  const bands: [string, string, number][] = [['W', 'Y', 0], ['W', 'W', 1], ['W', 'Y', 2], ['R', 'D', 0], ['R', 'K', 2], ['D', 'R', 1], ['D', 'D', 3], ['B', 'R', 0]];
  bands.forEach(([a, b, lay], i) => {
    const r = rng(0x5179 + i * 977);
    const by = y0 + (i >> 2) * 128 + (i & 3) * BH;
    // a thin darker frame at the board's head and foot (mask 1: in the board's own colour, shaded)
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, by, BW, 2); c.fillRect(0, by + BH - 2, BW, 2);
    layouts[lay](0, by, INK[a], INK[b], r);
  });
}

/** [v at the board's foot, v at its head] of band `b` (0..7), in an atlas of `rows` rows whose sign rows start at `row`. */
export function signBandV(b: number, row: number, rows: number): readonly [number, number] {
  const r = row + (b >> 2), k = b & 3, pad = 0.6 / (128 * rows);
  return [(r + (k + 1) / 4) / rows - pad, (r + k / 4) / rows + pad];
}
