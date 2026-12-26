// Local stack for the live run of «Pega tu lista» (AN-5, V4-b, PF-4): the REAL Celebration and Guest/RSVP services of RSVPBackend, each on its
// own PostgreSQL database with its own migrations, and Guest's real projections. There is no Kong and no broker here (no Docker): a small proxy
// plays the two roles the browser needs, "/guests/*" -> Guest and CORS, and Celebration delivers its events in process. Any other service answers 503.
//
//   BACKEND_DIR=<RSVPBackend clone, built> PG_ADMIN_URL=postgresql://<admin>@127.0.0.1:<port>/postgres WORLD=<file to write, 0600> \
//   [PORT=18300] [ALLOW_ORIGIN=http://localhost:8430] node scripts/live/pegar-lista-backend-local.mjs
//
// V4-d: `POST /__cut` makes the proxy cut the browser's connection 100 ms into the NEXT import WITHOUT cancelling it, so Guest keeps saving;
// `GET /__imports` says how many are still being saved and how many arrived. IGNORE_KEY=1 drops the Idempotency-Key on the way: a backend from before 1.18.0.
//
// Prints "READY <api origin>" and writes to WORLD the host's token (signed with a key generated for this run) and one celebration per run of the
// browser script. Stops on SIGINT/SIGTERM and drops the databases it created. Never the shared server.
import { createServer, request } from "node:http";
import { generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const { BACKEND_DIR: backend, PG_ADMIN_URL: adminUrl, WORLD: worldFile } = process.env;
if (!backend || !adminUrl || !worldFile) throw new Error("Set BACKEND_DIR, PG_ADMIN_URL and WORLD");
const port = Number(process.env.PORT ?? 18300);
const allowedOrigin = process.env.ALLOW_ORIGIN ?? "http://localhost:8430";
for (const url of [allowedOrigin, adminUrl]) if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error("Only localhost is allowed");

const pg = createRequire(`${backend}/apps/guest-rsvp-service/package.json`)("pg");
const { startGuestService } = await import(`${backend}/apps/guest-rsvp-service/dist/main.js`);
const { runMigration } = await import(`${backend}/apps/guest-rsvp-service/dist/cli.js`);
const { buildRuntime, jwtAuthenticator, readSeeds } = await import(`${backend}/apps/celebration-site-service/dist/index.js`);

const admin = new pg.Pool({ connectionString: adminUrl });
const run = randomUUID().replaceAll("-", "").slice(0, 12);
const created = [];
async function database(prefix) {
  const name = `${prefix}_${run}`; const password = randomBytes(24).toString("hex");
  await admin.query(`CREATE ROLE ${name} LOGIN PASSWORD '${password}'`);
  await admin.query(`CREATE DATABASE ${name} OWNER ${name}`);
  created.push(name);
  const url = new URL(adminUrl); url.pathname = `/${name}`; url.username = name; url.password = password;
  return url.href;
}
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const keys = { keys: [{ ...publicKey.export({ format: "jwk" }), kid: run, alg: "RS256" }] };
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const unsigned = `${b64({ alg: "RS256", kid: run })}.${b64({ sub: randomUUID(), roles: ["HOST"], email_verified: true, exp: Math.floor(Date.now() / 1000) + 3 * 3600 })}`;
const token = `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), privateKey).toString("base64url")}`;
const listen = (server, at = 0) => new Promise((done, fail) => { server.once("error", fail); server.listen(at, "127.0.0.1", () => done(server.address().port)); });

const jwks = createServer((_req, res) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(keys)); });
const jwksPort = await listen(jwks);
const celebration = await buildRuntime({ databaseUrl: await database("celebration_c2a"), autoMigrate: true, inProcessBus: true, authenticator: jwtAuthenticator({ fetch: async () => keys }), seeds: await readSeeds() });
const celebrationPort = await listen(celebration.server);
const guestUrl = await database("guest_c2a");
await runMigration({ GUEST_RSVP_DATABASE_URL: guestUrl });
const guest = await startGuestService({ GUEST_RSVP_DATABASE_URL: guestUrl, GUEST_RSVP_PORT: "0", IDENTITY_JWKS_URL: `http://127.0.0.1:${jwksPort}`, CELEBRATION_API_URL: `http://127.0.0.1:${celebrationPort}` }, { write: () => undefined });
const guestPort = guest.server.address().port;

// Chromium sends a POST again BY ITSELF when a reused connection drops before any answer, and the app never knows. Closing each connection
// makes the app see the cut; REUSE_CONNECTIONS=1 leaves the browser do it.
const reuse = process.env.REUSE_CONNECTIONS === "1";
const corsFor = (req) => ({ ...(reuse ? {} : { connection: "close" }), "access-control-allow-origin": req.headers.origin === allowedOrigin ? allowedOrigin : "null", "access-control-allow-credentials": "true", "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", "access-control-expose-headers": "etag,retry-after,x-correlation-id", vary: "origin" });
let cutNext = false; let saving = 0; let arrived = 0;
const gateway = createServer((req, res) => {
  const cors = corsFor(req); const path = req.url ?? "/";
  if (req.method === "OPTIONS") { res.writeHead(204, cors); res.end(); return; }
  if (path === "/__cut") { cutNext = true; res.writeHead(204, cors); res.end(); return; }
  if (path === "/__imports") { res.writeHead(200, { ...cors, "content-type": "application/json" }); res.end(JSON.stringify({ saving, arrived })); return; }
  const importing = req.method === "POST" && path.endsWith("/guests/import");
  const cut = importing && cutNext; if (cut) cutNext = false;
  const to = path.startsWith("/guests/") ? [guestPort, path.slice("/guests".length)] : path.startsWith("/celebrations") ? [celebrationPort, path] : null;
  if (!to) { res.writeHead(503, { ...cors, "content-type": "application/problem+json" }); res.end(JSON.stringify({ type: "about:blank", title: "Not in this local stack", status: 503 })); return; }
  const headers = { ...req.headers, host: `127.0.0.1:${to[0]}` };
  if (process.env.IGNORE_KEY === "1") delete headers["idempotency-key"];
  if (importing) { saving += 1; arrived += 1; }
  const upstream = request({ hostname: "127.0.0.1", port: to[0], path: to[1], method: req.method, headers }, (answer) => {
    if (importing) answer.once("end", () => { saving -= 1; });
    if (cut) { answer.resume(); return; }
    res.writeHead(answer.statusCode ?? 502, { ...answer.headers, ...cors }); answer.pipe(res);
  });
  upstream.on("error", () => { if (importing) saving -= 1; if (cut) return; res.writeHead(502, cors); res.end(); });
  req.pipe(upstream);
  if (cut) setTimeout(() => req.socket.destroy(), 100);
});
await listen(gateway, port);
const api = `http://localhost:${port}`;
const celebrations = [];
for (let n = 0; n < 40; n += 1) {
  const made = await fetch(`${api}/celebrations`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ slug: `c2a-${run}-${n}`, eventTypeCode: "WEDDING", defaultLocale: "es-BO", timeZone: "America/La_Paz" }) });
  if (made.status !== 201) throw new Error(`celebration ${made.status}: ${await made.text()}`);
  celebrations.push((await made.json()).id);
}
writeFileSync(worldFile, JSON.stringify({ api, token, celebrations }), { mode: 0o600 });
console.log(`READY ${api}`);

let stopping = false;
const stop = async () => {
  if (stopping) return; stopping = true;
  for (const server of [gateway, jwks]) { server.closeAllConnections(); server.close(); }
  guest.server.closeAllConnections(); celebration.server.closeAllConnections?.();
  await guest.close(); await celebration.close();
  for (const name of created) { await admin.query(`DROP DATABASE ${name} WITH (FORCE)`); await admin.query(`DROP ROLE ${name}`); }
  await admin.end(); process.exit(0);
};
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => { void stop(); });
