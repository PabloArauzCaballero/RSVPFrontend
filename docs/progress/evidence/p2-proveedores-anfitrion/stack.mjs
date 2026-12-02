// P2 local walk: the REAL provider-catalog service (RSVPBackend feat/p2-proveedores-anfitrion, built dist) on a real Postgres with FORCE RLS,
// seeded through its own HTTP API, behind a tiny gateway that sends /providers, /listings and /r to it and everything else to the FE contract mock.
// Usage: PROVIDER_IT_SHARED_POSTGRES_URL=... node stack.mjs   (prints HOST_TOKEN=... and keeps running)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
// RSVP_BACKEND: path of a RSVPBackend checkout on feat/p2-proveedores-anfitrion with provider-catalog-service built (yarn build).
const BE = `${process.env.RSVP_BACKEND ?? '../RSVPBackend'}/apps/provider-catalog-service/test/support.mjs`;
const { createEnvironment, fulfillment, publishedListing, token, verifiedProvider } = await import(BE);

const GATEWAY_PORT = Number(process.env.GATEWAY_PORT ?? 28400);
const MOCK = `http://127.0.0.1:${process.env.MOCK_PORT ?? 28301}`;
const MOCK_CELEBRATION_ID = '5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6';
const media = (name) => `http://localhost:${GATEWAY_PORT}/media/${name}`;

const env = await createEnvironment({ env: { PROVIDER_ANON_QUOTES: 'off', GUEST_MARKETPLACE: process.env.GUEST_MARKETPLACE ?? 'off' } });
const seed = [
  { name: 'Salón Illimani', category: 'VENUE', city: 'la-paz', zones: ['La Paz', 'El Alto'], title: 'Salón para 300 personas', price: 1_500_000, photo: 0 },
  { name: 'Hacienda Mallasa', category: 'VENUE', city: 'la-paz', zones: ['La Paz'], title: 'Jardín y salón techado', price: 2_200_000, photo: 1 },
  { name: 'Foto Altiplano Estudio', category: 'PHOTOGRAPHY', city: 'la-paz', zones: ['La Paz', 'El Alto', 'Cochabamba'], title: 'Cobertura completa de boda', price: 350_000, photo: 2, extra: { title: 'Álbum impreso de 40 páginas', price: 90_000 } },
  { name: 'Banquetes Sabor Andino', category: 'CATERING', city: 'la-paz', zones: ['La Paz'], title: 'Menú de tres tiempos', price: 18_000, photo: 3 },
  { name: 'Mariachi Los Andes', category: 'MUSIC', city: 'la-paz', zones: ['La Paz', 'El Alto'], title: 'Show de 2 horas', price: 250_000, photo: 4 },
  { name: 'Flores del Valle', category: 'DECORATION', city: 'cochabamba', zones: ['Cochabamba'], title: 'Decoración floral completa', price: 600_000, photo: 5 },
];
for (const entry of seed) {
  const provider = await verifiedProvider(env, { name: entry.name });
  const listing = await publishedListing(env, provider, { category: entry.category, city: entry.city, titles: { 'es-BO': entry.title, 'en-US': entry.title }, descriptions: { 'es-BO': `${entry.title}. Consulta disponibilidad para tu fecha.` }, priceFromMinor: entry.price, fulfillment: fulfillment(entry.zones) });
  await env.db.query('UPDATE listing SET image_url = $1 WHERE id = $2', [media(`foto-${entry.photo}-0.jpg`), listing]);
  if (entry.extra) {
    const second = await publishedListing(env, provider, { category: entry.category, city: entry.city, titles: { 'es-BO': entry.extra.title }, priceFromMinor: entry.extra.price, fulfillment: fulfillment(entry.zones) });
    await env.db.query('UPDATE listing SET image_url = $1 WHERE id = $2', [media(`foto-${entry.photo}-1.jpg`), second]);
  }
}
const HOST_ID = process.env.HOST_ID ?? randomUUID();
console.log(`HOST_TOKEN=${token(HOST_ID, ['HOST'], { organizationIds: ['o-1'], email: 'ana@example.com', exp: 4102444800 })}`);
console.log(`PROVIDER=${env.runtime.address}`);

const toProvider = (path) => /^\/(providers|listings|r)(\/|\?|$)/.test(path);
const baseCors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type,x-correlation-id,idempotency-key,accept-language,if-match,x-session-transport', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-expose-headers': 'retry-after,etag,location' };
http.createServer(async (req, res) => {
  const cors = { ...baseCors, 'access-control-allow-origin': req.headers.origin ?? '*', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? baseCors['access-control-allow-headers'], vary: 'Origin' };
  try {
    if (req.url.startsWith('/media/')) { const file = await readFile(new URL(`./media/${req.url.slice(7).replace(/[^a-z0-9.-]/g, '')}`, import.meta.url)); res.writeHead(200, { 'content-type': 'image/jpeg', ...cors }); res.end(file); return; }
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const target = toProvider(req.url) ? env.runtime.address : MOCK;
    const headers = { ...req.headers }; delete headers.host; delete headers['content-length'];
    const upstream = await fetch(`${target}${req.url}`, { method: req.method, headers, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}), redirect: 'manual' });
    let body = Buffer.from(await upstream.arrayBuffer());
    // Fixture: the demo celebration's venue address names La Paz (the city the host section starts from).
    if (req.method === 'GET' && req.url.split('?')[0] === `/celebrations/${MOCK_CELEBRATION_ID}` && upstream.ok) {
      const json = JSON.parse(body.toString('utf8')); json.content = { ...json.content, locations: { main: { address: 'Av. Ballivián 555, Calacoto, La Paz, Bolivia' } } }; body = Buffer.from(JSON.stringify(json));
    }
    const out = {}; upstream.headers.forEach((value, key) => { if (!['content-length', 'content-encoding', 'transfer-encoding', 'connection'].includes(key) && !key.startsWith('access-control-')) out[key] = value; });
    res.writeHead(upstream.status, { ...out, ...cors }); res.end(body);
  } catch (error) { res.writeHead(502, cors); res.end(String(error)); }
}).listen(GATEWAY_PORT, () => console.log(`GATEWAY=http://localhost:${GATEWAY_PORT}`));
process.on('SIGTERM', async () => { await env.close(); process.exit(0); });
