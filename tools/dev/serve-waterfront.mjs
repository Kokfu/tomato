// A local-only production preview. Does not invoke Vite, load .env, or serve source files.
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const host = '127.0.0.1';
const port = 61743;
const origin = 'http://' + host + ':' + port;
const root = fileURLToPath(new URL('../../dist', import.meta.url));
const types = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.json', 'application/json; charset=utf-8'],
  ['.bin', 'application/octet-stream'], ['.glb', 'model/gltf-binary'],
  ['.webp', 'image/webp'], ['.jpg', 'image/jpeg'], ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'], ['.txt', 'text/plain; charset=utf-8'],
]);

// Check raw paths before normalization. No directory listings, drive paths, alternate
// data streams, Windows device names, dot segments, or links outside this build.
async function asset(rawPath) {
  const pathname = decodeURIComponent(rawPath);
  if (!pathname.startsWith('/')) throw new Error('Invalid path');
  const name = pathname === '/' ? 'index.html' : pathname.slice(1);
  const parts = name.split('/');
  const type = types.get(extname(name));
  if (!type || parts.some(s => !/^[A-Za-z0-9_@-][A-Za-z0-9_@.-]*$/.test(s) ||
    s.endsWith('.') || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s))) throw new Error('Invalid asset');
  const file = join(root, ...parts);
  if (await realpath(file) !== file) throw new Error('Unexpected link');
  return { type, body: await readFile(file) };
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.headers.host !== host + ':' + port) return res.writeHead(403).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
  }
  try {
    const { type, body } = await asset(req.url.split('?')[0]);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404).end();
  }
});

server.on('error', err => {
  console.error(err.code === 'EADDRINUSE'
    ? 'Port 61743 is already in use. No other server was stopped. Check for an existing preview window.'
    : 'Could not start preview: ' + err.message);
  process.exitCode = 1;
});

try {
  await Promise.all([asset('/'), asset('/data/kuching/manifest.json')]);
  server.listen(port, host, () => {
    const url = origin + '/';
    console.log('Kuching Waterfront: ' + url);
    console.log('Keep this window open while playing. Close it or press Ctrl+C to stop.');
    if (process.argv.includes('--open') && process.platform === 'win32') {
      execFile('cmd.exe', ['/d', '/c', 'start', url], { windowsHide: true }, err => {
        if (err) console.log('Open the address above in your browser.');
      });
    }
  });
} catch {
  console.error('No usable local dist build. Run npm.cmd run build in the project folder, then try again.');
  process.exitCode = 1;
}
