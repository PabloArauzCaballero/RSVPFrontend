// Local gateway for the provider-picture e2e (e2e/proveedor-imagenes-sin-aprobar.mjs). It stands in front of the REAL provider-catalog service and changes only what a
// provider's pictures look like, because that service cannot produce an uploaded logo or photo without object storage:
//   - `/providers` (cards) and `/providers/{id}/microsite` get picture addresses on this gateway, by provider:
//       banquetes-andinos…   all approved:     card photo, logo and a two-picture gallery whose first picture loads and whose second one answers 403
//       luz-y-sonido…        none approved:    card photo, logo and gallery pointing to files that answer 403 (what the media service does with an unapproved file)
//       anything else        no pictures at all (the service's own answer)
//   - `/__media/ok.svg` is a picture that loads; `/__media/not-approved.webp` answers 403 problem+json.
//   - the invitation (`/celebrations/public/*`, `/media/*`) is served by the repo's fixture API (scripts/fixture-api.mjs), because celebration-site does not run here.
// Everything else passes through untouched. Synthetic data; no secrets.
//   UPSTREAM=http://127.0.0.1:8000 FIXTURE=http://127.0.0.1:28100 PORT=8010 node apps/seo-web/e2e/fixtures/provider-media-gateway.mjs
import http from 'node:http';

const UPSTREAM = new URL(process.env.UPSTREAM ?? 'http://127.0.0.1:8000');
const FIXTURE = new URL(process.env.FIXTURE ?? 'http://127.0.0.1:28100');
const PORT = Number(process.env.PORT ?? 8010);
const self = `http://127.0.0.1:${PORT}`;
const OK = `${self}/__media/ok.svg`;
const DENIED = `${self}/__media/not-approved.webp`;
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#9bb7d4"/><circle cx="240" cy="180" r="90" fill="#f4e3b2"/></svg>';
const scenario = (slug) => (slug?.startsWith('banquetes-andinos') ? 'approved' : slug?.startsWith('luz-y-sonido') ? 'none-approved' : 'plain');
const slugs = new Map(); // providerId -> providerSlug, learnt from the cards

const dressCard = (card) => {
  slugs.set(card.providerId, card.providerSlug);
  const kind = scenario(card.providerSlug);
  if (kind === 'approved') return { ...card, imageUrl: OK, logoUrl: OK };
  if (kind === 'none-approved') return { ...card, imageUrl: DENIED, logoUrl: DENIED };
  return card;
};
const dressMicrosite = (microsite) => {
  const kind = scenario(slugs.get(microsite.providerId));
  if (kind === 'approved') return { ...microsite, logo: { mediaId: 'a0a0a0a0-0000-4000-8000-000000000001', url: OK }, gallery: [{ mediaId: 'a0a0a0a0-0000-4000-8000-000000000002', url: OK, alt: { 'es-BO': 'Salón armado', 'en-US': 'Set-up hall' } }, { mediaId: 'a0a0a0a0-0000-4000-8000-000000000003', url: DENIED, alt: { 'es-BO': 'Foto sin aprobar', 'en-US': 'Unapproved photo' } }] };
  if (kind === 'none-approved') return { ...microsite, logo: { mediaId: 'b0b0b0b0-0000-4000-8000-000000000001', url: DENIED }, gallery: [{ mediaId: 'b0b0b0b0-0000-4000-8000-000000000002', url: DENIED, alt: { 'es-BO': 'Foto sin aprobar', 'en-US': 'Unapproved photo' } }] };
  return microsite;
};
const rewrite = (path, body) => {
  try {
    const json = JSON.parse(body);
    if (path === '/providers' && Array.isArray(json.items)) return JSON.stringify({ ...json, items: json.items.map(dressCard) });
    if (/^\/providers\/[0-9a-f-]{36}\/microsite$/.test(path)) return JSON.stringify(dressMicrosite(json));
  } catch { /* not JSON: untouched */ }
  return body;
};

http.createServer((req, res) => {
  const cors = { 'access-control-allow-origin': req.headers.origin ?? '*', 'access-control-allow-credentials': 'true', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/__media/ok.svg') { res.writeHead(200, { ...cors, 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }).end(SVG); return; }
  if (path === '/__media/not-approved.webp') { res.writeHead(403, { ...cors, 'content-type': 'application/problem+json' }).end(JSON.stringify({ title: 'Not approved', status: 403 })); return; }
  const target = path.startsWith('/celebrations/public') || path.startsWith('/media/') ? FIXTURE : UPSTREAM;
  const up = http.request({ host: target.hostname, port: target.port, path: req.url, method: req.method, headers: { ...req.headers, host: target.host, 'accept-encoding': 'identity' } }, (answer) => {
    const headers = { ...answer.headers, ...cors };
    if (target === FIXTURE || !(answer.headers['content-type'] ?? '').includes('json')) { res.writeHead(answer.statusCode ?? 502, headers); answer.pipe(res); return; }
    const chunks = [];
    answer.on('data', (chunk) => chunks.push(chunk));
    answer.on('end', () => { const body = rewrite(path, Buffer.concat(chunks).toString('utf8')); delete headers['content-length']; res.writeHead(answer.statusCode ?? 502, headers).end(body); });
  });
  up.on('error', () => res.writeHead(502, cors).end());
  req.pipe(up);
}).listen(PORT, '127.0.0.1', () => process.stdout.write(`provider-media gateway on ${self}\n`));
