// P1: what happens during the slow frames of a drive-bench --trace. The bench marks every frame over 80 ms with a
// user-timing span `k3d-slow-<ms>`; for each, this lists the longest trace events on every thread of the page's renderer
// and the GPU process that overlap it (complete events of 0.5 ms or more), and the garbage collections.
// Usage: node tools/dev/trace-slow.ts <trace.json> [--min=80] [--top=12] > report.txt
// Reads the trace line by line (Chrome writes one event per line; the file can be close to 1 GB).
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

const FILE = process.argv[2];
const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const MIN = +opt('min', '80'), TOP = +opt('top', '12');

interface Ev { name: string; cat: string; ts: number; dur: number; pid: number; tid: number; args?: any }
const threads = new Map<string, string>(), procs = new Map<number, string>();
const evs: Ev[] = [];
const slow: { name: string; ts: number; end: number }[] = [];
const open = new Map<string, number>();
let n = 0;
const rl = createInterface({ input: createReadStream(FILE, { encoding: 'utf8' }), crlfDelay: Infinity });
for await (let line of rl) {
  line = line.trim();
  if (!line.startsWith('{"')) continue;
  if (line.endsWith(',')) line = line.slice(0, -1);
  let e: any;
  try { e = JSON.parse(line); } catch { continue; }
  n++;
  if (e.ph === 'M') {
    if (e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args.name);
    if (e.name === 'process_name') procs.set(e.pid, e.args.name);
    continue;
  }
  if (typeof e.name === 'string' && e.name.startsWith('k3d-slow-')) {
    // user timing measures arrive as async begin / end pairs (or a complete event)
    if (e.ph === 'X') slow.push({ name: e.name, ts: e.ts, end: e.ts + e.dur });
    else if (e.ph === 'b' || e.ph === 'B') open.set(e.name + e.id, e.ts);
    else if ((e.ph === 'e' || e.ph === 'E') && open.has(e.name + e.id)) { slow.push({ name: e.name, ts: open.get(e.name + e.id)!, end: e.ts }); open.delete(e.name + e.id); }
    continue;
  }
  if (e.ph === 'X' && e.dur >= 500) evs.push({ name: e.name, cat: e.cat, ts: e.ts, dur: e.dur, pid: e.pid, tid: e.tid, args: e.name.includes('GC') || e.name === 'FunctionCall' || e.name === 'EventDispatch' || e.name.startsWith('GPUTask') ? e.args : undefined });
}
console.log(`events ${n}, kept ${evs.length}, slow frames ${slow.length}`);
const tname = (e: Ev) => `${procs.get(e.pid) ?? e.pid}/${threads.get(`${e.pid}:${e.tid}`) ?? e.tid}`;
slow.sort((a, b) => a.ts - b.ts);
const t0 = slow.length ? slow[0].ts : 0;
for (const s of slow) {
  const ms = +s.name.slice(9);
  if (ms < MIN) continue;
  console.log(`\n=== ${s.name} at +${((s.ts - t0) / 1e6).toFixed(1)} s (window ${((s.end - s.ts) / 1000).toFixed(1)} ms)`);
  const inWin = evs.filter((e) => e.ts < s.end && e.ts + e.dur > s.ts);
  const byThread = new Map<string, Ev[]>();
  for (const e of inWin) { const k = tname(e); if (!byThread.has(k)) byThread.set(k, []); byThread.get(k)!.push(e); }
  for (const [th, list] of byThread) {
    // overlap with the window, longest first
    const ov = (e: Ev) => (Math.min(e.ts + e.dur, s.end) - Math.max(e.ts, s.ts)) / 1000;
    list.sort((a, b) => ov(b) - ov(a));
    if (ov(list[0]) < 3) continue;
    console.log(`  [${th}]`);
    for (const e of list.slice(0, TOP)) {
      const a = e.args ? JSON.stringify(e.args).slice(0, 160) : '';
      console.log(`    ${ov(e).toFixed(1).padStart(6)} ms of ${(e.dur / 1000).toFixed(1)}  ${e.cat} ${e.name} +${((e.ts - s.ts) / 1000).toFixed(1)} ${a}`);
    }
  }
}
