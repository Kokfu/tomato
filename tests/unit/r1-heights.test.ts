// R1 measured building heights (docs/realism/r1/NOTES.md): the generic raster helpers, the storey rounding of a
// measured height, the load patch and its flag (node --test). Synthetic rasters and footprints only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lonLatToUtm, quantile, readGeoTiff, sampleRing, samplePoint, writeGeoTiff, type Raster } from '../../tools/geo/raster.ts';
import { classifyBuildingType, massing, typedBuildings } from '../../src/world/arch/buildingType.ts';
import type { TypeEvidence } from '../../src/world/arch/buildingType.ts';
import { heightsEnabled, patchMeasuredHeights, setHeights } from '../../src/world/heights.ts';
import { parseFlags } from '../../src/flags.ts';
import { geoToWorld } from '../../src/world/GeoProjection.ts';
import { BUILDING_KINDS, type BuildingData, type ChunkData } from '../../src/world/types.ts';

/** 20 x 20 one-metre raster at (1000, 2000): 0 everywhere, a 10 x 10 m block of 12 m at columns/rows 5..14. */
function block(): Raster {
  const W = 20, data = new Int16Array(W * W);
  for (let r = 5; r < 15; r++) for (let c = 5; c < 15; c++) data[r * W + c] = 120;
  data[0] = -1;
  return { width: W, height: W, x0: 1000, y1: 2000, res: 1, data, nodata: -1, scale: 0.1, epsg: 32649 };
}
const square = (x0: number, y0: number, s: number) => [x0, y0, x0 + s, y0, x0 + s, y0 + s, x0, y0 + s];

test('lonLatToUtm matches published UTM 49N coordinates', () => {
  // central meridian 111 E: x = 500000 on it; the equator has y = 0
  const [x0, y0] = lonLatToUtm(0, 111, 49);
  assert.ok(Math.abs(x0 - 500000) < 1e-6 && Math.abs(y0) < 1e-6);
  // Against the project's own transverse Mercator (scale 1 at 110.3445 E): a 5 km segment near Kuching, ~72 km west of
  // the UTM central meridian, must come out k = 0.9996 x (1 + x^2 / 2R^2) = 0.99966 times as long in UTM.
  const a = [1.53, 110.33], b = [1.56, 110.36];
  const [ua, ub] = [lonLatToUtm(a[0], a[1]), lonLatToUtm(b[0], b[1])];
  const [wa, wb] = [geoToWorld(a[0], a[1]), geoToWorld(b[0], b[1])];
  const k = Math.hypot(ub[0] - ua[0], ub[1] - ua[1]) / Math.hypot(wb[0] - wa[0], wb[1] - wa[1]);
  assert.ok(Math.abs(k - 0.99966) < 2e-5, `scale ${k}`);
  // and north stays north: the grid convergence here is ~0.02 degrees
  const ang = Math.atan2(ub[0] - ua[0], ub[1] - ua[1]) - Math.atan2(wb[0] - wa[0], -(wb[1] - wa[1]));
  assert.ok(Math.abs(ang) < 0.001, `rotation ${ang}`);
});

test('sampleRing reads the pixel centres inside a footprint, inset first, then all, then the centroid', () => {
  const r = block(); // block covers x 1005..1015, y 1985..1995
  const full = sampleRing(r, square(1005, 1985, 10), { inset: 1.5, minPixels: 4 });
  assert.equal(full.mode, 'inset');
  assert.equal(full.inside, 100);
  assert.equal(full.values.length, 64, '8 x 8 centres at least 1.5 m inside the edge');
  assert.ok(full.values.every((v) => Math.abs(v - 12) < 1e-9));
  const small = sampleRing(r, square(1006, 1986, 3), { inset: 1.5, minPixels: 4 });
  assert.equal(small.mode, 'inside', 'a 3 m footprint has no pixel 1.5 m inside: every inside pixel is used');
  assert.equal(small.values.length, 9);
  const tiny = sampleRing(r, square(1006.6, 1986.6, 0.3));
  assert.equal(tiny.mode, 'centroid');
  assert.deepEqual(tiny.values, [12]);
  const edge = sampleRing(r, square(1000, 1999, 1));
  assert.equal(edge.nodata, 1, 'nodata pixels are counted, not returned');
  assert.equal(samplePoint(r, 999, 1990), null, 'outside the raster');
  const hole = sampleRing(r, square(1005, 1985, 10), { holes: [square(1007, 1987, 6)] });
  assert.equal(hole.values.length, 64, 'holes are left out');
});

test('quantile interpolates and is robust to one tall neighbour', () => {
  assert.equal(quantile([3, 1, 2], 0.5), 2);
  assert.equal(quantile([1, 2, 3, 4], 0.75), 3.25);
  assert.equal(quantile([6, 6, 6, 6, 6, 6, 40], 0.5), 6);
  assert.ok(Number.isNaN(quantile([], 0.5)));
});

test('writeGeoTiff output reads back with the same values, georeference and nodata', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'r1-'));
  try {
    const r = block();
    const f = join(dir, 'b.tif');
    writeGeoTiff(f, r, 'test');
    const back = await readGeoTiff(f, 0, 0.1);
    assert.equal(back.width, 20);
    assert.equal(back.x0, 1000);
    assert.equal(back.y1, 2000);
    assert.equal(back.res, 1);
    assert.equal(back.nodata, -1);
    assert.equal(back.epsg, 32649);
    assert.deepEqual([...back.data], [...r.data]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a measured height becomes whole storeys of the type, within half a storey of the measurement', () => {
  for (let hash = 0; hash < 160; hash += 16) {
    const s = massing('shophouse', hash, 300, 14.2, true, true);
    assert.equal(s.storeys, 4);
    assert.ok(Math.abs(s.height - 14.2) <= 3.3 / 2 + 1e-9);
    assert.equal(s.ground, 3.9);
    const h = massing('house', hash, 120, 7.4, true, true); // a pitched roof: eaves about 1.1 m below the median
    assert.equal(h.storeys, 2);
    const k = massing('kampung', hash, 80, 5.2, true, true);
    assert.equal(k.storeys, 1);
    assert.ok(k.stilt >= 1.5, 'kampung houses keep their stilts');
    assert.equal(massing('midrise', hash, 900, 60, true, true).storeys, 18);
    assert.equal(massing('shed', hash, 20, 2.4, true, true).storeys, 1, 'never below one storey');
  }
  assert.equal(massing('worship', 0, 900, 17, true, true).height, 17, 'worship and civic forms keep the height itself');
  assert.equal(massing('shophouse', 3, 300, 14.2, false, false).storeys, massing('shophouse', 3, 300, 99, false, false).storeys, 'the guess ignores the data default');
});

test('a measured height is believed for a block only above 18 m', () => {
  const ev = (o: Partial<TypeEvidence>): TypeEvidence => ({
    kind: 'generic', arch: 'unknown', ml: true, area: 300, long: 20, short: 15, rect: 1, height: 16, heightKnown: true, measured: true,
    kampung: false, waterDist: Infinity, majorDist: 20, roadDist: 12, ...o,
  });
  assert.equal(classifyBuildingType(ev({})).type, 'shophouse', '16 m measured on a main road: a 4-storey row');
  assert.equal(classifyBuildingType(ev({ height: 24 })).type, 'midrise');
  assert.equal(classifyBuildingType(ev({ measured: false })).type, 'midrise', 'a mapped 16 m is still believed');
  assert.equal(classifyBuildingType(ev({ kind: 'house', ml: false, height: 11 })).type, 'midrise', 'a residential footprint measured over 10 m is a block of flats');
  assert.equal(classifyBuildingType(ev({ kind: 'house', ml: false, height: 8, area: 120, long: 12, short: 10 })).type, 'house');
  assert.equal(classifyBuildingType(ev({ height: 4.8 })).type, 'house', 'a measured single storey on a main road is not a shophouse row');
  assert.equal(classifyBuildingType(ev({ height: 4.8, area: 600, long: 30, short: 20 })).type, 'warehouse');
  assert.equal(classifyBuildingType(ev({ height: 7.5 })).type, 'shophouse', 'two storeys still are');
});

function chunk(bs: Partial<BuildingData>[]): ChunkData {
  const r = [[0, 0, 1500, 0, 1500, 1200, 0, 1200]];
  return {
    v: 1, cx: 4, cz: -20, terrain: [], water: [], shore: [], roads: [], areas: [], trees: [], decks: [], pdecks: [], names: [],
    buildings: bs.map((b, i) => ({ id: 1000 + i, r, h: 700, hs: 2, k: BUILDING_KINDS.indexOf('generic'), ...b })),
  } as unknown as ChunkData;
}

test('patchMeasuredHeights: defaults take the measurement; tags, landmarks, rows and hand-built places do not', () => {
  setHeights(true);
  try {
    const c = chunk([{ oh: 1850 }, { oh: 1850, hs: 1, h: 1090 }, { oh: 1850, lm: 'x' }, { oh: 1850, a: { c: 1, f: [0], lv: 3 } }, {}, { id: 249608123, oh: 1850 }]);
    patchMeasuredHeights(c);
    const [a, tagged, lm, row, none, viv] = c.buildings;
    assert.equal(a.h, 1850); assert.equal(a.hs, 3);
    assert.equal(tagged.h, 1090); assert.equal(tagged.hs, 1);
    assert.equal(lm.h, 700); assert.equal(row.h, 700); assert.equal(none.h, 700); assert.equal(viv.h, 700, 'Vivacity keeps its own height');
    patchMeasuredHeights(c);
    assert.equal(a.h, 1850, 'idempotent');
    const t = typedBuildings(c).get(a.id)!;
    assert.ok(t.storeys >= 5 && Math.abs(t.height - 18.5) <= 3.4, `typed ${t.type} ${t.storeys} storeys ${t.height} m`);
    setHeights(false);
    const off = chunk([{ oh: 1850 }]);
    patchMeasuredHeights(off);
    assert.equal(off.buildings[0].h, 700, '?heights=0 keeps the guess');
  } finally { setHeights(null); }
});

test('flag `heights`: on by default in a browser, ?heights=0 turns it off, off under node', () => {
  assert.equal(parseFlags('').heights, true);
  assert.equal(parseFlags('?heights=0').heights, false);
  assert.equal(parseFlags('', false).heights, false);
  assert.equal(heightsEnabled(), false);
});
