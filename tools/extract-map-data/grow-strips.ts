// Grow the cached source data onto a larger DATA_BBOX without refreshing what is already cached (S1: one chunk row north
// and one column west for roundabouts 40, 41 and 53). The new area is split into strips (new bbox minus the cached one);
// for each strip the same Overpass queries (overpass-queries.ts) and the same Overture release are fetched, and only the
// elements / features not already in the cache are appended. Cached elements come first and win, so the old map keeps
// its OSM data and footprints exactly; a way already cached keeps its cached version even if the strip's copy is newer.
// Usage: node tools/extract-map-data/grow-strips.ts [--dry] [--min-base=ISO] [--overture-cli=path]
//   --overture-cli  the overturemaps executable (default: data-src/venv, then PATH; see fetch-overture.ts)
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { DATA_BBOX } from '../../src/world/config.ts';
import { GROUPS, bboxText, groupQuery, poiQuery, streetQuery, minBase, overpass, type BBox } from './overpass-queries.ts';

const dry = process.argv.includes('--dry');
const MIN_BASE = minBase(process.argv);
const OSM = 'data-src/osm', OVT = 'data-src/overture';
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

const old: BBox = readJson(`${OSM}/kuching.meta.json`).bbox;
const nb: BBox = DATA_BBOX;
if (nb.south > old.south || nb.west > old.west || nb.north < old.north || nb.east < old.east) {
  throw new Error(`DATA_BBOX ${JSON.stringify(nb)} does not contain the cached bbox ${JSON.stringify(old)}: grow-strips only grows`);
}
// New area = new bbox minus old: full-width strips north and south, then west and east strips of the old height.
const strips: (BBox & { side: string })[] = [];
if (nb.north > old.north) strips.push({ side: 'north', south: old.north, west: nb.west, north: nb.north, east: nb.east });
if (nb.south < old.south) strips.push({ side: 'south', south: nb.south, west: nb.west, north: old.south, east: nb.east });
if (nb.west < old.west) strips.push({ side: 'west', south: old.south, west: nb.west, north: old.north, east: old.west });
if (nb.east > old.east) strips.push({ side: 'east', south: old.south, west: old.east, north: old.north, east: nb.east });
if (!strips.length) { console.log('DATA_BBOX equals the cached bbox: nothing to grow.'); process.exit(0); }
for (const s of strips) console.log(`strip ${s.side}: ${bboxText(s)}`);

/** Split a strip into tiles no larger than fetch-osm.ts's (0.0217 x 0.0225 degrees). */
function tiles(b: BBox): BBox[] {
  const nx = Math.max(1, Math.ceil((b.east - b.west) / 0.0217 - 1e-6)), ny = Math.max(1, Math.ceil((b.north - b.south) / 0.0225 - 1e-6));
  const out: BBox[] = [];
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const s = b.south + (iy * (b.north - b.south)) / ny, w = b.west + (ix * (b.east - b.west)) / nx;
    out.push({ south: s, west: w, north: s + (b.north - b.south) / ny, east: w + (b.east - b.west) / nx });
  }
  return out;
}
if (dry) { for (const s of strips) console.log(`  ${s.side}: ${tiles(s).length} tiles x ${Object.keys(GROUPS).length} groups`); process.exit(0); }

const key = (el: any) => el.type[0] + el.id;
let kuchingMeta: { added: number; oldest: string | null; newest: string | null; elements: number } | null = null;
const report: any = { grownAt: new Date().toISOString(), from: old, to: nb, strips: strips.map((s) => ({ side: s.side, bbox: bboxText(s) })), osm: {}, overture: {} };

// --- OpenStreetMap: the four feature groups, tiled like fetch-osm.ts, cached as parts named by their own bbox ---------
{
  const cache = readJson(`${OSM}/kuching.json`);
  const seen = new Set<string>(cache.elements.map(key));
  const n0 = cache.elements.length;
  let oldest: string | null = null, newest: string | null = null;
  for (const group of Object.keys(GROUPS)) {
    for (const strip of strips) for (const t of tiles(strip)) {
      const bb = bboxText(t);
      const part = `${OSM}/parts/${group}_${bb.replace(/,/g, '_')}.json`;
      const cached = existsSync(part) ? readJson(part) : null;
      let json: any;
      if (cached && !((cached.osm3s?.timestamp_osm_base ?? '') < MIN_BASE)) json = cached;
      else {
        console.log(`Fetching ${group} ${strip.side} ${bb} ...`);
        json = await overpass(groupQuery(group, bb), { min: MIN_BASE });
        writeFileSync(part, JSON.stringify(json));
        await new Promise((r) => setTimeout(r, 1500));
      }
      const base = json.osm3s?.timestamp_osm_base ?? null;
      if (base) { oldest = !oldest || base < oldest ? base : oldest; newest = !newest || base > newest ? base : newest; }
      let added = 0;
      for (const el of json.elements) if (!seen.has(key(el))) { seen.add(key(el)); cache.elements.push(el); added++; }
      console.log(`  ${group} ${strip.side} ${bb}: ${json.elements.length} elements, ${added} new (base ${base})`);
    }
  }
  writeFileSync(`${OSM}/kuching.json`, JSON.stringify(cache));
  // (kuching.meta.json's bbox is what every cache's strips are worked out from: it is written last, once all caches have
  // grown, so a run that fails part-way is simply run again; every append skips what is already cached)
  kuchingMeta = { added: cache.elements.length - n0, oldest, newest, elements: cache.elements.length };
  report.osm.kuching = { before: n0, after: cache.elements.length, oldest, newest };
  console.log(`kuching.json: ${n0} -> ${cache.elements.length} elements (strip bases ${oldest} .. ${newest})`);
}

// --- POIs and bus stops: one request per strip, appended -------------------------------------------------------------
for (const [file, q] of [['pois', poiQuery], ['street', streetQuery]] as const) {
  const p = `${OSM}/${file}.json`;
  if (!existsSync(p)) { console.log(`${p} missing: skipped (its fetcher builds it for the whole bbox)`); continue; }
  const cache = readJson(p);
  const seen = new Set<string>(cache.elements.map(key));
  const n0 = cache.elements.length;
  const bases: string[] = [];
  for (const strip of strips) {
    // the same bbox text as the fetcher (plain numbers, not fixed to 6 decimals)
    const json = await overpass(q(`${strip.south},${strip.west},${strip.north},${strip.east}`), { min: MIN_BASE, attempts: 6 });
    if (json.osm3s?.timestamp_osm_base) bases.push(json.osm3s.timestamp_osm_base);
    for (const el of json.elements) if (!seen.has(key(el))) { seen.add(key(el)); cache.elements.push(el); }
    await new Promise((r) => setTimeout(r, 1500));
  }
  writeFileSync(p, JSON.stringify(cache));
  const metaP = `${OSM}/${file}.meta.json`;
  const meta = existsSync(metaP) ? readJson(metaP) : {};
  meta.bbox = nb;
  meta.elements = cache.elements.length;
  (meta.grown ??= []).push({ at: report.grownAt, from: old, strips: report.strips, osmBases: bases, added: cache.elements.length - n0 });
  writeFileSync(metaP, JSON.stringify(meta, null, 2));
  report.osm[file] = { before: n0, after: cache.elements.length, bases };
  console.log(`${file}.json: ${n0} -> ${cache.elements.length} elements`);
}

// --- Overture buildings and places: the cached release, per strip, appended by feature id ----------------------------
{
  const arg = process.argv.find((a) => a.startsWith('--overture-cli='))?.slice(15);
  const candidates = [arg, 'data-src/venv/Scripts/overturemaps.exe', 'data-src/venv/bin/overturemaps', 'overturemaps'].filter(Boolean) as string[];
  const cli = candidates.find((c) => (/[\\/]/.test(c) ? existsSync(c) : spawnSync(c, ['--version'], { stdio: 'ignore', shell: process.platform === 'win32' }).status === 0));
  if (!cli) throw new Error('overturemaps CLI not found (pass --overture-cli=path): the Overture caches must grow with the map');
  const tmp = `${OVT}/grow-tmp`;
  mkdirSync(tmp, { recursive: true });
  for (const [theme, type] of [['buildings', 'building'], ['places', 'place']] as const) {
    const out = `${OVT}/${theme}.geojsonl`;
    if (!existsSync(out)) { console.log(`${out} missing: skipped`); continue; }
    const statePath = `${out}.state`;
    const state = readJson(statePath);
    const release: string = state.last_release;
    const ids = new Set<string>();
    let n0 = 0;
    for (const line of readFileSync(out, 'utf8').split('\n')) if (line.trim()) { ids.add(JSON.parse(line).id); n0++; }
    let added = 0;
    for (const strip of strips) {
      const f = `${tmp}/${theme}-${strip.side}.geojsonl`;
      rmSync(f, { force: true });
      rmSync(`${f}.state`, { force: true });
      const args = ['download', `--bbox=${strip.west},${strip.south},${strip.east},${strip.north}`, '-f', 'geojsonseq', `--type=${type}`, '-r', release, '-o', f];
      console.log(`Running ${cli} ${args.join(' ')} ...`);
      const run = spawnSync(cli, args, { stdio: 'inherit', shell: !/[\\/]/.test(cli) && process.platform === 'win32' });
      if (run.status !== 0 || !existsSync(f)) throw new Error(`Overture ${theme} download for the ${strip.side} strip failed (exit ${run.status}); release ${release} may be gone`);
      let lines = '';
      for (const line of readFileSync(f, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        const id = JSON.parse(line).id;
        if (ids.has(id)) continue;
        ids.add(id);
        lines += line + '\n';
        added++;
      }
      const prev = readFileSync(out, 'utf8');
      appendFileSync(out, (prev.endsWith('\n') || !prev.length ? '' : '\n') + lines);
    }
    state.bbox = { xmin: nb.west, ymin: nb.south, xmax: nb.east, ymax: nb.north };
    (state.grown ??= []).push({ at: report.grownAt, release, strips: report.strips, added });
    writeFileSync(statePath, JSON.stringify(state, null, 2));
    report.overture[theme] = { release, before: n0, after: n0 + added };
    console.log(`${theme}.geojsonl: ${n0} -> ${n0 + added} features (release ${release})`);
  }
  rmSync(tmp, { recursive: true, force: true });
}
// fetch-overture.ts rewrites buildings.meta.json (counts by source, bbox) when the cache exists and the meta does not.
rmSync(`${OVT}/buildings.meta.json`, { force: true });
const ovMeta = spawnSync(process.execPath, ['tools/extract-map-data/fetch-overture.ts'], { stdio: 'inherit' });
if (ovMeta.status !== 0 || !existsSync(`${OVT}/buildings.meta.json`)) throw new Error('fetch-overture.ts did not rewrite buildings.meta.json');
{
  const meta = readJson(`${OSM}/kuching.meta.json`), k = kuchingMeta!;
  meta.bbox = nb;
  meta.elements = k.elements;
  (meta.grown ??= []).push({ at: report.grownAt, from: old, strips: report.strips, osmBaseOldest: k.oldest, osmBaseNewest: k.newest, added: k.added });
  writeFileSync(`${OSM}/kuching.meta.json`, JSON.stringify(meta, null, 2));
}
writeFileSync('data-src/grow-report.json', JSON.stringify(report, null, 2));
console.log('Done: data-src/grow-report.json. Next: npm run data:build.');
