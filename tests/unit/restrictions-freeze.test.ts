// G1 guard: fail-closed protection of the frozen restriction snapshot (node --test). Tests read repo files; the staging tests write
// only inside a fresh os.tmpdir() directory. No spawn, no network. The synthetic-text tests never touch data-src/ (which is not in Git).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, writeFileSync, rmSync, readdirSync, linkSync, symlinkSync, renameSync, writeSync, openSync as openFd } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {
  checkFrozenKey, checkFrozenSources, checkShippedGraph, checkShippedWalkGraph, checkGraphOutput, guardedGraphWrite, atomicGraphWrite, FROZEN_KEY_SHA256, FROZEN_RULES, FROZEN_COMPILER,
  FROZEN_EXTRACT_SHA256, FROZEN_DATE_PIN, FROZEN_ROAD_SHA256, FROZEN_DRIVE_GRAPH_SHA256, FROZEN_WALK_GRAPH_SHA256, FROZEN_EXTRACT_META_SHA256, FROZEN_ROAD_META_SHA256,
} from '../../tools/generate-world/restrictions-freeze.ts';

const graphText = readFileSync('public/data/kuching/drive-graph.json', 'utf8');
const shipped = JSON.parse(graphText) as Record<string, any>;
const clone = (): any => JSON.parse(JSON.stringify(shipped.restrictions));
const DOC = 'docs/G1_REFRESH_HARDENING.md';

test('guard: the shipped graph and its key pass the frozen checks', () => {
  assert.deepEqual(checkShippedGraph(graphText), []);
  assert.deepEqual(checkFrozenKey(shipped.restrictions), []);
  assert.equal(FROZEN_RULES, 338);
  assert.equal(FROZEN_COMPILER, 'g1.1');
  assert.equal(shipped.restrictions.rules.length, 338);
});

test('guard: checkFrozenKey rejects every kind of removal or alteration, never throws, and points to the hardening doc', () => {
  const noRule = clone(); noRule.rules = noRule.rules.slice(1);
  const arcs = clone(); arcs.rules[0][6][0] += 1;
  const compiler = clone(); compiler.provenance.compiler = 'g1.2';
  const extra = clone(); extra.note = 'x';
  const empty = clone(); empty.rules = [];
  const badSha = clone(); badSha.provenance.sha256 = '0'.repeat(64);
  const cases: [string, unknown][] = [
    ['undefined', undefined], ['null', null], ['number', 5], ['string', 'x'], ['array', []], ['empty object', {}],
    ['one rule removed', noRule], ['arcs altered', arcs], ['compiler changed', compiler], ['extra property', extra], ['rules: []', empty], ['extract sha changed', badSha],
    ['bigint inside', { rules: 1n }], ['broken toString', { rules: [], provenance: { compiler: { toString: null } } }],
  ];
  for (const [name, key] of cases) {
    let errs: string[] = [];
    assert.doesNotThrow(() => { errs = checkFrozenKey(key); }, name);
    assert.ok(errs.length > 0, `${name} must be rejected`);
    assert.ok(errs.every((e) => e.includes(DOC)), `${name}: every error points to ${DOC}`);
  }
  assert.match(checkFrozenKey(noRule).join('\n'), /337 entries, not 338/);
  assert.match(checkFrozenKey(compiler).join('\n'), /provenance\.compiler is not g1\.1/);
  assert.match(checkFrozenKey(arcs).join('\n'), new RegExp(`not the frozen ${FROZEN_KEY_SHA256}`));
  assert.match(checkFrozenKey(extra).join('\n'), /not the frozen b4167243/);
});

test('guard: checkShippedGraph rejects a graph without the key (the V8.6 bytes) and a key that is not last', () => {
  const { restrictions, ...stripped } = shipped;
  assert.ok(restrictions);
  const v86 = JSON.stringify(stripped);
  assert.match(checkShippedGraph(v86).join('\n'), /`restrictions` is not the last top-level key/);
  assert.match(checkShippedGraph(v86).join('\n'), /the graph has no `restrictions` key/);
  const first = JSON.stringify({ restrictions, ...stripped });
  assert.match(checkShippedGraph(first).join('\n'), /is not the last top-level key/);
  for (const bad of [undefined, null, '', 'not json', '[]', '5', 'null']) {
    let errs: string[] = [];
    assert.doesNotThrow(() => { errs = checkShippedGraph(bad as string); }, String(bad));
    assert.ok(errs.length > 0, `${String(bad)} must be rejected`);
  }
});

test('guard: checkFrozenSources rejects missing and altered inputs (synthetic text)', () => {
  const T = FROZEN_DATE_PIN;
  const meta = (o: object = {}) => JSON.stringify({ sha256: FROZEN_EXTRACT_SHA256, datePin: T, ...o });
  const ok = { extractText: `{"datePin":"${T}","elements":[]}`, metaText: meta(), roadText: '{}', roadMetaText: JSON.stringify({ osmBaseTimestamp: T }) };
  // synthetic text can never hash to the frozen digests, so only the specific reasons below are asserted
  const run = (over: object) => checkFrozenSources({ ...ok, ...over }).join('\n');
  assert.match(run({ extractText: undefined }), /kuching-restrictions\.json is missing/);
  assert.match(run({ extractText: null }), /kuching-restrictions\.json is missing/);
  assert.match(run({ metaText: undefined }), /kuching-restrictions\.meta\.json is missing/);
  assert.match(run({ roadText: undefined }), /kuching\.json is missing/);
  assert.match(run({ roadText: 5 }), /kuching\.json is missing or not file content/);
  assert.match(run({ roadMetaText: undefined }), /kuching\.meta\.json is missing/);
  assert.match(run({ extractText: ok.extractText + ' ' }), /kuching-restrictions\.json sha256 is [0-9a-f]{64}, not the frozen/);
  assert.match(run({ metaText: meta({ sha256: 'f'.repeat(64) }) }), /meta\.json sha256 does not match the extract/);
  assert.match(run({ metaText: meta({ datePin: '2026-11-15T00:00:00Z' }) }), /kuching-restrictions\.meta\.json datePin is not 2026-11-14T16:38:21Z/);
  assert.match(run({ extractText: '{"datePin":"2026-11-15T00:00:00Z"}' }), /the extract's datePin is not/);
  assert.match(run({ roadMetaText: JSON.stringify({ osmBaseTimestamp: '2026-11-15T00:00:00Z' }) }), /kuching\.meta\.json osmBaseTimestamp is not/);
  assert.match(run({ roadText: '{} ' }), new RegExp(`kuching\\.json sha256 is [0-9a-f]{64}, not the frozen ${FROZEN_ROAD_SHA256}`));
  for (const junk of [{}, { extractText: '', metaText: 'x', roadText: 5, roadMetaText: '[]' }, { metaText: 'null', roadMetaText: 'null' }]) {
    assert.doesNotThrow(() => checkFrozenSources(junk as never));
    assert.ok(checkFrozenSources(junk as never).length > 0);
  }
  assert.ok(checkFrozenSources({}).every((e) => e.includes(DOC)));
});

const haveSrc = ['kuching-restrictions.json', 'kuching-restrictions.meta.json', 'kuching.json', 'kuching.meta.json'].every((f) => existsSync(`data-src/osm/${f}`));
test('guard: the real data-src files pass and single-byte changes fail (skips cleanly when data-src is absent)', { skip: !haveSrc }, () => {
  const read = (f: string) => readFileSync(`data-src/osm/${f}`);
  const real = { extractText: read('kuching-restrictions.json'), metaText: read('kuching-restrictions.meta.json'), roadText: read('kuching.json'), roadMetaText: read('kuching.meta.json') };
  assert.deepEqual(checkFrozenSources(real), []);
  const flip = (b: Buffer) => { const c = Buffer.from(b); c[c.length - 1] ^= 1; return c; };
  assert.match(checkFrozenSources({ ...real, extractText: flip(real.extractText) }).join('\n'), /kuching-restrictions\.json sha256 is/);
  assert.match(checkFrozenSources({ ...real, roadText: flip(real.roadText) }).join('\n'), /kuching\.json sha256 is/);
  assert.match(checkFrozenSources({ ...real, metaText: Buffer.from(real.metaText.toString('utf8').replace(`"datePin": "${FROZEN_DATE_PIN}"`, '"datePin": "2026-11-15T00:00:00Z"')) }).join('\n'), /meta\.json datePin is not/);
  assert.match(checkFrozenSources({ ...real, metaText: Buffer.from(real.metaText.toString('utf8').replace(FROZEN_EXTRACT_SHA256, 'f'.repeat(64))) }).join('\n'), /meta\.json sha256/);
});

test('guard ordering: build-graph.ts fails closed before any work and before its only write', () => {
  const src = readFileSync('tools/generate-world/build-graph.ts', 'utf8');
  const exitAt = src.indexOf("process.argv.includes('--drive') && !process.argv.includes('--restrictions')");
  assert.ok(exitAt > 0, 'the --drive-without---restrictions exit exists');
  assert.ok(src.slice(exitAt, exitAt + 400).includes('process.exit(1)'), 'it exits non-zero');
  for (const work of ['const manifest', 'loadOsm()', 'guardedGraphWrite(', 'readFileSync(`${OUT}', 'checkFrozenSources(']) assert.ok(src.indexOf(work) > exitAt, `${work} comes after the exit`);
  // the full-output guard owns the only write: build-graph.ts has no write of its own
  assert.ok(!/writeFileSync|renameSync|appendFileSync|copyFileSync|createWriteStream/.test(src), 'no write primitive in build-graph.ts');
  assert.ok(/import \{[^}]*guardedGraphWrite[^}]*\} from '\.\/restrictions-freeze\.ts'/.test(src), 'guardedGraphWrite is imported');
  assert.equal(src.split('guardedGraphWrite(').length - 1, 1, 'exactly one guardedGraphWrite call');
  const checkAt = src.indexOf('checkFrozenKey(graph.restrictions)');
  assert.ok(checkAt > 0 && checkAt < src.indexOf('guardedGraphWrite('), 'checkFrozenKey precedes the only write');
  assert.ok(src.indexOf('checkFrozenSources(') < src.indexOf('const manifest'), 'the source caches are checked before any work');
  assert.ok(src.slice(checkAt, checkAt + 400).includes('nothing written'), 'a mismatch throws "nothing written"');
  assert.ok(!src.includes('writing the plain V8.6 graph WITHOUT'), 'the old warn-and-write branch is gone');
  const missing = src.indexOf('is missing: the frozen restriction snapshot cannot be rebuilt, nothing written');
  assert.ok(missing > 0, 'a missing extract throws "nothing written"');
  assert.ok(/throw new Error\(`--restrictions was given/.test(src));
});

test('guard scripts: the preflight runs first, the drive build always has --restrictions, and there is no override', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
  const first = (s: string) => s.split('&&')[0].trim();
  const PRE = 'node tools/generate-world/restrictions-preflight.ts';
  assert.equal(first(pkg.scripts['data:graph']), PRE, 'data:graph starts with the preflight');
  // full-output freeze: these scripts are refused FIRST (the original chain stays behind the refusal)
  const REFUSED = ['data:build', 'data:all', 'data:fetch', 'data:streetscape', 'data:places', 'data:restrictions:fetch'];
  for (const name of REFUSED) assert.equal(first(pkg.scripts[name]), `${PRE} --refuse ${name}`, `${name} starts with its refusal`);
  const GENERATORS = /build\.ts|build-streetscape\.ts|build-places\.ts|extract-map-data\/fetch-|npm run data:(fetch|build|streetscape|places)/;
  for (const [name, cmd] of Object.entries(pkg.scripts)) {
    cmd.split('&&').forEach((part, i) => { if (GENERATORS.test(part)) assert.ok(i > 0 && REFUSED.includes(name), `${name}: a generator runs without a refusal in front of it`); });
  }
  const driveStep = pkg.scripts['data:graph'].split('&&').find((p) => p.includes('--drive'))!;
  assert.ok(driveStep.includes('--restrictions'));
  assert.ok(pkg.scripts['data:build'].indexOf('restrictions-preflight') < pkg.scripts['data:build'].indexOf('build.ts'), 'data:build preflights before build.ts');
  assert.ok(pkg.scripts['data:all'].indexOf('restrictions-preflight') < pkg.scripts['data:all'].indexOf('data:fetch'), 'data:all preflights before data:fetch');
  for (const [name, cmd] of Object.entries(pkg.scripts)) {
    for (const part of cmd.split('&&')) if (part.includes('build-graph.ts') && part.includes('--drive')) assert.ok(part.includes('--restrictions'), `${name}: --drive without --restrictions`);
    if (name !== 'data:restrictions:fetch') assert.ok(!/--force|--skip|--no-guard|--override|--unfreeze/i.test(cmd), `${name}: override flag`);
    assert.ok(!/(^|\s)[A-Z][A-Z0-9_]*=/.test(cmd), `${name}: environment variable assignment`);
    // the only flag the preflight accepts is `--refuse <this script's own name>`, which can only make it refuse
    for (const part of cmd.split('&&')) if (part.includes('preflight.ts') && /preflight\.ts\s+--/.test(part)) assert.ok(part.trim().endsWith(`--refuse ${name}`), `${name}: unexpected flag on the preflight`);
  }
  // the guard code reads no environment and no network; the only argument it reads is `--refuse`
  for (const f of ['tools/generate-world/restrictions-freeze.ts', 'tools/generate-world/restrictions-preflight.ts']) {
    const t = readFileSync(f, 'utf8');
    assert.ok(!/process\.env/.test(t), `${f} reads no env`);
    assert.ok(!/fetch\(|node:https?|node:net/.test(t), `${f} uses no network`);
  }
  const pre = readFileSync('tools/generate-world/restrictions-preflight.ts', 'utf8');
  assert.deepEqual([...pre.matchAll(/process\.argv[^\n;]*/g)].map((m) => m[0]), ['process.argv.slice(2)'], 'argv is read once');
  assert.ok(/args\[0\] === '--refuse'/.test(pre));
  assert.ok(!/writeFileSync|mkdirSync|rmSync|unlinkSync|renameSync/.test(pre), 'the preflight writes nothing');
  assert.ok(!/process\.argv/.test(readFileSync('tools/generate-world/restrictions-freeze.ts', 'utf8')), 'the freeze module reads no argv');
  assert.equal(FROZEN_ROAD_SHA256.length, 64);
});

// ------------------------------------------------------------------------------------------------------------
// Full-output freeze: the production write decision, with a writer spy
// ------------------------------------------------------------------------------------------------------------
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex');
const walkText = readFileSync('public/data/kuching/graph.json', 'utf8');

test('freeze: the constants are the full sha256 of the committed shipped graphs', () => {
  assert.equal(sha(graphText), FROZEN_DRIVE_GRAPH_SHA256);
  assert.equal(sha(walkText), FROZEN_WALK_GRAPH_SHA256);
  for (const h of [FROZEN_DRIVE_GRAPH_SHA256, FROZEN_WALK_GRAPH_SHA256, FROZEN_EXTRACT_META_SHA256, FROZEN_ROAD_META_SHA256, FROZEN_KEY_SHA256, FROZEN_EXTRACT_SHA256, FROZEN_ROAD_SHA256]) assert.match(h, /^[0-9a-f]{64}$/, 'a full 64-hex digest, never a prefix');
  assert.deepEqual(checkShippedWalkGraph(walkText), []);
  assert.equal(sha(JSON.stringify((() => { const { restrictions, ...rest } = shipped; return rest; })())), 'be39a7329951c99e8768b4c856c2e9d9503f8f18cb773e5df49970e4ff04a398', 'stripped key = V8.6');
});

const meta4 = ['kuching-restrictions.meta.json', 'kuching.meta.json'].every((f) => existsSync(`data-src/osm/${f}`));
test('freeze: the meta constants equal the real meta files (skips cleanly when data-src is absent)', { skip: !meta4 }, () => {
  assert.equal(sha(readFileSync('data-src/osm/kuching-restrictions.meta.json')), FROZEN_EXTRACT_META_SHA256);
  assert.equal(sha(readFileSync('data-src/osm/kuching.meta.json')), FROZEN_ROAD_META_SHA256);
});

test('freeze: guardedGraphWrite writes the exact frozen bytes once, and nothing else, ever', () => {
  const run = (kind: 'drive' | 'walk', text: unknown) => {
    const calls: [string, string][] = [];
    let err: Error | undefined;
    try { guardedGraphWrite(kind, 'out/x.json', text, (p, t) => calls.push([p, t])); } catch (e) { err = e as Error; }
    return { calls, err };
  };
  const ok = run('drive', graphText);
  assert.deepEqual([ok.calls.length, ok.calls[0]?.[0], ok.calls[0]?.[1] === graphText, ok.err], [1, 'out/x.json', true, undefined]);
  const okWalk = run('walk', walkText);
  assert.deepEqual([okWalk.calls.length, okWalk.calls[0]?.[1] === walkText], [1, true]);
  const { restrictions, ...stripped } = shipped;
  const oneRule = JSON.parse(graphText); oneRule.restrictions.rules.pop();
  const changedKey = JSON.parse(graphText); changedKey.restrictions.provenance.compiler = 'g1.2';
  const renamedRoad = JSON.parse(graphText); renamedRoad.names[0] = `${renamedRoad.names[0]} X`; // changed road graph, UNCHANGED restriction key
  assert.deepEqual(checkFrozenKey(renamedRoad.restrictions), [], 'the key alone cannot see a changed road graph');
  const bad: [string, 'drive' | 'walk', unknown][] = [
    ['restrictions deleted (V8.6 bytes)', 'drive', JSON.stringify(stripped)], ['one rule removed', 'drive', JSON.stringify(oneRule)],
    ['changed key', 'drive', JSON.stringify(changedKey)], ['renamed names[0], key unchanged', 'drive', JSON.stringify(renamedRoad)],
    ['one-byte change', 'drive', `${graphText} `], ['walking bytes as drive', 'drive', walkText], ['drive bytes as walk', 'walk', graphText],
    ['one-byte change (walk)', 'walk', `${walkText} `], ['null', 'drive', null], ['number', 'drive', 5], ['undefined', 'walk', undefined],
    ['unknown kind', 'x' as 'drive', graphText],
  ];
  for (const [name, kind, text] of bad) {
    const r = run(kind, text);
    assert.equal(r.calls.length, 0, `${name}: the writer must not be called`);
    assert.match(r.err?.message ?? '', /nothing written/, name);
  }
});

test('freeze: every exported check is total (null, scalars, throwing getters, revoked proxies never throw)', () => {
  const revoked = (() => { const p = Proxy.revocable({}, {}); p.revoke(); return p.proxy; })();
  const getters = {
    get rules(): unknown { throw new Error('boom'); }, get provenance(): unknown { throw new Error('boom'); },
    get extractText(): unknown { throw new Error('boom'); }, get metaText(): unknown { throw new Error('boom'); },
    get roadText(): unknown { throw new Error('boom'); }, get roadMetaText(): unknown { throw new Error('boom'); },
  };
  const inputs: unknown[] = [undefined, null, 5, 'x', [], {}, getters, revoked, { rules: 1n }, Symbol('s')];
  for (const x of inputs) {
    assert.doesNotThrow(() => checkFrozenKey(x));
    assert.doesNotThrow(() => checkFrozenSources(x));
    assert.doesNotThrow(() => checkShippedGraph(x));
    assert.doesNotThrow(() => checkShippedWalkGraph(x));
    assert.doesNotThrow(() => checkGraphOutput('drive', x));
    assert.doesNotThrow(() => checkGraphOutput(x, graphText));
    assert.ok(checkFrozenSources(x).length > 0 && checkShippedGraph(x).length > 0 && checkGraphOutput('walk', x).length > 0);
  }
  assert.ok(checkFrozenKey(getters).length > 0 && checkFrozenKey(revoked).length > 0);
});

const have4 = ['kuching-restrictions.json', 'kuching-restrictions.meta.json', 'kuching.json', 'kuching.meta.json'].every((f) => existsSync(`data-src/osm/${f}`));
test('freeze: a changed meta query, osmBase or road-meta byte is refused (skips cleanly when data-src is absent)', { skip: !have4 }, () => {
  const read = (f: string) => readFileSync(`data-src/osm/${f}`);
  const real = { extractText: read('kuching-restrictions.json'), metaText: read('kuching-restrictions.meta.json'), roadText: read('kuching.json'), roadMetaText: read('kuching.meta.json') };
  assert.deepEqual(checkFrozenSources(real), []);
  const metaText = real.metaText.toString('utf8');
  assert.ok(metaText.includes('out skel;"') && metaText.includes('"osmBase": "2026-11-19T03:22:45Z"'));
  const query = checkFrozenSources({ ...real, metaText: metaText.replace('out skel;"', 'out skel;\\n"') }); // query + "\n", still valid JSON
  assert.match(query.join('\n'), /kuching-restrictions\.meta\.json sha256 is [0-9a-f]{64}, not the frozen/);
  const base = checkFrozenSources({ ...real, metaText: metaText.replace('"osmBase": "2026-11-19T03:22:45Z"', '"osmBase": "2026-11-19T03:22:46Z"') });
  assert.match(base.join('\n'), /kuching-restrictions\.meta\.json sha256 is/);
  const roadMeta = real.roadMetaText.toString('utf8');
  assert.match(checkFrozenSources({ ...real, roadMetaText: roadMeta.replace('"elements": 12180', '"elements": 12181') }).join('\n'), /kuching\.meta\.json sha256 is/);
});

// ------------------------------------------------------------------------------------------------------------
// Private exclusive staging file (review 8, Major 1). Everything happens inside a fresh os.tmpdir() directory.
// ------------------------------------------------------------------------------------------------------------
function withTmp(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'k3d-staging-'));
  try { fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const names = (dir: string) => readdirSync(dir).sort();
const rd = (p: string) => readFileSync(p, 'utf8');
const VICTIM = 'victim: precious bytes that must never change\n';
/** Plants an unrelated sibling set that no failure may ever touch. */
function plant(dir: string): Record<string, string> {
  const files = { 'dest.json.tmp': 'planted tmp', '.dest.json.foreign.staging': 'foreign staging', 'other.staging': 'other' };
  for (const [n, c] of Object.entries(files)) writeFileSync(join(dir, n), c);
  return files;
}
const untouched = (dir: string, files: Record<string, string>) => { for (const [n, c] of Object.entries(files)) assert.equal(rd(join(dir, n)), c, `${n} untouched`); };

test('staging: hard links planted at the old predictable and other guessable names are never written through', (t) => {
  withTmp((dir) => {
    const dest = join(dir, 'dest.json'), victim = join(dir, 'victim.txt');
    writeFileSync(dest, 'old live bytes'); writeFileSync(victim, VICTIM);
    const guesses = ['dest.json.tmp', 'dest.json.staging', '.dest.json.staging', 'dest.json.new', `.dest.json.${process.pid}.staging`];
    let linked = 0;
    try { for (const g of guesses) { linkSync(victim, join(dir, g)); linked++; } }
    catch (e) { t.diagnostic(`linkSync unsupported here (${(e as Error).message}); hard-link assertion skipped`); }
    atomicGraphWrite('drive', dest, graphText);
    assert.equal(rd(dest), graphText, 'destination holds the new bytes');
    assert.equal(rd(victim), VICTIM, 'victim bytes unchanged');
    for (const g of guesses.slice(0, linked)) assert.equal(rd(join(dir, g)), VICTIM, `${g} (planted link) untouched`);
    guardedGraphWrite('walk', dest, walkText); // the production entry point with its default writer
    assert.equal(rd(dest), walkText);
    assert.equal(rd(victim), VICTIM, 'victim unchanged after the production entry point too');
    assert.deepEqual(names(dir), ['dest.json', ...guesses.slice(0, linked), 'victim.txt'].sort(), 'no staging debris');
  });
});

test('staging: an existing file or symlink at the chosen staging name is never opened; a new name is retried, then it throws', () => {
  withTmp((dir) => {
    const dest = join(dir, 'dest.json'), victim = join(dir, 'victim.txt');
    writeFileSync(dest, 'old live bytes'); writeFileSync(victim, VICTIM);
    const stage = (hex: string) => join(dir, `.dest.json.${process.pid}.${hex}.staging`);
    writeFileSync(stage('aaaa'), 'planted file');
    let symlinked = true;
    try { symlinkSync(victim, stage('bbbb')); } catch { symlinked = false; } // may need privileges on Windows
    const seq = ['aaaa', ...(symlinked ? ['bbbb'] : []), 'cccc'];
    let i = 0;
    atomicGraphWrite('drive', dest, graphText, { randomHex: () => seq[i++] });
    assert.equal(i, seq.length, 'retried with a new name after each EEXIST');
    assert.equal(rd(dest), graphText);
    assert.equal(rd(stage('aaaa')), 'planted file', 'planted file not reused');
    assert.equal(rd(victim), VICTIM, 'symlink target not written');
    // always the same name: bounded retries, then a throw with nothing touched
    writeFileSync(dest, 'old live bytes');
    let calls = 0;
    assert.throws(() => atomicGraphWrite('drive', dest, graphText, { randomHex: () => { calls++; return 'aaaa'; } }), /no unused staging name/);
    assert.ok(calls >= 2 && calls <= 32, `bounded retries (${calls})`);
    assert.equal(rd(dest), 'old live bytes');
    assert.equal(rd(stage('aaaa')), 'planted file');
    assert.equal(rd(victim), VICTIM);
  });
});

test('staging: a failure at open, write, close, verify or rename leaves the live graph and every foreign file untouched and removes only its own staging file', () => {
  const boom = (m: string) => () => { throw new Error(m); };
  type Ops = Parameters<typeof atomicGraphWrite>[3];
  const scenarios: [string, Ops, boolean][] = [
    ['open', { openExclusive: boom('open boom') }, false],
    ['write', { write: boom('write boom') }, true],
    ['partial write then failure', { write: (fd, d) => { writeSync(fd, d, 0, 10); throw new Error('write boom'); } }, true],
    ['fsync', { fsync: boom('fsync boom') }, true],
    ['close', { close: boom('close boom') }, true],
    ['verify mismatch', { read: () => Buffer.from('tampered') }, true],
    ['rename', { rename: boom('rename boom') }, true],
  ];
  for (const [name, ops, created] of scenarios) withTmp((dir) => {
    const dest = join(dir, 'dest.json');
    writeFileSync(dest, 'old live bytes');
    const foreign = plant(dir);
    const before = names(dir);
    let staged: string | undefined;
    const withSpy: Ops = { openExclusive: (p) => { staged = p; return openFd(p, 'wx'); }, ...ops };
    assert.throws(() => atomicGraphWrite('drive', dest, graphText, withSpy), name === 'verify mismatch' ? /not the frozen/ : /boom/, name);
    assert.equal(rd(dest), 'old live bytes', `${name}: live graph unchanged`);
    assert.deepEqual(names(dir), before, `${name}: own staging file removed, nothing else changed`);
    untouched(dir, foreign);
    if (created) assert.ok(staged, `${name}: a staging file had been created`);
  });
});

test('staging: the staged bytes are verified, not trusted (corrupt staging never replaces the live graph)', () => {
  withTmp((dir) => {
    const dest = join(dir, 'dest.json');
    writeFileSync(dest, 'old live bytes');
    let renames = 0;
    // the write silently stores different bytes: only the re-read can notice
    assert.throws(() => atomicGraphWrite('drive', dest, graphText, { write: (fd) => { writeSync(fd, Buffer.from('silently different')); }, rename: () => { renames++; } }), /not the frozen/);
    assert.equal(renames, 0, 'no rename on mismatch');
    assert.equal(rd(dest), 'old live bytes');
    assert.deepEqual(names(dir), ['dest.json']);
    // a walk write must hash to the walking graph, not the drive graph
    assert.throws(() => atomicGraphWrite('walk', dest, graphText), /not the frozen/);
    assert.equal(rd(dest), 'old live bytes');
    assert.deepEqual(names(dir), ['dest.json']);
  });
});

test('staging: success performs exactly one rename from a same-directory unpredictable staging name and leaves no debris', () => {
  withTmp((dir) => {
    const dest = join(dir, 'dest.json');
    writeFileSync(dest, 'old live bytes');
    const foreign = plant(dir);
    const renames: [string, string][] = [];
    atomicGraphWrite('drive', dest, graphText, { rename: (a, b) => { renames.push([a, b]); renameSync(a, b); } });
    assert.equal(renames.length, 1);
    assert.equal(renames[0][1], dest);
    const from = renames[0][0];
    assert.equal(from.slice(0, dir.length + 1), `${dir}${from[dir.length]}`, 'staged in the destination directory');
    assert.match(from.slice(dir.length + 1), new RegExp(`^\\.dest\\.json\\.${process.pid}\\.[0-9a-f]{32}\\.staging$`));
    assert.notEqual(from, `${dest}.tmp`, 'the old predictable name is not used');
    assert.equal(rd(dest), graphText);
    untouched(dir, foreign);
    assert.deepEqual(names(dir), ['.dest.json.foreign.staging', 'dest.json', 'dest.json.tmp', 'other.staging'], 'no staging debris');
    const a: string[] = [];
    for (let k = 0; k < 2; k++) atomicGraphWrite('drive', dest, graphText, { rename: (x, y) => { a.push(x); renameSync(x, y); } });
    assert.notEqual(a[0], a[1], 'two invocations never choose the same name');
  });
});
