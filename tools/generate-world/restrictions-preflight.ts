// G1 guard: read-only preflight, and the refusal used by the disabled generation scripts.
//
//   node tools/generate-world/restrictions-preflight.ts                      check the frozen snapshot; exit 1 on any failure
//   node tools/generate-world/restrictions-preflight.ts --refuse <script>    always print that <script> is disabled; exit 1
//
// Never uses the network, never writes, has no override: no flag or environment variable turns the refusal or the checks
// off (see tools/generate-world/restrictions-freeze.ts and docs/G1_REFRESH_HARDENING.md). The only argument read is
// `--refuse <script-name>`, which can only make the command refuse.
import { existsSync, readFileSync } from 'node:fs';
import { checkFrozenSources, checkGraphOutput, checkShippedGraph, FROZEN_DOC } from './restrictions-freeze.ts';

const args = process.argv.slice(2);
if (args[0] === '--refuse') {
  console.error(`${args[1] ?? 'this script'} is DISABLED during the G1 freeze: it would regenerate or download data that the frozen turn-restriction snapshot depends on. Nothing has been run or modified.`);
  console.error(`Any future regeneration goes through the separately approved refresh-hardening workflow: see ${FROZEN_DOC}. There is no override.`);
  process.exit(1);
}

const problems: string[] = [];
const read = (f: string): Buffer | undefined => {
  try { return existsSync(f) ? readFileSync(f) : undefined; } catch (e) { problems.push(`cannot read ${f}: ${(e as Error).message}`); return undefined; }
};
const driveGraph = read('public/data/kuching/drive-graph.json');
const errors = [
  ...checkFrozenSources({
    extractText: read('data-src/osm/kuching-restrictions.json'), metaText: read('data-src/osm/kuching-restrictions.meta.json'),
    roadText: read('data-src/osm/kuching.json'), roadMetaText: read('data-src/osm/kuching.meta.json'),
  }),
  ...checkShippedGraph(driveGraph),
  ...checkGraphOutput('walk', read('public/data/kuching/graph.json')),
  ...problems,
];
if (errors.length) {
  console.error(`restrictions preflight FAILED (${errors.length}): the frozen turn-restriction snapshot would not survive this command. Nothing has been modified.`);
  for (const e of errors) console.error(`  - ${e}`);
  console.error(`See ${FROZEN_DOC}. There is no override.`);
  process.exit(1);
}
console.log('restrictions preflight OK: frozen sources and both shipped graphs match the frozen snapshot (full-file hashes)');
