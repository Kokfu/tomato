// G1: compiles OSM turn-restriction relations onto the car routing graph (drive-graph.json) as METADATA only,
// and holds the read-only checks shared by the validator and the tests. No side effects on import.
//
// Directed-arc encoding (the only encoding used by `restrictions.rules`):
//   graph edge e has the six integers edges[6e .. 6e+5] = [a, b, type, flags, name, shapeCount] (see Router.ts GraphFile).
//   arc = 2*e     : travel along edge e from node a to node b (the stored geometry order)
//   arc = 2*e + 1 : travel along edge e from node b to node a (only legal when flag EDGE_ONEWAY (4) is NOT set)
//   tail(arc) = (arc even) ? a : b       head(arc) = (arc even) ? b : a
//   A compiled sequence [arc0, arc1, ...] is continuous: head(arc[i]) === tail(arc[i+1]) (graph node index).
//   arc0 is the "from" approach, the last arc is the "to" departure, arcs in between are the via ways.
//   A same-way U-turn at a dead end / loop is [2e, 2e+1].
//
// Segment lineage: the builder records, per edge (in a -> b order), the OSM node ids and the OSM way id of every
// source segment. It is used only here; the graph arrays, node and edge numbering are unchanged.
import type { GraphFile } from '../../src/ui/Router.ts';

export const RESTRICTIONS_VERSION = 1;
export const COMPILER_VERSION = 'g1.1';

export interface OsmWay { id: number; nodes: number[]; tags: Record<string, string> }
export interface RelMember { type: string; ref: number; role: string }
export interface RestrictionRel { id: number; version?: number | null; timestamp?: string | null; members: RelMember[]; tags: Record<string, string> }
export interface RestrictionData { relations: RestrictionRel[]; ways: Map<number, OsmWay>; /** node ids present in the extract: REQUIRED, a via node absent from it makes the relation malformed (R3-D) */ nodes: Set<number> }

export interface LineageEdge {
  /** OSM node ids a ... b (mid nodes included), `ways.length + 1` entries. */
  nodes: number[];
  /** OSM way id of each source segment, in a -> b order. */
  ways: number[];
  oneway: boolean;
}
export interface Lineage {
  edges: LineageEdge[];
  /**
   * Segments dropped by the builder's duplicate rule (two ways over one node pair): `way` resolves like `keptWay`.
   * `a -> b` is the dropped segment's own direction of travel. `oneway` (default false) says its attribute is directed;
   * then ONLY the a -> b occurrence is aliased, never the reverse (D1).
   */
  alias: { way: number; keptWay: number; a: number; b: number; oneway?: boolean }[];
}

export interface Provenance {
  source: string; sha256: string; osmBase: string | null; datePin: string; query: string; compiler: string;
}
/** [relationId, valueIndex, viaKind (0 node, 1 way), fromWay, toWay, via (node id | ordered way ids), arcs]. */
export type Rule = [number, number, 0 | 1, number, number, number | number[], number[]];
/** [relationId, relation type, restriction value, reason code]. */
export type Excluded = [number, string, string, string];
export interface RestrictionsKey {
  v: number;
  provenance: Provenance;
  values: string[];
  rules: Rule[];
  excluded: Excluded[];
  counts: { relations: number; supported: number; excluded: number; malformed: number; unmapped: number; byReason: Record<string, number> };
}

export type Status = 'supported' | 'excluded' | 'malformed' | 'unmapped';
/** Reason code -> status. */
export const REASON_STATUS: Record<string, Exclude<Status, 'supported'>> = {
  malformed_missing_member: 'malformed',
  malformed_via: 'malformed',
  malformed_unknown_role: 'malformed',
  /** a members entry is not an object with a string type, string role and integer ref (R2-D4) */
  malformed_member_shape: 'malformed',
  disconnected: 'malformed',
  needs_member_split: 'malformed',
  ambiguous_chain: 'malformed',
  oneway_contradiction: 'excluded',
  unsupported_tag: 'excluded',
  interior_to_edge: 'excluded',
  outside_graph: 'unmapped',
  way_absent_from_cache: 'unmapped',
  way_changed_in_cache: 'unmapped',
  ambiguous_mapping: 'unmapped',
};
export const SUPPORTED_VALUES = new Set([
  'no_left_turn', 'no_right_turn', 'no_straight_on', 'no_u_turn', 'only_left_turn', 'only_right_turn', 'only_straight_on', 'only_u_turn',
]);

/**
 * D3: roads and rules must come from one OSM moment. Pure; returns one message per violation (empty = consistent).
 * Pins: the extract's own `datePin`, the restriction meta `datePin`, the road cache meta `osmBaseTimestamp` and, when a
 * graph is being validated, `restrictions.provenance.datePin`. Every pin that is given must be a timestamp and equal
 * to the road cache timestamp; `extract`, `meta` and `road` are required (`graph` is optional).
 */
export function checkDatePins(p: { extract?: unknown; meta?: unknown; road?: unknown; graph?: unknown }): string[] {
  const errs: string[] = [];
  const ok = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v);
  const names: [string, unknown, boolean][] = [
    ['extract datePin (kuching-restrictions.json)', p.extract, true],
    ['restriction meta datePin (kuching-restrictions.meta.json)', p.meta, true],
    ['road cache osmBaseTimestamp (kuching.meta.json)', p.road, true],
    ['graph restrictions.provenance.datePin', p.graph, false],
  ];
  for (const [n, v, required] of names) if (v === undefined ? required : !ok(v)) errs.push(`${n} is ${v === undefined ? 'missing' : `not a timestamp: ${JSON.stringify(v)}`}`);
  if (errs.length) return errs;
  for (const [n, v] of names) if (v !== undefined && v !== p.road) errs.push(`${n} ${v} != road cache osmBaseTimestamp ${p.road}: roads and rules must come from the same OSM moment`);
  return errs;
}

export interface PinSource { /** is the file / key there at all? */ present: boolean; /** its date field, when present */ value?: unknown }
/**
 * R2-D3: validator-side pin comparison. Every AVAILABLE pin is compared pairwise; an absent file only removes its own pin.
 * A present file whose field is missing or not a timestamp is an error (distinct from "absent").
 */
export function compareDatePins(p: { extract: PinSource; meta: PinSource; road: PinSource; graph: PinSource }): { errors: string[]; notes: string[] } {
  const errors: string[] = [], notes: string[] = [];
  const label: Record<string, string> = {
    extract: 'extract datePin (kuching-restrictions.json)', meta: 'restriction meta datePin (kuching-restrictions.meta.json)',
    road: 'road cache osmBaseTimestamp (kuching.meta.json)', graph: 'graph restrictions.provenance.datePin',
  };
  const have: [string, string][] = [];
  for (const k of ['extract', 'meta', 'road', 'graph'] as const) {
    const s = p[k];
    if (!s.present) { notes.push(`${label[k]}: not available, not compared`); continue; }
    if (typeof s.value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s.value)) { errors.push(`${label[k]}: file present but the field is ${s.value === undefined ? 'missing' : `not a timestamp (${JSON.stringify(s.value)})`}`); continue; }
    have.push([k, s.value]);
  }
  for (let i = 0; i < have.length; i++) for (let j = i + 1; j < have.length; j++) {
    if (have[i][1] !== have[j][1]) errors.push(`date pin mismatch: ${label[have[i][0]]} ${have[i][1]} != ${label[have[j][0]]} ${have[j][1]}`);
  }
  return { errors, notes };
}

export interface ProvenanceInputs {
  data: { present: boolean; sha256?: string; datePin?: unknown };
  meta: { present: boolean; json?: any };
  road: { present: boolean; osmBaseTimestamp?: unknown };
}
/**
 * Pure provenance check of a graph's `restrictions.provenance` against the data-src files (the CLI reads the files).
 * R3-C: the date-pin comparison runs whatever the digest field holds, so a missing provenance.sha256 never hides a pin error.
 */
export function checkProvenanceInputs(prov: any, inp: ProvenanceInputs): { errors: string[]; warnings: string[]; info: string[] } {
  const errors: string[] = [], warnings: string[] = [], info: string[] = [];
  const dataFile = 'data-src/osm/kuching-restrictions.json', metaFile = 'data-src/osm/kuching-restrictions.meta.json';
  if (inp.data.present && inp.data.sha256 !== undefined) {
    if (typeof prov?.sha256 !== 'string') errors.push('provenance.sha256 missing or not a string'); // same text as the schema check, so it is printed once
    else if (inp.data.sha256 !== prov.sha256) errors.push(`provenance.sha256 ${prov.sha256} != sha256(${dataFile}) ${inp.data.sha256}`);
    else info.push(`provenance.sha256 matches ${dataFile}`);
  } else warnings.push(`${dataFile} not found (data-src is gitignored): provenance hash not verified`);
  if (inp.meta.present && inp.meta.json) {
    if (inp.data.sha256 !== undefined && inp.meta.json.sha256 !== inp.data.sha256) errors.push(`${metaFile} sha256 ${inp.meta.json.sha256} != data file ${inp.data.sha256}`);
    for (const k of ['osmBase', 'datePin', 'query']) if (inp.meta.json[k] !== prov?.[k]) errors.push(`provenance.${k} differs from ${metaFile}`);
  } else if (!inp.meta.present) warnings.push(`${metaFile} not found`);
  const pins = compareDatePins({
    extract: { present: inp.data.present, value: inp.data.datePin }, meta: { present: inp.meta.present, value: inp.meta.json?.datePin },
    road: { present: inp.road.present, value: inp.road.osmBaseTimestamp }, graph: { present: true, value: prov?.datePin },
  });
  errors.push(...pins.errors); warnings.push(...pins.notes);
  return { errors, warnings, info };
}

/**
 * R2-D2b: build-time member verification (needs the OSM lineage, which only the builder has; the standalone validator
 * cannot do this). R3-A: segment-exact. Each arc is expanded to its directed OSM segments (forward arc: ways[i], nodes[i] ->
 * nodes[i+1] ascending; reverse arc: descending, reversed). The expected segment path is derived independently from the way
 * node lists (from way's arriving segment, via ways end to end in member order, to way's leaving segment) and must sit
 * contiguously in the arcs' segments, starting inside the first arc and ending inside the last. A segment matches an expected
 * (way, u, v) when its lineage way is that way, or through a dedup alias scoped to exactly that node pair (and to a->b only
 * when the alias is one-way). For via-node rules the junction is the via node.
 */
export function verifyMembers(key: Pick<RestrictionsKey, 'rules' | 'values' | 'excluded'>, lin: Lineage, data: RestrictionData): string[] {
  const errs: string[] = [];
  // R4-M2: the reference is the SOURCE relation, never the compiled tuple's own fields. Coverage first: every relation in
  // the data appears exactly once across rules + excluded, and nothing else appears.
  const relById = new Map<number, RestrictionRel>();
  for (const r of data.relations) if (r && typeof r === 'object' && !relById.has(r.id)) relById.set(r.id, r); // a non-object entry has no id
  const seen = new Map<number, number>();
  for (const id of [...key.rules.map((r) => r[0]), ...key.excluded.map((x) => x[0])]) seen.set(id, (seen.get(id) ?? 0) + 1);
  for (const [id, n] of seen) {
    if (!relById.has(id)) errs.push(`relation ${id}: appears in the key but not in the source data`);
    if (n > 1) errs.push(`relation ${id}: appears ${n} times across rules and excluded`);
  }
  for (const id of relById.keys()) if (!seen.has(id)) errs.push(`relation ${id}: is in the source data but in neither rules nor excluded`);
  const arcSegs = (arc: number): Seg[] => {
    const ed = lin.edges[arc >> 1];
    const out: Seg[] = [];
    const n = ed.ways.length;
    if (arc & 1) for (let i = n - 1; i >= 0; i--) out.push([ed.ways[i], ed.nodes[i + 1], ed.nodes[i]]);
    else for (let i = 0; i < n; i++) out.push([ed.ways[i], ed.nodes[i], ed.nodes[i + 1]]);
    return out;
  };
  // an actual segment satisfies an expected (way, u, v) directly, or through a dedup alias scoped to that exact node pair
  const matches = (act: Seg, exp: Seg): boolean => {
    if (act[1] !== exp[1] || act[2] !== exp[2]) return false;
    if (act[0] === exp[0]) return true;
    return lin.alias.some((al) => al.way === exp[0] && al.keptWay === act[0]
      && ((al.a === exp[1] && al.b === exp[2]) || (!al.oneway && al.a === exp[2] && al.b === exp[1])));
  };
  for (const rule of key.rules) {
    const [id, , kind, from, to, via, arcs] = rule;
    const tag = `relation ${id}`;
    if (arcs.some((a) => !lin.edges[a >> 1])) { errs.push(`${tag}: an arc names an edge that does not exist`); continue; }
    const src = relById.get(id);
    if (!src) continue; // reported by the coverage check
    // the tuple must equal what the source relation says
    // R5: the SOURCE relation goes through the one strict parser (with the data: every way / the via node must be in the
    // extract); a source that fails it must not appear in rules. Then the tuple is compared with the parser's output.
    const ps = parseRestrictionMembers(src, data);
    if (!ps.ok) { errs.push(`${tag}: the source relation fails the strict member parser (${ps.code}: ${ps.detail}) but was compiled`); continue; }
    let bad = false;
    if (key.values[rule[1]] !== ps.value) { errs.push(`${tag}: compiled value ${JSON.stringify(key.values[rule[1]])} != the relation's restriction ${JSON.stringify(ps.value)}`); bad = true; }
    if (kind !== ps.viaKind) { errs.push(`${tag}: compiled via kind ${kind} != the relation's via kind ${ps.viaKind}`); bad = true; }
    if (from !== ps.from) { errs.push(`${tag}: from way ${from} differs from the relation's from member ${ps.from}`); bad = true; }
    if (to !== ps.to) { errs.push(`${tag}: to way ${to} differs from the relation's to member ${ps.to}`); bad = true; }
    if (JSON.stringify(via) !== JSON.stringify(ps.via)) { errs.push(`${tag}: via ${JSON.stringify(via)} differs from the relation's via members ${JSON.stringify(ps.via)}`); bad = true; }
    if (bad) continue;
    // independent check kept: the expected segment path comes from the way node lists, then is matched against the lineage arcs
    let E: Seg[];
    try { E = expectedPath(ps.from, ps.to, ps.viaKind === 0 ? [ps.via as number] : (ps.via as number[]), ps.viaKind, data); } catch (e) {
      if (!(e instanceof Reject)) throw e;
      errs.push(`${tag}: cannot derive the member path from the extract (${e.code}): from way ${from}, via ${JSON.stringify(via)}, to way ${to}`);
      continue;
    }
    const per = arcs.map(arcSegs);
    const S = per.flat();
    const n0 = per[0].length, nLast = per[per.length - 1].length;
    let ok = false;
    // the expected path must sit contiguously in the arcs' segments: it starts inside the first arc and ends inside the last
    // arc, so every middle arc is covered exactly, and the from / to segments are exactly the arriving / leaving ones
    for (let s = 0; s < n0 && !ok; s++) {
      const e = s + E.length - 1;
      if (e >= S.length || e < S.length - nLast) continue;
      ok = E.every((x, k) => matches(S[s + k], x));
    }
    if (!ok) errs.push(`${tag}: the arcs [${arcs.join(',')}] do not follow the member path (expected OSM segments ${E.map((x) => x.join('>')).join(' ')}; arcs carry ${S.map((x) => x.join('>')).join(' ')})`);
  }
  return errs;
}

/**
 * Expected directed OSM segment path of a restriction, derived from the way node lists only (independent of the compiler's
 * index): the from way's segment arriving at the first junction, every via way end to end in member order, the to way's
 * segment leaving the last junction. Throws Reject on any malformed / ambiguous membership.
 */
function expectedPath(from: number, to: number, via: number[], kind: 0 | 1, data: RestrictionData): Seg[] {
  const F = data.ways.get(from), T = data.ways.get(to);
  const V = kind === 1 ? via.map((v) => data.ways.get(v)) : [];
  if (!F || !T || V.some((w) => !w)) throw new Reject('malformed_missing_member');
  if (kind === 0) {
    const n = via[0];
    return [[F.id, endNeighbour(F, n), n], [T.id, n, endNeighbour(T, n)]];
  }
  const seq = [F, ...(V as OsmWay[]), T];
  const cands = seq.slice(0, -1).map((w, i) => junctionCandidates(w, seq[i + 1]));
  const chains: number[][] = [];
  const rec = (i: number, cur: number[]): void => {
    if (i === cands.length) { chains.push(cur); return; }
    for (const c of cands[i]) if (i === 0 || c !== cur[i - 1]) rec(i + 1, [...cur, c]);
  };
  rec(0, []);
  if (chains.length !== 1) throw new Reject(chains.length ? 'ambiguous_chain' : 'disconnected');
  const c = chains[0];
  const E: Seg[] = [[F.id, endNeighbour(F, c[0]), c[0]]];
  (V as OsmWay[]).forEach((w, i) => E.push(...traverse(w, c[i], c[i + 1])));
  E.push([T.id, c[c.length - 1], endNeighbour(T, c[c.length - 1])]);
  return E;
}

// ---------------------------------------------------------------------------------------------------------------
// Reading the data file
// ---------------------------------------------------------------------------------------------------------------
export function parseRestrictionData(json: { elements: any[] }): RestrictionData {
  const relations: RestrictionRel[] = [];
  const ways = new Map<number, OsmWay>();
  const nodes = new Set<number>(); // R2-D4: node members are checked against the extract's node elements (never stored in the asset)
  for (const el of Array.isArray(json.elements) ? json.elements : []) {
    if (!el || typeof el !== 'object') continue; // never a throw; the entry has no type or id to classify
    if (el.type === 'relation') relations.push({ id: el.id, version: el.version, timestamp: el.timestamp, members: el.members ?? [], tags: el.tags ?? {} });
    else if (el.type === 'way') ways.set(el.id, { id: el.id, nodes: el.nodes ?? [], tags: el.tags ?? {} });
    else if (el.type === 'node') nodes.add(el.id);
  }
  relations.sort((a, b) => a.id - b.id);
  return { relations, ways, nodes };
}

/**
 * Deterministic normalisation of Overpass elements for kuching-restrictions.json (used by fetch-restrictions.ts; pure so it
 * can be tested): fixed key order, editor names / uids / changesets dropped, tags sorted, de-duplicated, sorted by type
 * (relation, way, node) then id. R3-D: a malformed relation member (null, non-object) is KEPT as-is so the compiler can
 * classify it as malformed_member_shape; it never throws.
 */
export function normaliseOverpassElements(raw: any[]): any[] {
  const ORDER: Record<string, number> = { relation: 0, way: 1, node: 2 };
  const sortTags = (t: unknown): Record<string, string> => {
    const o: Record<string, string> = {};
    if (t && typeof t === 'object') for (const k of Object.keys(t as object).sort()) o[k] = (t as Record<string, string>)[k];
    return o;
  };
  const seen = new Set<string>();
  const out: any[] = [];
  for (const el of raw) {
    if (!el || typeof el !== 'object' || !(el.type in ORDER)) continue;
    const k = `${el.type}${el.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (el.type === 'relation') {
      const members = Array.isArray(el.members) ? el.members.map((m: any) => (m && typeof m === 'object' ? { type: m.type, ref: m.ref, role: m.role } : m)) : el.members ?? [];
      out.push({ type: 'relation', id: el.id, version: el.version ?? null, timestamp: el.timestamp ?? null, members, tags: sortTags(el.tags) });
    } else if (el.type === 'way') out.push({ type: 'way', id: el.id, nodes: el.nodes ?? [], tags: sortTags(el.tags) });
    else out.push({ type: 'node', id: el.id, lat: el.lat, lon: el.lon });
  }
  return out.sort((a, b) => ORDER[a.type] - ORDER[b.type] || a.id - b.id);
}

// ---------------------------------------------------------------------------------------------------------------
// Segment index: (way, fromNode, toNode) -> directed arc
// ---------------------------------------------------------------------------------------------------------------
interface Entry { arc: number; idx: number; n: number }
const segKey = (w: number, u: number, v: number) => `${w}_${u}_${v}`;

function buildIndex(lin: Lineage): Map<string, Entry[]> {
  const m = new Map<string, Entry[]>();
  const add = (k: string, e: Entry) => { const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); };
  lin.edges.forEach((ed, e) => {
    const n = ed.ways.length;
    for (let i = 0; i < n; i++) {
      const u = ed.nodes[i], v = ed.nodes[i + 1], w = ed.ways[i];
      add(segKey(w, u, v), { arc: 2 * e, idx: i, n });
      if (!ed.oneway) add(segKey(w, v, u), { arc: 2 * e + 1, idx: i, n });
    }
  });
  for (const al of lin.alias) {
    // Alias exactly the deduplicated directed occurrence; add the reverse only when the attribute is two-way (D1).
    for (const [u, v] of al.oneway ? [[al.a, al.b]] : [[al.a, al.b], [al.b, al.a]]) {
      const src = m.get(segKey(al.keptWay, u, v));
      if (src) for (const e of src) add(segKey(al.way, u, v), e);
    }
  }
  return m;
}
const isLastInTravel = (e: Entry) => (e.arc & 1 ? e.idx === 0 : e.idx === e.n - 1);
const isFirstInTravel = (e: Entry) => (e.arc & 1 ? e.idx === e.n - 1 : e.idx === 0);
const nextInTravel = (a: Entry, b: Entry) => a.arc === b.arc && (a.arc & 1 ? b.idx === a.idx - 1 : b.idx === a.idx + 1);

// ---------------------------------------------------------------------------------------------------------------
// Compiling
// ---------------------------------------------------------------------------------------------------------------
class Reject extends Error {
  code: string;
  constructor(code: string) { super(code); this.code = code; }
}
type Seg = [way: number, from: number, to: number];

function ends(w: OsmWay): number[] {
  const a = w.nodes[0], b = w.nodes[w.nodes.length - 1];
  return a === b ? [a] : [a, b];
}
/** Neighbour of `n` along way `w` when `n` is an end node: `n` -> neighbour (departing) or neighbour -> `n` (arriving). */
function endNeighbour(w: OsmWay, n: number): number {
  const k = w.nodes;
  if (k.length < 2 || k[0] === k[k.length - 1]) throw new Reject('needs_member_split');
  if (k[0] === n) return k[1];
  if (k[k.length - 1] === n) return k[k.length - 2];
  throw new Reject(k.includes(n) ? 'needs_member_split' : 'disconnected');
}
function junctionCandidates(a: OsmWay, b: OsmWay): number[] {
  const eb = new Set(ends(b));
  return ends(a).filter((n) => eb.has(n));
}
function sharesAnyNode(a: OsmWay, b: OsmWay): boolean {
  const s = new Set(a.nodes);
  return b.nodes.some((n) => s.has(n));
}
/** Nodes of `w` walked from end node `from` to its other end, as consecutive segments. */
function traverse(w: OsmWay, from: number, to: number): Seg[] {
  const k = w.nodes;
  const fwd = k[0] === from && k[k.length - 1] === to;
  const seq = fwd ? k : k[k.length - 1] === from && k[0] === to ? [...k].reverse() : null;
  if (!seq) throw new Reject('needs_member_split');
  const out: Seg[] = [];
  for (let i = 1; i < seq.length; i++) out.push([w.id, seq[i - 1], seq[i]]);
  return out;
}

/** A relation member must be an object with string type, string role and integer ref (shared with `--compare-ref`). */
export function isMemberShape(m: unknown): m is RelMember {
  return !!m && typeof m === 'object' && !Array.isArray(m) && typeof (m as RelMember).type === 'string' && typeof (m as RelMember).role === 'string' && Number.isInteger((m as RelMember).ref);
}
/** Ids of relations the strict member parser rejects structurally (a `malformed_*` code; pure; used by `--compare-ref`). */
export function malformedRelationIds(elements: unknown[]): number[] {
  return elements
    .filter((e): e is { id: number } => !!e && typeof e === 'object' && (e as { type?: unknown }).type === 'relation')
    .filter((e) => { const p = parseRestrictionMembers(e); return !p.ok && p.code.startsWith('malformed_'); })
    .map((e) => e.id);
}

/**
 * `--compare-ref` as a pure function (R5): lists relation / way / node ids added, removed or changed between two extract
 * documents. The `elements` array is validated first; null, non-object, typeless or id-less entries are reported by index
 * and skipped. Never throws.
 */
export function compareExtracts(thisName: string, mine: unknown, refName: string, ref: unknown): string[] {
  const lines: string[] = [`\ncompare ${thisName} (this) vs ${refName} (reference)`];
  const scan = (name: string, doc: unknown): any[] => {
    const els = doc && typeof doc === 'object' ? (doc as { elements?: unknown }).elements : undefined;
    if (!Array.isArray(els)) { lines.push(`  ${name}: "elements" is not an array`); return []; }
    const ok: any[] = [];
    els.forEach((e, i) => {
      if (!e || typeof e !== 'object' || Array.isArray(e)) lines.push(`  ${name}: element ${i} is not an object (${JSON.stringify(e)})`);
      else if (e.type !== 'relation' && e.type !== 'way' && e.type !== 'node') lines.push(`  ${name}: element ${i} has no valid type (${JSON.stringify(e.type)})`);
      else if (!Number.isInteger(e.id)) lines.push(`  ${name}: element ${i} (${e.type}) has no integer id`);
      else ok.push(e);
    });
    return ok;
  };
  const b = scan('this', mine), a = scan('reference', ref);
  const norm = (e: any): string =>
    e.type === 'relation' ? JSON.stringify([e.version, (Array.isArray(e.members) ? e.members : [e.members]).map((m: unknown) => (isMemberShape(m) ? [m.type, m.ref, m.role] : ['MALFORMED_MEMBER', m])), Object.entries(e.tags && typeof e.tags === 'object' ? e.tags : {}).sort()])
      : e.type === 'way' ? JSON.stringify([e.nodes, Object.entries(e.tags && typeof e.tags === 'object' ? e.tags : {}).sort()]) : JSON.stringify([e.lat, e.lon]);
  for (const t of ['relation', 'way', 'node']) {
    const am = new Map(a.filter((e) => e.type === t).map((e) => [e.id, norm(e)])), bm = new Map(b.filter((e) => e.type === t).map((e) => [e.id, norm(e)]));
    lines.push(`  ${t}s: reference ${am.size}, this ${bm.size}; added ${JSON.stringify([...bm.keys()].filter((k) => !am.has(k)))}; removed ${JSON.stringify([...am.keys()].filter((k) => !bm.has(k)))}; changed ${JSON.stringify([...bm.keys()].filter((k) => am.has(k) && am.get(k) !== bm.get(k)))}`);
  }
  lines.push(`  relations with malformed members: this ${JSON.stringify(malformedRelationIds(b))}; reference ${JSON.stringify(malformedRelationIds(a))}`);
  const ts = b.filter((e) => e.type === 'relation').map((e) => String(e.timestamp)).sort();
  lines.push(`  newest relation timestamp in this extract: ${ts[ts.length - 1]} (date pin must not be earlier)`);
  return lines;
}
/** Drop repeated lines, keeping first occurrence (the CLI prints each diagnostic once). */
export function dedupe(list: string[]): string[] { return [...new Set(list)]; }

export type ParsedMembers =
  | { ok: true; value: string; viaKind: 0 | 1; from: number; via: number | number[]; to: number }
  | { ok: false; code: string; detail: string };

/**
 * THE single strict structural parser of a restriction relation (R5). Pure; never throws on any input.
 * Used by the compiler's resolver, by the build gate (verifyMembers, on the SOURCE relation) and by the comparator paths.
 * Checks, in this order (each failure keeps the code it always had):
 *   1. `rel` is an object whose `members` is an array of well-shaped members (isMemberShape)      -> malformed_member_shape
 *   2. every role is from | via | to                                                              -> malformed_unknown_role
 *   3. with `data`: every way member is in data.ways and every node member is in data.nodes      -> malformed_missing_member
 *   4. exactly one from, exactly one to, at least one via                                         -> malformed_missing_member
 *   5. from and to are of type way                                                                -> malformed_via
 *   6. via is EXACTLY ONE node, or ONE OR MORE ways in member order (no mix, no 2 nodes, no relations) -> malformed_via
 *   7. tags.restriction is a string                                                               -> unsupported_tag
 * (The supported-value / `type` / exception-tag checks stay in compileRestrictions; no new reason code was needed.)
 */
export function parseRestrictionMembers(rel: unknown, data?: Pick<RestrictionData, 'ways' | 'nodes'>): ParsedMembers {
  const bad = (code: string, detail: string): ParsedMembers => ({ ok: false, code, detail });
  if (!rel || typeof rel !== 'object') return bad('malformed_member_shape', 'relation is not an object');
  const r = rel as { members?: unknown; tags?: unknown };
  if (!Array.isArray(r.members)) return bad('malformed_member_shape', 'members is not an array');
  if (!r.members.every(isMemberShape)) return bad('malformed_member_shape', 'a member is not {type:string, role:string, ref:integer}');
  const members = r.members as RelMember[];
  if (members.some((m) => m.role !== 'from' && m.role !== 'to' && m.role !== 'via')) return bad('malformed_unknown_role', 'a member has a role other than from / via / to');
  if (data) {
    if (members.some((m) => m.type === 'way' && !data.ways.has(m.ref))) return bad('malformed_missing_member', 'a way member is not in the extract');
    if (members.some((m) => m.type === 'node' && !data.nodes.has(m.ref))) return bad('malformed_missing_member', 'a node member is not in the extract');
  }
  const from = members.filter((m) => m.role === 'from'), to = members.filter((m) => m.role === 'to'), via = members.filter((m) => m.role === 'via');
  if (from.length !== 1 || to.length !== 1 || via.length === 0) return bad('malformed_missing_member', `need exactly one from, one to and at least one via (have ${from.length}/${to.length}/${via.length})`);
  if (from[0].type !== 'way' || to[0].type !== 'way') return bad('malformed_via', 'from and to must be ways');
  const allNodes = via.every((m) => m.type === 'node'), allWays = via.every((m) => m.type === 'way');
  if (!(allNodes && via.length === 1) && !allWays) return bad('malformed_via', 'via must be exactly one node, or one or more ways');
  const tags = r.tags && typeof r.tags === 'object' ? (r.tags as Record<string, unknown>) : {};
  if (typeof tags.restriction !== 'string') return bad('unsupported_tag', 'tags.restriction is not a string');
  return allNodes
    ? { ok: true, value: tags.restriction, viaKind: 0, from: from[0].ref, via: via[0].ref, to: to[0].ref }
    : { ok: true, value: tags.restriction, viaKind: 1, from: from[0].ref, via: via.map((m) => m.ref), to: to[0].ref };
}

interface Resolved { kind: 0 | 1; segs: Seg[]; via: number | number[] }

function resolve(rel: RestrictionRel, data: RestrictionData): Resolved {
  const pm = parseRestrictionMembers(rel, data);
  if (!pm.ok) throw new Reject(pm.code);
  const F = data.ways.get(pm.from), T = data.ways.get(pm.to);
  const V = pm.viaKind === 1 ? (pm.via as number[]).map((id) => data.ways.get(id)) : [];
  if (!F || !T || V.some((w) => !w)) throw new Reject('malformed_missing_member');
  const viaNode = pm.viaKind === 0, viaWay = pm.viaKind === 1;
  if (viaNode) {
    const n = pm.via as number;
    const x = endNeighbour(F, n), y = endNeighbour(T, n);
    return { kind: 0, segs: [[F.id, x, n], [T.id, n, y]], via: n };
  }
  const seq = [F, ...(V as OsmWay[]), T];
  const cands = seq.slice(0, -1).map((w, i) => junctionCandidates(w, seq[i + 1]));
  cands.forEach((c, i) => {
    if (!c.length) throw new Reject(sharesAnyNode(seq[i], seq[i + 1]) ? 'needs_member_split' : 'disconnected');
  });
  // Enumerate junction-node combinations; a via way is entered at one end and left at the other.
  const chains: number[][] = [];
  const rec = (i: number, cur: number[]): void => {
    if (i === cands.length) { chains.push(cur); return; }
    for (const c of cands[i]) if (i === 0 || c !== cur[i - 1]) rec(i + 1, [...cur, c]);
  };
  rec(0, []);
  if (chains.length === 0) throw new Reject('needs_member_split');
  if (chains.length > 1) throw new Reject('ambiguous_chain');
  const c = chains[0];
  const segs: Seg[] = [[F.id, endNeighbour(F, c[0]), c[0]]];
  (V as OsmWay[]).forEach((w, i) => segs.push(...traverse(w, c[i], c[i + 1])));
  segs.push([T.id, c[c.length - 1], endNeighbour(T, c[c.length - 1])]);
  return { kind: 1, segs, via: (V as OsmWay[]).map((w) => w.id) };
}

function toArcs(segs: Seg[], index: Map<string, Entry[]>): number[] {
  const ents: Entry[] = [];
  let oneway = false;
  for (const [w, u, v] of segs) {
    const hit = index.get(segKey(w, u, v));
    if (!hit) {
      if (index.has(segKey(w, v, u))) oneway = true;
      else throw new Reject('outside_graph');
      continue;
    }
    if (hit.length > 1) throw new Reject('ambiguous_mapping');
    ents.push(hit[0]);
  }
  if (oneway) throw new Reject('oneway_contradiction');
  const arcs: number[] = [ents[0].arc];
  for (let i = 1; i < ents.length; i++) {
    const p = ents[i - 1], q = ents[i];
    if (nextInTravel(p, q)) continue; // same contracted arc
    if (p.arc === q.arc) throw new Reject('interior_to_edge');
    // a change of arc must happen exactly at the arc's end node (a real graph junction)
    if (!isLastInTravel(p) || !isFirstInTravel(q)) throw new Reject('interior_to_edge');
    arcs.push(q.arc);
  }
  if (arcs.length < 2) throw new Reject('interior_to_edge'); // no decision point: the whole turn lies inside one contracted edge
  return arcs;
}

/**
 * Compile every restriction relation. `cacheWays` (OSM way id -> node ids from the road cache) is optional; when given,
 * a member way that is absent from the cache, or whose node list differs from it, is excluded.
 */
export function compileRestrictions(
  lin: Lineage, data: RestrictionData, prov: Provenance, cacheWays?: Map<number, number[]>,
): RestrictionsKey {
  // R3-D: node verification cannot be skipped by a direct caller
  if (!(data.nodes instanceof Set)) throw new Error('compileRestrictions: data.nodes (the Set of node ids in the extract) is required; build the data with parseRestrictionData()');
  const index = buildIndex(lin);
  const values: string[] = [];
  const valueIdx = new Map<string, number>();
  const rules: Rule[] = [];
  const excluded: Excluded[] = [];
  const byReason: Record<string, number> = {};
  const seenRel = new Set<number>();
  // a relation that is not an object, or has no integer id, cannot be identified or listed: it is skipped (never a throw)
  for (const rel0 of [...data.relations].filter((r) => r && typeof r === 'object' && Number.isInteger(r.id)).sort((a, b) => a.id - b.id)) {
    const rel: RestrictionRel = rel0.tags && typeof rel0.tags === 'object' ? rel0 : { ...rel0, tags: {} };
    if (seenRel.has(rel.id)) continue;
    seenRel.add(rel.id);
    const type = rel.tags.type ?? '';
    const value = rel.tags.restriction ?? rel.tags[type] ?? '';
    const exclude = (code: string) => { excluded.push([rel.id, type, value, code]); byReason[code] = (byReason[code] ?? 0) + 1; };
    try {
      if (type !== 'restriction' || !SUPPORTED_VALUES.has(value)) throw new Reject('unsupported_tag');
      for (const k of Object.keys(rel.tags)) {
        if (k === 'except' || k.startsWith('restriction:') || /^(day|hour|date)_(on|off)$/.test(k) || k === 'condition') throw new Reject('unsupported_tag');
      }
      const r = resolve(rel, data);
      const pm0 = parseRestrictionMembers(rel, data) as Extract<ParsedMembers, { ok: true }>;
      if (cacheWays) {
        const wayRefs = [pm0.from, ...(pm0.viaKind === 1 ? (pm0.via as number[]) : []), pm0.to];
        for (const ref of wayRefs) {
          const c = cacheWays.get(ref);
          if (!c) throw new Reject('way_absent_from_cache');
          const w = data.ways.get(ref)!;
          if (c.length !== w.nodes.length || c.some((n, i) => n !== w.nodes[i])) throw new Reject('way_changed_in_cache');
        }
      }
      const arcs = toArcs(r.segs, index);
      let vi = valueIdx.get(value);
      if (vi === undefined) { vi = values.length; values.push(value); valueIdx.set(value, vi); }
      const f = pm0.from, t = pm0.to;
      rules.push([rel.id, vi, r.kind, f, t, r.via, arcs]);
    } catch (e) {
      if (!(e instanceof Reject)) throw e;
      exclude(e.code);
    }
  }
  const counts = { relations: seenRel.size, supported: rules.length, excluded: 0, malformed: 0, unmapped: 0, byReason: sortKeys(byReason) };
  for (const x of excluded) counts[REASON_STATUS[x[3]]]++;
  return { v: RESTRICTIONS_VERSION, provenance: prov, values, rules, excluded, counts };
}
function sortKeys(o: Record<string, number>): Record<string, number> {
  const r: Record<string, number> = {};
  for (const k of Object.keys(o).sort()) r[k] = o[k];
  return r;
}

// ---------------------------------------------------------------------------------------------------------------
// Read-only checks (validator + tests)
// ---------------------------------------------------------------------------------------------------------------
export interface Report {
  errors: string[]; warnings: string[]; info: string[];
  /** Relation ids per status (empty when the key is absent or unreadable). */
  status: Record<Status, number[]>;
  byReason: Record<string, number[]>;
  byValue: Record<string, number>;
  byKind: { node: number; way1: number; way2: number; wayMore: number };
  present: boolean;
}

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

export function checkRestrictions(graph: Pick<GraphFile, 'edges' | 'nodes'> & { ways?: Record<string, number>; restrictions?: unknown }): Report {
  const rep: Report = {
    errors: [], warnings: [], info: [], present: false,
    status: { supported: [], excluded: [], malformed: [], unmapped: [] }, byReason: {}, byValue: {},
    byKind: { node: 0, way1: 0, way2: 0, wayMore: 0 },
  };
  const err = (s: string) => { rep.errors.push(s); }; // R5: the report holds EVERY error; display limits live in the printers
  const r = graph.restrictions as any;
  if (r === undefined) { rep.info.push('no restrictions: the graph has no `restrictions` key (routing is unrestricted)'); return rep; }
  rep.present = true;
  if (r === null || typeof r !== 'object' || Array.isArray(r)) { err('restrictions is not an object'); return rep; }
  if (r.v !== RESTRICTIONS_VERSION) { err(`unsupported restrictions.v ${JSON.stringify(r.v)} (this validator reads v${RESTRICTIONS_VERSION}); contents not checked`); return rep; }
  for (const k of ['provenance', 'counts']) if (typeof r[k] !== 'object' || r[k] === null) err(`restrictions.${k} missing or not an object`);
  for (const k of ['values', 'rules', 'excluded']) if (!Array.isArray(r[k])) err(`restrictions.${k} missing or not an array`);
  if (rep.errors.length) return rep;
  const p = r.provenance;
  for (const k of ['source', 'sha256', 'datePin', 'query', 'compiler']) if (typeof p[k] !== 'string') err(`provenance.${k} missing or not a string`);
  if (!(typeof p.osmBase === 'string' || p.osmBase === null)) err('provenance.osmBase must be a string or null');
  if (typeof p.sha256 === 'string' && !/^[0-9a-f]{64}$/.test(p.sha256)) err('provenance.sha256 is not a 64-hex digest');
  if (!r.values.every((s: unknown) => typeof s === 'string')) err('values must all be strings');
  else {
    // D5: only values the compiler can emit; no duplicate entries (semantic duplicates are keyed by value string below)
    for (const s of r.values as string[]) if (!SUPPORTED_VALUES.has(s)) err(`values: unsupported restriction value ${JSON.stringify(s)}`);
    if (new Set(r.values).size !== r.values.length) err('values holds duplicate entries');
  }

  const E = graph.edges.length / 6;
  const arcOk = (a: unknown): a is number => isInt(a) && a >= 0 && a < 2 * E;
  const tail = (a: number) => graph.edges[6 * (a >> 1) + (a & 1)];
  const head = (a: number) => graph.edges[6 * (a >> 1) + 1 - (a & 1)];
  const seenRel = new Set<number>();
  const good: { id: number; value: string; arcs: number[] }[] = [];
  const bridgeWay = (e: number): number | undefined => (graph.ways as Record<string, number> | undefined)?.[String(e)];

  r.rules.forEach((rule: any, i: number) => {
    const at = `rules[${i}]`;
    if (!Array.isArray(rule) || rule.length !== 7) { err(`${at}: expected 7 fields`); return; }
    const [id, vi, kind, from, to, via, arcs] = rule;
    if (!isInt(id) || !isInt(from) || !isInt(to)) { err(`${at}: relation / from / to ids must be integers`); return; }
    const tag = `${at} (relation ${id})`;
    if (!isInt(vi) || vi < 0 || vi >= r.values.length) { err(`${tag}: value index out of range`); return; }
    if (kind !== 0 && kind !== 1) { err(`${tag}: via kind must be 0 or 1`); return; }
    if (kind === 0 ? !isInt(via) : !(Array.isArray(via) && via.length > 0 && via.every(isInt))) { err(`${tag}: via does not match via kind ${kind}`); return; }
    if (!Array.isArray(arcs) || arcs.length < 2) { err(`${tag}: needs at least 2 arcs`); return; }
    if (kind === 0) rep.byKind.node++; else if (via.length === 1) rep.byKind.way1++; else if (via.length === 2) rep.byKind.way2++; else rep.byKind.wayMore++;
    if (seenRel.has(id)) err(`${tag}: duplicate relation id`);
    seenRel.add(id);
    rep.status.supported.push(id);
    const value = r.values[vi];
    // R2-D5: a rule whose value is not a supported string is reported (values check above) and skipped here
    if (typeof value !== 'string' || !SUPPORTED_VALUES.has(value)) { err(`${tag}: value ${JSON.stringify(value) ?? String(value)} is not a supported restriction value`); return; }
    rep.byValue[value] = (rep.byValue[value] ?? 0) + 1;
    let ok = true;
    for (const a of arcs) if (!arcOk(a)) { err(`${tag}: arc ${JSON.stringify(a)} out of range 0..${2 * E - 1}`); ok = false; }
    if (!ok) return;
    for (const a of arcs as number[]) if (a & 1 && graph.edges[6 * (a >> 1) + 3] & 4) { err(`${tag}: arc ${a} runs against one-way edge ${a >> 1}`); ok = false; }
    for (let k = 1; k < arcs.length; k++) {
      if (head(arcs[k - 1]) !== tail(arcs[k])) { err(`${tag}: arcs ${arcs[k - 1]} -> ${arcs[k]} not continuous (node ${head(arcs[k - 1])} vs ${tail(arcs[k])})`); ok = false; }
      if (arcs[k - 1] === arcs[k]) { err(`${tag}: repeated arc ${arcs[k]}`); ok = false; }
    }
    if (!ok) return;
    // (c) incorrectly compiled: the key's member ids must agree with what the graph can show. A via node leaves exactly
    // one turn (2 arcs). Bridge / pier edges hold a single OSM way (graph.ways), so their way id must be the rule's.
    const A = arcs as number[];
    if (kind === 0 && A.length !== 2) err(`${tag}: a via-node rule must have exactly 2 arcs, has ${A.length}`);
    const bw0 = bridgeWay(A[0] >> 1), bwN = bridgeWay(A[A.length - 1] >> 1);
    if (bw0 !== undefined && bw0 !== from) err(`${tag}: from way ${from} != OSM way ${bw0} of bridge edge ${A[0] >> 1} (arc ${A[0]})`);
    if (bwN !== undefined && bwN !== to) err(`${tag}: to way ${to} != OSM way ${bwN} of bridge edge ${A[A.length - 1] >> 1} (arc ${A[A.length - 1]})`);
    for (let k = 1; k < A.length - 1; k++) {
      const bw = bridgeWay(A[k] >> 1);
      if (bw !== undefined && !(kind === 1 && (via as number[]).includes(bw)) && bw !== from && bw !== to) err(`${tag}: middle arc ${A[k]} runs on bridge way ${bw}, which is not a via member`);
    }
    good.push({ id, value, arcs: A }); // identical-arc groups are graded below (R4-M4), keyed by arcs and value CLASS
  });

  // only_* semantics (see docs/G1_TURN_RESTRICTIONS.md):
  //  R3 algorithm (one reachability walk, see docs/G1_TURN_RESTRICTIONS.md). An only_* rule O = [O0..Ok] obliges a vehicle that
  //  has just travelled O0 to take O1, then O2 ... Ok, at ANY position of ANY path (including a repeat of O0 inside O itself).
  //  Walk every rule's own path P step by step. P is BLOCKED at step i (taking P[i]) when (1) a no_* rule's full sequence ends
  //  at P[i] (any offset), or (2) an obligation triggered earlier in P requires a different arc at step i. Only the FIRST block of
  //  a path is graded (later decisions on it are unreachable). Grade: P is only_* -> ERROR (every step of an only_* path is
  //  mandatory, so a ban or a different obligation on it is a contradiction); P is no_* -> WARNING "can never apply" (redundant).
  const isOnly = (g: { value: string }) => g.value.startsWith('only_');
  const noRules = good.filter((g) => g.value.startsWith('no_'));
  const onlyRules = good.filter(isOnly);
  // R4-M3: at the FIRST blocked step of a path EVERY blocker is collected (all bans ending there, all obligations requiring
  // another arc), then the walk of that path stops. Contradictions are keyed by UNORDERED pair (lower id first) and the
  // canonical record is the one with the smallest (step, requiring relation id), so the output never depends on input order.
  const sameArcs = (x: number[], y: number[]) => x.length === y.length && x.every((v, k) => v === y[k]);
  const banErrs = new Map<string, { lo: number; hi: number; step: number; msg: string }>();
  const pairErrs = new Map<string, { lo: number; hi: number; step: number; req: number; msg: string }>();
  const noWarn = new Map<number, { rank: number; blocker: number; msg: string }>();
  const firstBlock = new Map<number, number>(); // rule id -> step of its first block (the first-block rule also gates the identical-arc check)
  for (const P of good) {
    const a = P.arcs;
    for (let i = 1; i < a.length; i++) {
      const bans = noRules.filter((N) => N.id !== P.id && N.arcs.length <= i + 1 && !sameArcs(N.arcs, a)
        && N.arcs.every((arc, k) => a[i + 1 - N.arcs.length + k] === arc));
      const obls: { O: typeof good[number]; t: number }[] = [];
      for (let m = 0; m < i; m++) for (const O of onlyRules) {
        if (O.arcs[0] !== a[m] || (O.id === P.id && m === 0)) continue;
        const t = i - m;
        if (t < O.arcs.length && O.arcs[t] !== a[i] && !obls.some((x) => x.O.id === O.id && x.t === t)) obls.push({ O, t });
      }
      if (!bans.length && !obls.length) continue;
      for (const N of bans) {
        if (isOnly(P)) banErrs.set(`${N.id}_${P.id}`, { lo: Math.min(N.id, P.id), hi: Math.max(N.id, P.id), step: i, msg: `relation ${N.id} (${N.value}) bans ${i === a.length - 1 ? 'the exit' : 'a step'} that only_* relation ${P.id} requires (step ${i}, arc ${a[i]}, arcs [${a.join(',')}])` });
        else if (!noWarn.has(P.id) || noWarn.get(P.id)!.rank > 0 || noWarn.get(P.id)!.blocker > N.id) noWarn.set(P.id, { rank: 0, blocker: N.id, msg: `its arcs contain the full no_* sequence of relation ${N.id}` });
      }
      for (const { O, t } of obls) {
        const where = `after arcs [${O.arcs.slice(0, t).join(',')}] only_* relation ${O.id} requires arc ${O.arcs[t]}, relation ${P.id} takes arc ${a[i]}`;
        if (isOnly(P)) {
          const lo = Math.min(O.id, P.id), hi = Math.max(O.id, P.id), key = `${lo}_${hi}`, cur = pairErrs.get(key);
          if (!cur || i < cur.step || (i === cur.step && O.id < cur.req)) pairErrs.set(key, { lo, hi, step: i, req: O.id, msg: `conflicting only_* obligations between relation ${lo} and relation ${hi}: ${where} (step ${i})` });
        } else {
          const cur = noWarn.get(P.id);
          if (!cur || (cur.rank === 1 && cur.blocker > O.id)) noWarn.set(P.id, { rank: 1, blocker: O.id, msg: where });
        }
      }
      firstBlock.set(P.id, i);
      break; // only the first blocked step of this path is graded
    }
  }
  const byIds = (x: { lo: number; hi: number; step: number }, y: { lo: number; hi: number; step: number }) => x.lo - y.lo || x.hi - y.hi || x.step - y.step;
  for (const e of [...banErrs.values()].sort(byIds)) err(e.msg);
  for (const e of [...pairErrs.values()].sort(byIds)) err(e.msg);
  for (const [id, w] of [...noWarn].sort((x, y) => x[0] - y[0])) rep.warnings.push(`relation ${id} can never apply: ${w.msg}`);
  // R4-M4: identical arc sequences. Same class (both no_* or both only_*) = redundant: one WARNING on each higher-id relation.
  // An only_* and a no_* on the same arcs contradict each other (the ban forbids what the obligation requires): ERROR.
  const byArcs = new Map<string, typeof good>();
  for (const g of good) { const k = g.arcs.join(','); byArcs.set(k, [...(byArcs.get(k) ?? []), g]); }
  for (const [k, grp] of [...byArcs].sort((x, y) => Math.min(...x[1].map((g) => g.id)) - Math.min(...y[1].map((g) => g.id)))) {
    if (grp.length < 2) continue;
    for (const cls of [grp.filter(isOnly), grp.filter((g) => !isOnly(g))]) {
      const ids = cls.map((g) => g.id).sort((x, y) => x - y);
      for (const id of ids.slice(1)) rep.warnings.push(`relation ${id}: duplicate of relation ${ids[0]} (identical arcs [${k}])`);
    }
    for (const o of grp.filter(isOnly)) for (const n of grp.filter((g) => !isOnly(g))) {
      // the identical ban blocks the only_* path at its LAST step; when an earlier step already blocked that path, that
      // earlier block is the one reported (first-block rule)
      if ((firstBlock.get(o.id) ?? Infinity) < o.arcs.length - 1) continue;
      const lo = Math.min(o.id, n.id), hi = Math.max(o.id, n.id);
      err(`relation ${lo} and relation ${hi} have identical arcs [${k}] but contradict each other: only_* relation ${o.id} requires what no_* relation ${n.id} (${n.value}) bans`);
    }
  }

  const ex = r.excluded as any[];
  const reasons = new Set<number>();
  ex.forEach((x, i) => {
    if (!Array.isArray(x) || x.length !== 4 || !isInt(x[0]) || typeof x[1] !== 'string' || typeof x[2] !== 'string' || typeof x[3] !== 'string') { err(`excluded[${i}]: expected [id, type, value, reason]`); return; }
    const status = Object.hasOwn(REASON_STATUS, x[3]) ? REASON_STATUS[x[3]] : undefined; // own property only ("constructor" is not a reason)
    if (!status) { err(`excluded[${i}] (relation ${x[0]}): unknown reason code ${x[3]}`); return; }
    if (seenRel.has(x[0]) || reasons.has(x[0])) err(`excluded[${i}]: relation ${x[0]} listed twice`);
    reasons.add(x[0]);
    rep.status[status].push(x[0]);
    (rep.byReason[x[3]] ??= []).push(x[0]);
  });
  const c = r.counts;
  const total = rep.status.supported.length + rep.status.excluded.length + rep.status.malformed.length + rep.status.unmapped.length;
  const want = { relations: total, supported: rep.status.supported.length, excluded: rep.status.excluded.length, malformed: rep.status.malformed.length, unmapped: rep.status.unmapped.length };
  for (const [k, v] of Object.entries(want)) if (c[k] !== v) err(`counts.${k} is ${JSON.stringify(c[k])}, the lists hold ${v}`);
  const hist: Record<string, number> = {};
  for (const [k, l] of Object.entries(rep.byReason)) hist[k] = l.length;
  const hs = JSON.stringify(Object.entries(hist).sort(([a], [b]) => (a < b ? -1 : 1)));
  const cs = c.byReason && typeof c.byReason === 'object' && !Array.isArray(c.byReason) ? JSON.stringify(Object.entries(c.byReason).sort(([a], [b]) => (a < b ? -1 : 1))) : null;
  if (cs !== hs) err(`counts.byReason ${cs ?? JSON.stringify(c.byReason)} != histogram of excluded reasons ${hs}`);
  for (const k of Object.keys(rep.status) as Status[]) rep.status[k].sort((a, b) => a - b);
  for (const k of Object.keys(rep.byReason)) rep.byReason[k].sort((a, b) => a - b);
  rep.info.push(`restrictions v${r.v}: ${total} relations, ${want.supported} supported, ${want.excluded} excluded, ${want.malformed} malformed, ${want.unmapped} unmapped`);
  // R4-M3: deterministic order whatever the order of the rules in the key
  rep.errors = dedupe(rep.errors).sort(cmpNum);
  rep.warnings = dedupe(rep.warnings).sort(cmpNum);
  return rep;
}
const cmpNum = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

/**
 * The build gate (R5): everything that must pass before build-graph.ts writes a graph carrying the key - the key checks on
 * the would-be graph plus the source-relation / lineage verification. Any error means nothing is written.
 */
export function restrictionGate(graph: Parameters<typeof checkRestrictions>[0], key: RestrictionsKey, lin: Lineage, data: RestrictionData): { errors: string[]; warnings: string[] } {
  const rep = checkRestrictions(graph);
  return { errors: [...rep.errors, ...verifyMembers(key, lin, data)], warnings: rep.warnings };
}

/**
 * The validator's logic as a pure function (the CLI only reads the files and prints). R4-m: every surviving date pin is
 * compared even when graph provenance (or its datePin) is missing; each diagnostic appears once.
 */
export function validateRestrictionsGraph(graph: Parameters<typeof checkRestrictions>[0], files: ProvenanceInputs): { report: Report; errors: string[]; warnings: string[]; info: string[] } {
  const report = checkRestrictions(graph);
  const errors = [...report.errors], warnings = [...report.warnings], info = [...report.info];
  const r = graph.restrictions as any;
  const readable = report.present && r !== null && typeof r === 'object' && !Array.isArray(r) && r.v === RESTRICTIONS_VERSION;
  if (readable) {
    const p = checkProvenanceInputs(r.provenance, files);
    errors.push(...p.errors); warnings.push(...p.warnings); info.push(...p.info);
  }
  return { report, errors: dedupe(errors), warnings: dedupe(warnings), info: dedupe(info) };
}
