// Serves the exported web of apps/universal (expo export --output-dir <dir>) with the fallback to index.html of an SPA, and sends
// /api/* to the contract mock, like the nginx of the web image (EXPO_PUBLIC_API_URL=/api). Only for the evidence scripts, never production.
//   node docs/progress/evidence/v-m-mapa/serve.mjs <export dir> [port=8091]        (MOCK_PORT, default 28300, is the mock's port)
import { createServer, request as forward } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const [,, root, port = '8091'] = process.argv;
const mockPort = Number(process.env.MOCK_PORT ?? 28300);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) {
    // Same-origin API, like the web image's nginx: /api/* goes to the contract mock.
    const upstream = forward({ host: 'localhost', port: mockPort, path: req.url.slice(4), method: req.method, headers: { ...req.headers, host: `localhost:${mockPort}` } }, (answer) => { res.writeHead(answer.statusCode, answer.headers); answer.pipe(res); });
    req.pipe(upstream); return;
  }
  // normalize() of an absolute path never climbs above «/», so the file stays inside the export directory.
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, path);
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html'); } catch { file = (await stat(`${file}.html`).then(() => `${file}.html`).catch(() => join(root, 'index.html'))); }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body); } catch { res.writeHead(404).end(); }
}).listen(Number(port));
