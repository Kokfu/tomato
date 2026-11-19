// G1: read-only validator for the `restrictions` key of the car routing graph. Writes nothing (stdout only);
// exits 1 when there are errors.
//
//   node tools/validate-geography/validate-restrictions.ts [--graph public/data/kuching/drive-graph.json]
//                                                          [--compare-ref <osm-extract.json>]
//
// Checks: schema, arc index ranges, continuity of each arc sequence at shared graph nodes, one-way legality,
// duplicates, conflicting only_* obligations, counts by status (with relation ids), and that the provenance sha256
// matches data-src/osm/kuching-restrictions.json (and its .meta.json).
// LIMITATION: this standalone validator cannot see the OSM lineage (which OSM ways each graph edge was built from), so it
// does NOT verify that the from / to / via way ids match the arcs on ordinary edges (only on bridge edges via graph.ways).
// That member mapping is enforced at BUILD time (compile-restrictions.ts verifyMembers, run by build-graph.ts --restrictions
// before anything is written). The validator checks topology, continuity, one-way legality, bridge-edge ways, obligations
// (only_* / no_*), counts, provenance and date pins.
// --compare-ref lists every relation id added / removed / changed against another Overpass extract (comparison only).
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { validateRestrictionsGraph, compareExtracts, dedupe } from '../generate-world/compile-restrictions.ts';
import type { RestrictionsKey, ProvenanceInputs } from '../generate-world/compile-restrictions.ts';

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
export const DATA_FILE = 'data-src/osm/kuching-restrictions.json';
export const META_FILE = 'data-src/osm/kuching-restrictions.meta.json';
const ROAD_META = 'data-src/osm/kuching.meta.json';
const graphPath = arg('--graph') ?? 'public/data/kuching/drive-graph.json';

/** Reads the data-src files for the pure provenance / date-pin checks (a present but unparsable file is a problem, not a crash). */
function readInputs(problems: string[]): ProvenanceInputs {
  const readJson = (f: string): { present: boolean; json?: any } => {
    if (!existsSync(f)) return { present: false };
    try { return { present: true, json: JSON.parse(readFileSync(f, 'utf8')) }; } catch (e) { problems.push(`${f} is present but not valid JSON: ${(e as Error).message}`); return { present: true }; }
  };
  const data = readJson(DATA_FILE), meta = readJson(META_FILE), road = readJson(ROAD_META);
  return {
    data: { present: data.present, sha256: existsSync(DATA_FILE) ? createHash('sha256').update(readFileSync(DATA_FILE)).digest('hex') : undefined, datePin: data.json?.datePin },
    meta: { present: meta.present, json: meta.json },
    road: { present: road.present, osmBaseTimestamp: road.json?.osmBaseTimestamp },
  };
}

/** R5: the comparison itself is the pure compareExtracts (validated element list, entries reported by index, never a throw). */
function compareRef(refPath: string): void {
  const load = (f: string): unknown => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.log(`  ${f}: cannot be read as JSON (${(e as Error).message})`); return undefined; } };
  for (const line of compareExtracts(DATA_FILE, load(DATA_FILE), refPath, load(refPath))) console.log(line);
}
/** Print at most `max` lines of a list; the validation result never depends on this limit. */
function printLimited(label: string, list: string[], max: number): void {
  for (const m of list.slice(0, max)) console.log(`  ${label}: ${m}`);
  if (list.length > max) console.log(`  ... and ${list.length - max} more ${label.toLowerCase()}s (total ${list.length})`);
}

const graph = JSON.parse(readFileSync(graphPath, 'utf8'));
const fileProblems: string[] = [];
const result = validateRestrictionsGraph(graph, readInputs(fileProblems));
const rep = result.report;
const errors = dedupe([...result.errors, ...fileProblems]);
console.log(`validate-restrictions: ${graphPath}`);
const readable = rep.present && !rep.errors.some((e) => e.startsWith('unsupported restrictions.v') || e.startsWith('restrictions is not'));
for (const s of result.info) console.log(`  info: ${s}`);
if (readable) {
  const r = graph.restrictions as RestrictionsKey;
  const ids = (l: number[]) => (l.length ? `[${l.join(', ')}]` : '[]');
  console.log(`  supported: ${rep.status.supported.length} ${ids(rep.status.supported)}`);
  for (const st of ['excluded', 'malformed', 'unmapped'] as const) console.log(`  ${st}: ${rep.status[st].length} ${ids(rep.status[st])}`);
  for (const [reason, l] of Object.entries(rep.byReason)) console.log(`    ${reason}: ${l.length} ${ids(l)}`);
  console.log(`  by value: ${JSON.stringify(rep.byValue)}`);
  console.log(`  by via kind: node ${rep.byKind.node}, one way ${rep.byKind.way1}, two ways ${rep.byKind.way2}, three or more ${rep.byKind.wayMore}`);
  const gz = (s: string) => gzipSync(Buffer.from(s), { level: 9 }).length;
  const keyText = JSON.stringify(r), { restrictions: _drop, ...rest } = graph;
  const baseText = JSON.stringify(rest);
  console.log(`  size: restrictions key ${keyText.length} B raw, ${gz(keyText)} B gzip-9; graph without key ${baseText.length} B raw, ${gz(baseText)} B gzip-9; graph with key ${JSON.stringify(graph).length} B raw, ${gz(JSON.stringify(graph))} B gzip-9`);
  console.log(`  provenance: osm_base ${r.provenance?.osmBase}, date pin ${r.provenance?.datePin}, compiler ${r.provenance?.compiler}`);
}
for (const w of result.warnings) console.log(`  warning: ${w}`);
printLimited('ERROR', errors, 100); // display limit only: all errors are in the report and the exit code counts all of them
const refPath = arg('--compare-ref');
if (refPath) compareRef(refPath);
console.log(`validate-restrictions: ${errors.length} error(s), ${result.warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
