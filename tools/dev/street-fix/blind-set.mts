// Street fix round 3: blind sheets of one generator flag. For every view of a views file it puts the off and on shots
// side by side with tools/dev/blind-pair.ts, the sides shuffled by a seeded draw, and writes the key apart.
// Usage: node tools/dev/street-fix/blind-set.mts <offDir> <onDir> <outDir> <views.json> <seed> [photo-map.json] [--portrait]
//   writes <outDir>/<nn>.jpg (numbered, no view name), <outDir>/key.json ({ nn: { view, A: 'off'|'on', photo } }).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const portrait = args.includes('--portrait') ? ['--portrait'] : [];
const [offDir, onDir, outDir, viewsFile, seedArg, mapFile] = args.filter((arg) => arg !== '--portrait');
const views = (JSON.parse(readFileSync(viewsFile, 'utf8')) as { name: string }[]).map((v) => v.name).filter((n) => n !== '00-warm');
const map: Record<string, string | null> = mapFile ? JSON.parse(readFileSync(mapFile, 'utf8')) : {};
mkdirSync(outDir, { recursive: true });
let a = +seedArg >>> 0;
const rand = (): number => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// a shuffled order too, so sheet numbers do not follow the views file
const order = views.map((v) => [rand(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const key: Record<string, { view: string; A: 'off' | 'on'; photo: string | null }> = {};
order.forEach((view, i) => {
  const nn = String(i + 1).padStart(2, '0'), offF = `${offDir}/${view}.jpg`, onF = `${onDir}/${view}.jpg`;
  if (!existsSync(offF) || !existsSync(onF)) { console.log(`skip ${view}: missing shot`); return; }
  const offFirst = rand() < 0.5;
  execFileSync(process.execPath, ['tools/dev/blind-pair.ts', offFirst ? offF : onF, offFirst ? onF : offF, `${outDir}/${nn}.jpg`, '--clean', ...portrait], { stdio: 'inherit' });
  key[nn] = { view, A: offFirst ? 'off' : 'on', photo: map[view] ?? null };
});
writeFileSync(`${outDir}/key.json`, JSON.stringify(key, null, 1));
console.log(`${Object.keys(key).length} sheets in ${outDir}`);
