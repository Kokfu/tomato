// P1: what the GPU process does inside its long WebGL command-buffer flushes (a drive-bench --trace).
// Lists every CommandBuffer::Flush on the GPU main thread longer than --min ms with the events nested in it
// (ANGLE / GL calls when the trace has the gpu.angle categories), summed by name.
// Usage: node tools/dev/trace-flush.ts <trace.json> [--min=30]
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

const FILE = process.argv[2];
const MIN = +(process.argv.find((a) => a.startsWith('--min='))?.slice(6) ?? '30') * 1000;
const threads = new Map<string, string>();
const all: { name: string; ts: number; dur: number; key: string; args?: any }[] = [];
const rl = createInterface({ input: createReadStream(FILE, { encoding: 'utf8' }), crlfDelay: Infinity });
for await (let line of rl) {
  line = line.trim();
  if (!line.startsWith('{"')) continue;
  if (line.endsWith(',')) line = line.slice(0, -1);
  let e: any;
  try { e = JSON.parse(line); } catch { continue; }
  if (e.ph === 'M' && e.name === 'thread_name') { threads.set(`${e.pid}:${e.tid}`, e.args.name); continue; }
  if (e.ph === 'X' && e.dur >= 100) all.push({ name: e.name, ts: e.ts, dur: e.dur, key: `${e.pid}:${e.tid}`, args: e.args && Object.keys(e.args).length ? e.args : undefined });
}
const gpu = [...threads].filter(([, n]) => n === 'CrGpuMain').map(([k]) => k);
const flushes = all.filter((e) => gpu.includes(e.key) && e.name === 'CommandBuffer::Flush' && e.dur >= MIN).sort((a, b) => b.dur - a.dur);
console.log(`flushes over ${MIN / 1000} ms: ${flushes.length}`);
for (const f of flushes.slice(0, 15)) {
  const inner = all.filter((e) => e.key === f.key && e.ts >= f.ts && e.ts + e.dur <= f.ts + f.dur && e !== f);
  const by = new Map<string, { n: number; ms: number }>();
  for (const e of inner) { const x = by.get(e.name) ?? { n: 0, ms: 0 }; x.n++; x.ms += e.dur / 1000; by.set(e.name, x); }
  const top = [...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, 12).map(([n, x]) => `${n} x${x.n} ${x.ms.toFixed(1)}`);
  const longest = inner.sort((a, b) => b.dur - a.dur).slice(0, 4).map((e) => `${e.name} ${(e.dur / 1000).toFixed(1)} ${e.args ? JSON.stringify(e.args).slice(0, 120) : ''}`);
  console.log(`\n${(f.dur / 1000).toFixed(1)} ms flush at ${(f.ts / 1e6).toFixed(2)} s\n  by name: ${top.join(' | ')}\n  longest: ${longest.join('\n           ')}`);
}
