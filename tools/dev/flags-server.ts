// Dev-server only: receives the owner's flagged spots (POST /__flags) and writes them into the project as
// docs/flags/<date-time>/ {flags.json, NN.jpg, README.md, points.json}. K3D_FLAGS_DIR writes somewhere else (tests).
// Only this computer's own browser is served: the dev server also listens on the LAN and the public host name.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { batchReadme, byDate, isSpotFlag, num, photoMatchPoints } from '../../src/spotflags/record.ts';
import type { SpotFlag } from '../../src/spotflags/record.ts';

export const MAX_BODY = 60 * 1024 * 1024;
export const MAX_FLAGS = 500;

export interface RequestInfo { method?: string; remote?: string; host?: string; origin?: string; contentType?: string }

/** Why a request is refused (status and text), or null. */
export function refuse(r: RequestInfo): [number, string] | null {
  if (r.method !== 'POST') return [405, 'POST only'];
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(r.remote ?? '')) return [403, 'only this computer can send flags'];
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(r.host ?? '')) return [403, 'open the game as http://localhost to send flags'];
  // (a page of another site must not be able to write here: it would need a pre-flight for this content type)
  if (r.origin !== undefined && r.origin !== `http://${r.host}` && r.origin !== `https://${r.host}`) return [403, 'request from another site'];
  if (!(r.contentType ?? '').startsWith('application/json')) return [415, 'JSON only'];
  return null;
}

/** The bytes of a JPEG data URL, or null. */
export function jpegBytes(dataUrl: string): Buffer | null {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl);
  const b = m ? Buffer.from(m[1], 'base64') : null;
  return b && b[0] === 0xff && b[1] === 0xd8 ? b : null;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const batchName = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

/** A new folder under `root` holding the batch. File names are made here, never taken from the request. */
export function writeBatch(root: string, flags: readonly SpotFlag[], now = new Date()): { dir: string; batch: string; count: number } {
  mkdirSync(root, { recursive: true });
  let batch = batchName(now), dir = join(root, batch);
  for (let i = 2; ; i++) {
    try { mkdirSync(dir); break; } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST' || i > 99) throw e;
      batch = `${batchName(now)}-${i}`;
      dir = join(root, batch);
    }
  }
  const list = byDate(flags);
  const out = list.map((f, i) => {
    const { thumb, sentAt: _sent, ...rest } = f;
    const bytes = jpegBytes(thumb);
    if (bytes) writeFileSync(join(dir, `${num(i)}.jpg`), bytes);
    return { number: i + 1, ...rest, image: bytes ? `${num(i)}.jpg` : null };
  });
  writeFileSync(join(dir, 'flags.json'), `${JSON.stringify({ version: 1, sent: now.toISOString(), flags: out }, null, 2)}\n`);
  writeFileSync(join(dir, 'points.json'), `${JSON.stringify(photoMatchPoints(list), null, 2)}\n`);
  writeFileSync(join(dir, 'README.md'), batchReadme(list, batch));
  return { dir, batch, count: list.length };
}

function handle(root: string, project: string, req: IncomingMessage, res: ServerResponse): void {
  const reply = (status: number, body: object) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(body));
  };
  const no = refuse({ method: req.method, remote: req.socket.remoteAddress, host: req.headers.host, origin: req.headers.origin, contentType: req.headers['content-type'] });
  if (no) { req.resume(); return reply(no[0], { error: no[1] }); }
  const chunks: Buffer[] = [];
  let size = 0;
  req.on('data', (c: Buffer) => {
    size += c.length;
    if (size <= MAX_BODY) chunks.push(c);
  });
  req.on('end', () => {
    if (size > MAX_BODY) return reply(413, { error: 'too much at once: delete some flags or use "Download all"' });
    try {
      const flags = (JSON.parse(Buffer.concat(chunks).toString('utf8')) as { flags?: unknown }).flags;
      if (!Array.isArray(flags) || !flags.length || flags.length > MAX_FLAGS || !flags.every(isSpotFlag)) return reply(400, { error: 'not a list of flags' });
      const r = writeBatch(root, flags);
      const rel = relative(project, r.dir);
      const folder = rel.startsWith('..') ? r.dir : rel.split(sep).join('/');
      reply(200, { folder, dir: r.dir, count: r.count });
    } catch (e) {
      reply(500, { error: e instanceof Error ? e.message : String(e) });
    }
  });
}

export function flagsPlugin(project: string): Plugin {
  return {
    name: 'k3d-spot-flags',
    apply: 'serve',
    configureServer(server) {
      const root = resolve(project, process.env.K3D_FLAGS_DIR || 'docs/flags');
      server.middlewares.use('/__flags', (req, res) => handle(root, resolve(project), req, res));
    },
  };
}
