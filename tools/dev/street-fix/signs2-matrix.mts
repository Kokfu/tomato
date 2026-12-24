// Street fix round 4 (`signs2`): shoot a views file from a frozen build in two arms, under the bench lock.
// Usage: node tools/dev/street-fix/signs2-matrix.mts <dist> <outDir> <views.json> [--arms=off:signs2=0,on:] [--sets=dh-day,dl-night,...] [--only=a+b] [--port=4184] [--wait=40]
//   a set: d (1024 x 768) or p (390 x 844, touch), h (High) or l (Low), then -day or -night. The lock is taken for one
//   set at a time (waiting at most --wait minutes) and always released. Writes <outDir>/<set>/<arm>/<view>.jpg, shots.log.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmdirSync, unlinkSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';

const [dist, out, viewsFile, ...rest] = process.argv.slice(2);
const opt = (k: string, d: string): string => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const arms = opt('arms', 'off:signs2=0,on:').split(',').map((a) => { const i = a.indexOf(':'); return [a.slice(0, i), a.slice(i + 1).replace(/\+/g, ',')] as const; });
const sets = opt('sets', 'dh-day,dl-day,ph-day,pl-day,dh-night,dl-night,ph-night,pl-night').split(','), port = +opt('port', '4184');
const only = opt('only', ''), LOCK = 'D:/Projects/tomato-builds/bench.lock', wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
const views = (JSON.parse(readFileSync(viewsFile, 'utf8')) as Record<string, unknown>[]).filter((v) => !only || v.name === '00-warm' || only.split('+').includes(String(v.name)));
mkdirSync(out, { recursive: true });
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', dist, '--port', String(port), '--strictPort'], { stdio: 'ignore' });
let bad = 0;
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(`http://localhost:${port}/`)).ok) break; } catch { /* not up yet */ } await wait(500); }
  for (const set of sets) {
    const phone = set[0] === 'p', high = set[1] === 'h', night = set.endsWith('night'), vf = `${out}/${set}.views.json`, from = Date.now();
    writeFileSync(vf, JSON.stringify(views.map((v) => ({ ...v, size: phone ? [390, 844] : [1024, 768] }))));
    for (;;) {
      try { mkdirSync(LOCK); break; } catch {
        if (Date.now() - from > +opt('wait', '40') * 60_000) throw new Error(`lock still held: ${existsSync(`${LOCK}/owner.txt`) ? readFileSync(`${LOCK}/owner.txt`, 'utf8') : '?'}`);
        await wait(300);
      }
    }
    const got = Date.now();
    writeFileSync(`${LOCK}/owner.txt`, `street-signs: before/after pictures, about 2 min, ${new Date().toString()}\n`);
    try {
      for (const [arm, q] of arms) {
        const url = `http://localhost:${port}/?life=0&adapt=0${q ? `&${q}` : ''}`;
        const log = execFileSync(process.execPath, ['tools/dev/shots.ts', `${out}/${set}/${arm}`, `@${vf}`, `--url=${url}`, `--size=${phone ? '390x844' : '1024x768'}`, ...(phone ? ['--mobile'] : []),
          `--quality=${high ? 'high' : 'low'}`, '--quality-at-load', '--jpeg', '--clean', `--time=${night ? 'night' : 'day'}`, '--rain=0'], { encoding: 'utf8', timeout: 300_000 });
        appendFileSync(`${out}/shots.log`, `== ${set} ${arm}\n${log}`);
        console.log(set, arm, `waited ${Math.round((got - from) / 1000)} s, held ${Math.round((Date.now() - got) / 1000)} s`, /\[error\]|\[pageerror\]|timeout/i.test(log) ? (bad++, log.match(/.*(error|timeout).*/gi)!.slice(0, 3).join(' | ')) : 'ok');
      }
    } finally { try { unlinkSync(`${LOCK}/owner.txt`); rmdirSync(LOCK); } catch (e) { console.log('lock release:', String(e)); } }
    await wait(1500); // let another chat in
  }
} finally { vite.kill(); }
console.log(bad ? `${bad} runs with errors` : 'done');
