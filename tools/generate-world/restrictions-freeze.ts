// G1 guard: fail-closed protection of the FROZEN turn-restriction snapshot AND of the generated graphs.
//
// The drive graph (public/data/kuching/drive-graph.json) carries 338 compiled turn restrictions and the walking graph
// (graph.json) is part of the same shipped snapshot. During the G1 freeze every graph write goes through
// guardedGraphWrite(), which refuses (and writes nothing) unless the COMPLETE output hashes to the trusted constants below.
// There is deliberately NO override (no flag, no environment variable): unlocking the refused npm scripts and changing the
// frozen constants are explicit steps of the separate hardening milestone in docs/G1_REFRESH_HARDENING.md.
//
// The check functions are pure and TOTAL: they take file CONTENTS, return a list of error strings (empty = OK) and never
// throw (null, non-objects, throwing getters and revoked proxies all become errors). The only file access in this module is
// atomicGraphWrite (private exclusive staging file, re-verified before rename), used by guardedGraphWrite after every check passed.
import { createHash, randomBytes } from 'node:crypto';
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, unlinkSync, writeSync } from 'node:fs';

export const FROZEN_DOC = 'docs/G1_REFRESH_HARDENING.md';
/** sha256 of JSON.stringify(graph.restrictions) of the shipped drive-graph.json (23,573 characters). */
export const FROZEN_KEY_SHA256 = 'b4167243b8cbe1f0fca950c2eff0cc2033ef2c4c6c305d1bda7b5e0f263570c0';
export const FROZEN_RULES = 338;
export const FROZEN_COMPILER = 'g1.1';
/** Complete shipped graphs (full file sha256; never a prefix, never compared against files that may have been modified). */
export const FROZEN_DRIVE_GRAPH_SHA256 = 'a36afbe023bd8539cfd34953bea3333d534fdcdf27ab1aaa95b23125a40f0d0b';
export const FROZEN_WALK_GRAPH_SHA256 = '9c24b2fadd81f4edc0c7b4a3974736d3208291f896fedf9c56e2b5bdc4860d71';
/** data-src/osm/kuching-restrictions.json and its meta (the meta carries the query and osmBase). */
export const FROZEN_EXTRACT_SHA256 = '43f6305c4593cc4784618f5a1d02138b794f3ce0312ec0c1484d2e15d4322595';
export const FROZEN_EXTRACT_META_SHA256 = 'a43f128c3e99399887a1b88be36acb3d295616274509a00114228a072b00dfbf';
/** The extract's date pin, which must equal the road cache's osmBaseTimestamp. */
export const FROZEN_DATE_PIN = '2026-11-14T16:38:21Z';
/** data-src/osm/kuching.json and its meta. */
export const FROZEN_ROAD_SHA256 = 'bc57e3afd6fd84160135c7622cf633ac6d71049d92a5a4b6cfb0e1340d36855e';
export const FROZEN_ROAD_META_SHA256 = '805cb4729760e13fa627964388e976280dea4c6858e07746666e5da137bc333f';

type Content = string | Uint8Array | null | undefined;
const tryOr = <T>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };
const isContent = (c: unknown): c is string | Uint8Array => tryOr(() => typeof c === 'string' || c instanceof Uint8Array, false);
const sha256 = (c: string | Uint8Array): string => createHash('sha256').update(c).digest('hex');
const fail = (msg: string): string => `${msg} (frozen restriction snapshot; see ${FROZEN_DOC})`;
const isObj = (x: unknown): x is Record<string, unknown> => tryOr(() => !!x && typeof x === 'object' && !Array.isArray(x), false);
const get = (o: unknown, k: string): unknown => tryOr(() => (o as Record<string, unknown>)[k], undefined);
const parse = (c: string | Uint8Array): unknown => tryOr(() => JSON.parse(typeof c === 'string' ? c : Buffer.from(c).toString('utf8')), undefined);

/** The compiled key must be exactly the frozen one. */
export function checkFrozenKey(key: unknown): string[] {
  if (key === undefined) return [fail('the graph has no `restrictions` key')];
  if (!isObj(key)) return [fail('`restrictions` is not an object')];
  const errs: string[] = [];
  const text = tryOr<string | undefined>(() => JSON.stringify(key), undefined);
  if (text === undefined) errs.push(fail('`restrictions` cannot be serialised'));
  else if (sha256(text) !== FROZEN_KEY_SHA256) errs.push(fail(`sha256(JSON.stringify(restrictions)) is ${sha256(text)}, not the frozen ${FROZEN_KEY_SHA256}`));
  const rules = get(key, 'rules');
  const n = tryOr(() => (Array.isArray(rules) ? rules.length : -1), -1);
  if (n !== FROZEN_RULES) errs.push(fail(`restrictions.rules has ${n < 0 ? 'no' : n} entries, not ${FROZEN_RULES}`));
  const prov = get(key, 'provenance');
  if (!isObj(prov) || get(prov, 'compiler') !== FROZEN_COMPILER) errs.push(fail(`provenance.compiler is not ${FROZEN_COMPILER}`));
  if (!isObj(prov) || get(prov, 'sha256') !== FROZEN_EXTRACT_SHA256) errs.push(fail(`provenance.sha256 is not the frozen extract ${FROZEN_EXTRACT_SHA256}`));
  return errs;
}

export interface FrozenSources { extractText?: Content; metaText?: Content; roadText?: Content; roadMetaText?: Content }

/** The source files the key was compiled from must be exactly the frozen ones (full-file hashes, including both metas). */
export function checkFrozenSources(s: unknown): string[] {
  const errs: string[] = [];
  const extractText = get(s, 'extractText'), metaText = get(s, 'metaText'), roadText = get(s, 'roadText'), roadMetaText = get(s, 'roadMetaText');
  const need = (c: unknown, name: string): c is string | Uint8Array => { if (!isContent(c)) { errs.push(fail(`${name} is missing or not file content`)); return false; } return true; };
  const hasExtract = need(extractText, 'data-src/osm/kuching-restrictions.json');
  const hasMeta = need(metaText, 'data-src/osm/kuching-restrictions.meta.json');
  const hasRoad = need(roadText, 'data-src/osm/kuching.json');
  const hasRoadMeta = need(roadMetaText, 'data-src/osm/kuching.meta.json');
  let extractHash: string | undefined;
  if (hasExtract) {
    extractHash = sha256(extractText as string | Uint8Array);
    if (extractHash !== FROZEN_EXTRACT_SHA256) errs.push(fail(`kuching-restrictions.json sha256 is ${extractHash}, not the frozen ${FROZEN_EXTRACT_SHA256}`));
    const ex = parse(extractText as string | Uint8Array);
    if (!isObj(ex) || get(ex, 'datePin') !== FROZEN_DATE_PIN) errs.push(fail(`the extract's datePin is not ${FROZEN_DATE_PIN}`));
  }
  if (hasMeta) {
    const h = sha256(metaText as string | Uint8Array);
    if (h !== FROZEN_EXTRACT_META_SHA256) errs.push(fail(`kuching-restrictions.meta.json sha256 is ${h}, not the frozen ${FROZEN_EXTRACT_META_SHA256}`));
    const m = parse(metaText as string | Uint8Array);
    if (!isObj(m)) errs.push(fail('kuching-restrictions.meta.json is not a JSON object'));
    else {
      if (extractHash !== undefined && get(m, 'sha256') !== extractHash) errs.push(fail('kuching-restrictions.meta.json sha256 does not match the extract'));
      if (get(m, 'sha256') !== FROZEN_EXTRACT_SHA256) errs.push(fail('kuching-restrictions.meta.json sha256 is not the frozen extract hash'));
      if (get(m, 'datePin') !== FROZEN_DATE_PIN) errs.push(fail(`kuching-restrictions.meta.json datePin is not ${FROZEN_DATE_PIN}`));
    }
  }
  if (hasRoadMeta) {
    const h = sha256(roadMetaText as string | Uint8Array);
    if (h !== FROZEN_ROAD_META_SHA256) errs.push(fail(`kuching.meta.json sha256 is ${h}, not the frozen ${FROZEN_ROAD_META_SHA256}`));
    const m = parse(roadMetaText as string | Uint8Array);
    if (!isObj(m) || get(m, 'osmBaseTimestamp') !== FROZEN_DATE_PIN) errs.push(fail(`kuching.meta.json osmBaseTimestamp is not ${FROZEN_DATE_PIN}`));
  }
  if (hasRoad) {
    const h = sha256(roadText as string | Uint8Array);
    if (h !== FROZEN_ROAD_SHA256) errs.push(fail(`kuching.json sha256 is ${h}, not the frozen ${FROZEN_ROAD_SHA256}`));
  }
  return errs;
}

/** A generated graph must be byte for byte the frozen one (the COMPLETE file, not just the restriction key). */
export function checkGraphOutput(kind: unknown, text: unknown): string[] {
  const want = kind === 'drive' ? FROZEN_DRIVE_GRAPH_SHA256 : kind === 'walk' ? FROZEN_WALK_GRAPH_SHA256 : undefined;
  if (want === undefined) return [fail(`unknown graph kind ${tryOr(() => JSON.stringify(kind), '?')}`)];
  const name = kind === 'drive' ? 'drive-graph.json' : 'graph.json';
  if (!isContent(text)) return [fail(`${name} output is missing or not file content`)];
  const h = sha256(text);
  return h === want ? [] : [fail(`${name} output sha256 is ${h}, not the frozen ${want}`)];
}

/** The shipped drive graph: full frozen hash, `restrictions` as the LAST top-level key, and the frozen key. */
export function checkShippedGraph(graphText: unknown): string[] {
  if (!isContent(graphText)) return [fail('public/data/kuching/drive-graph.json is missing or not file content')];
  const errs = checkGraphOutput('drive', graphText);
  const g = parse(graphText);
  if (!isObj(g)) return [...errs, fail('drive-graph.json is not a JSON object')];
  const keys = tryOr(() => Object.keys(g), [] as string[]);
  if (keys[keys.length - 1] !== 'restrictions') errs.push(fail('`restrictions` is not the last top-level key of drive-graph.json'));
  errs.push(...checkFrozenKey(get(g, 'restrictions')));
  return errs;
}

/** The shipped walking graph: the full frozen hash. */
export function checkShippedWalkGraph(graphText: unknown): string[] {
  return checkGraphOutput('walk', graphText);
}

/** The file-system operations used by the staged write; injectable so tests can simulate failures. */
export interface GraphWriteOps {
  /** Creates `path` exclusively (O_CREAT|O_EXCL: fails with EEXIST on any existing file, hard link or symlink) and returns its fd. */
  openExclusive(path: string): number;
  /** Writes ALL of `data` through `fd`. */
  write(fd: number, data: Uint8Array): void;
  fsync(fd: number): void;
  close(fd: number): void;
  read(path: string): Uint8Array;
  rename(from: string, to: string): void;
  remove(path: string): void;
  /** Random hex string for the staging name. */
  randomHex(): string;
}

export const defaultGraphWriteOps: GraphWriteOps = {
  openExclusive: (p) => openSync(p, 'wx', 0o644),
  write: (fd, data) => { let off = 0; while (off < data.length) off += writeSync(fd, data, off, data.length - off); },
  fsync: (fd) => fsyncSync(fd),
  close: (fd) => closeSync(fd),
  read: (p) => readFileSync(p),
  rename: (a, b) => renameSync(a, b),
  remove: (p) => unlinkSync(p),
  randomHex: () => randomBytes(16).toString('hex'),
};

export const STAGING_ATTEMPTS = 8;

/**
 * Publishes `text` as `path` through a private, exclusively created staging file in the SAME directory
 * (`.<basename>.<pid>.<random hex>.staging`): the staged bytes are re-read and must hash to the frozen graph before
 * the rename. On any failure only the staging file this call created is removed; nothing else is ever opened,
 * modified or deleted, and the live file stays untouched.
 */
export function atomicGraphWrite(kind: 'drive' | 'walk', path: string, text: string, overrides: Partial<GraphWriteOps> = {}): void {
  const ops: GraphWriteOps = { ...defaultGraphWriteOps, ...overrides };
  const want = kind === 'drive' ? FROZEN_DRIVE_GRAPH_SHA256 : kind === 'walk' ? FROZEN_WALK_GRAPH_SHA256 : undefined;
  if (want === undefined) throw new Error(`refusing to write ${path}: unknown graph kind, nothing written`);
  const slash = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  const dir = path.slice(0, slash + 1), base = path.slice(slash + 1);
  let staging: string | undefined, fd: number | undefined;
  let lastErr: unknown;
  for (let i = 0; i < STAGING_ATTEMPTS && staging === undefined; i++) {
    const candidate = `${dir}.${base}.${process.pid}.${ops.randomHex()}.staging`;
    try { fd = ops.openExclusive(candidate); staging = candidate; }
    catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'EEXIST') throw e; // nothing was created by us
      lastErr = e;
    }
  }
  if (staging === undefined) throw new Error(`refusing to write ${path}: no unused staging name after ${STAGING_ATTEMPTS} attempts, nothing written (${String((lastErr as Error)?.message)})`);
  try {
    ops.write(fd as number, Buffer.from(text, 'utf8'));
    ops.fsync(fd as number);
    const f = fd as number; fd = undefined; ops.close(f);
    const staged = ops.read(staging);
    const h = sha256(staged);
    if (h !== want) throw new Error(`refusing to publish ${path}: staged bytes hash to ${h}, not the frozen ${want}, nothing written`);
    ops.rename(staging, path);
  } catch (e) {
    if (fd !== undefined) { try { ops.close(fd); } catch { /* best effort */ } }
    try { ops.remove(staging); } catch { /* best effort: only our own staging file */ }
    throw e;
  }
}

/**
 * THE one production write of a generated graph. Any difference from the frozen snapshot -> throws "nothing written" and
 * never calls `write`; otherwise calls `write(path, text)` exactly once.
 */
export function guardedGraphWrite(kind: 'drive' | 'walk', path: string, text: unknown, write: (path: string, text: string) => void = (p, t) => atomicGraphWrite(kind, p, t)): void {
  const errs = checkGraphOutput(kind, text);
  if (errs.length) throw new Error(`refusing to write ${path}: the output is not the frozen ${kind} graph, nothing written:\n  ${errs.join('\n  ')}`);
  write(path, text as string);
}
