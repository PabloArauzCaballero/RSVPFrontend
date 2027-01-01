// Serves the exported web and sends /api/* to TEST (like the web image's nginx). Evidence only.
import { createServer } from 'node:http';
import { request as https } from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const [,, root, port = '8092'] = process.argv;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) {
    const headers = { ...req.headers, host: 'api.dev.doneapp.events' }; delete headers.origin; delete headers.referer;
    const up = https({ host: 'api.dev.doneapp.events', path: req.url.slice(4), method: req.method, headers }, (a) => {
      const h = { ...a.headers };
      if (h['set-cookie']) h['set-cookie'] = h['set-cookie'].map((c) => c.replace(/;\s*Domain=[^;]*/i, '').replace(/;\s*Path=\/[^;]*/i, '; Path=/'));
      res.writeHead(a.statusCode, h); a.pipe(res);
    });
    up.on('error', (e) => { res.writeHead(502).end(String(e)); });
    req.pipe(up); return;
  }
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, path);
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html'); } catch { file = (await stat(`${file}.html`).then(() => `${file}.html`).catch(() => join(root, 'index.html'))); }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body); } catch { res.writeHead(404).end(); }
}).listen(Number(port));
