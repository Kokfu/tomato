// S2: compare two generated chunk sets (e.g. the committed pre-S2 chunks against the regenerated ones), chunk by
// chunk: which top-level parts differ, and for roads / buildings / areas which ids were added, removed or changed.
// Usage: node tools/dev/s2-chunk-diff.mts <oldChunksDir> <newChunksDir> [--out=diff.json] [--osm-old=a.json --osm-new=b.json]
// With --osm-old / --osm-new (two OSM extracts), each changed OSM way id is checked against the extracts: "osm" if the
// way's tags or geometry differ between the two extracts (a newer OSM edit), "same-osm" if they do not.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';

const [oldDir, newDir, ...rest] = process.argv.slice(2);
const opt = (k: string) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const out = opt('out');
const osmOld = opt('osm-old'), osmNew = opt('osm-new');
const wayIndex = (p: string) => {
  const m = new Map<number, string>();
  for (const e of JSON.parse(readFileSync(p, 'utf8')).elements) if (e.type === 'way') m.set(e.id, JSON.stringify([e.tags, e.geometry]));
  return m;
};
const wo = osmOld ? wayIndex(osmOld) : null, wn = osmNew ? wayIndex(osmNew) : null;
const osmChanged = (id: number) => (wo && wn ? (wo.get(id) !== wn.get(id) ? 'osm' : 'same-osm') : '?');

/** Canonical JSON (keys sorted): generator steps may write the same record with its keys in another order. */
const stable = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));
const byId = (list: any[] | undefined) => {
  const m = new Map<string, string>();
  (list ?? []).forEach((x, i) => m.set(String(x.id ?? `#${i}`), stable(x)));
  return m;
};
/**
 * Order-free form of a chunk: record names resolved to strings (`n` indexes the chunk's own name table, whose order
 * follows the OSM extract's element order), furniture as a sorted list of 5-int records, id-less lists (areas, medians,
 * trees, decks) sorted, roads and buildings sorted by id. Two chunks equal in this form draw the same things.
 */
function norm(d: any): any {
  const names: string[] = d.names ?? [];
  const nm = (x: any) => (x && typeof x === 'object' && typeof x.n === 'number' ? { ...x, n: names[x.n] } : x);
  const sortBy = (list: any[]) => list.map((x) => [stable(x), x] as const).sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0)).map((p) => p[1]);
  const o: any = { ...d };
  for (const k of ['roads', 'buildings']) if (Array.isArray(o[k])) o[k] = sortBy(o[k].map(nm));
  for (const k of ['areas', 'med', 'trees', 'ptrees', 'decks', 'pdecks', 'water', 'shore']) if (Array.isArray(o[k])) o[k] = sortBy(o[k].map(nm));
  // furniture: a street-name sign's extra is a name index (resolved); a signal's extra is the junction's number in
  // signals.json, renumbered whenever junctions are added anywhere (dropped)
  if (Array.isArray(o.furn)) {
    const f: (number | string)[][] = [];
    for (let i = 0; i < o.furn.length; i += 5) { const r: (number | string)[] = o.furn.slice(i, i + 5); if (r[0] === 2) r[4] = names[r[4] as number]; if (r[0] === 1) r[4] = 0; f.push(r); }
    o.furn = sortBy(f);
  }
  if (Array.isArray(o.names)) o.names = [...o.names].sort();
  if (o.ctx && typeof o.ctx === 'object') o.ctx = Object.fromEntries(Object.entries(o.ctx).map(([k, v]) => [k, Array.isArray(v) ? sortBy(v) : v]));
  return o;
}
const summary: Record<string, any> = {};
const totals = { same: 0, differ: 0, onlyOld: 0, onlyNew: 0, parts: {} as Record<string, number>, reasons: {} as Record<string, number> };
const oldKeys = readdirSync(oldDir).filter((f) => f.endsWith('.json'));
const newKeys = new Set(readdirSync(newDir).filter((f) => f.endsWith('.json')));
for (const f of oldKeys) {
  const key = f.replace('.json', '');
  if (!newKeys.has(f)) { totals.onlyOld++; summary[key] = 'only-old'; continue; }
  const a = readFileSync(`${oldDir}/${f}`, 'utf8'), b = readFileSync(`${newDir}/${f}`, 'utf8');
  const A = norm(JSON.parse(a)), B = norm(JSON.parse(b)), parts: Record<string, any> = {};
  if (a === b || stable(A) === stable(B)) { totals.same++; continue; }
  totals.differ++;
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (stable(A[k]) === stable(B[k])) continue;
    totals.parts[k] = (totals.parts[k] ?? 0) + 1;
    if (['roads', 'buildings', 'areas'].includes(k) && Array.isArray(A[k])) {
      const ma = byId(A[k]), mb = byId(B[k]);
      const added = [...mb.keys()].filter((i) => !ma.has(i)), removed = [...ma.keys()].filter((i) => !mb.has(i));
      const changed = [...ma.keys()].filter((i) => mb.has(i) && ma.get(i) !== mb.get(i));
      const why: Record<string, number> = {};
      for (const i of [...added, ...removed, ...changed]) { const n = Number(i); const r = Number.isFinite(n) && n > 0 && n < 2 ** 52 ? osmChanged(n) : 'ml-or-synthetic'; why[r] = (why[r] ?? 0) + 1; totals.reasons[`${k}:${r}`] = (totals.reasons[`${k}:${r}`] ?? 0) + 1; }
      parts[k] = { added: added.length, removed: removed.length, changed: changed.length, why, sample: [...added.slice(0, 3).map((i) => `+${i}`), ...removed.slice(0, 3).map((i) => `-${i}`), ...changed.slice(0, 3).map((i) => `~${i}`)] };
    } else parts[k] = true;
  }
  summary[key] = parts;
}
for (const f of newKeys) if (!existsSync(`${oldDir}/${f}`)) totals.onlyNew++;
console.log(JSON.stringify(totals, null, 1));
if (out) writeFileSync(out, JSON.stringify({ totals, chunks: summary }, null, 1));
