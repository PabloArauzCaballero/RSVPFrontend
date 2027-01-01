// W5 · visual evidence only: a thin layer in front of `scripts/fixture-api.mjs` that answers what provider-catalog 3.19.0 adds for flow (a),
// `GET /providers/{slug}/contact-templates` (public, unresolved texts, nobody's data), and forwards everything else to the fixture.
//   node tests/w5-visual/fixture.mjs   (PORT=28120, UPSTREAM=http://localhost:28121)
// It is NOT the backend: what is captured against it proves rendering only (labelled «fixture» in the evidence).
import { createServer, request } from "node:http";

const PORT = Number(process.env.PORT ?? 28120);
const UPSTREAM = new URL(process.env.UPSTREAM ?? "http://localhost:28121");
const TEXTS = {
  "es-BO": { def: "Hola {proveedor}, vengo de DOne. Quisiera saber qué ofrecen y sus precios.", own: ["¿Tienen fecha?", "Hola {proveedor}, ¿tienen fecha libre en diciembre? Somos unas 120 personas."], done: ["Consulta", "Hola {proveedor}, vengo de DOne. ¿Me cuentan qué ofrecen en {ciudad}?"], product: ["Consulta del servicio", "Hola {proveedor}, me interesa {servicio} (desde {precio}). ¿Tienen disponibilidad?"] },
  "en-US": { def: "Hi {proveedor}, I found you on DOne. I'd like to know what you offer and your prices.", own: ["Are you free?", "Hi {proveedor}, are you free in December? We are about 120 people."], done: ["Ask what they offer", "Hi {proveedor}, I found you on DOne. What do you offer in {ciudad}?"], product: ["Ask about the service", "Hi {proveedor}, I'm interested in {servicio} (from {precio}). Are you available?"] }
};
const body = (url) => {
  const locale = url.searchParams.get("locale") === "en-US" ? "en-US" : "es-BO";
  const texts = TEXTS[locale];
  const listing = url.searchParams.get("listingId");
  const messageCase = listing ? "PROVIDER_INBOUND_SERVICE" : "PROVIDER_INBOUND_GENERAL";
  return {
    messageCase, locale,
    default: { templateRef: null, text: texts.def },
    items: [
      { templateRef: "own:0c000000-0000-4000-8000-000000000001", source: "own", name: (listing ? texts.product : texts.own)[0], text: (listing ? texts.product : texts.own)[1] },
      { templateRef: "done:done.provider.inbound.general.consulta", source: "done", name: texts.done[0], text: texts.done[1] }
    ]
  };
};

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const origin = req.headers.origin;
  if (origin && /^http:\/\/localhost:\d+$/.test(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("access-control-allow-headers", "authorization,content-type,accept-language,x-correlation-id");
    res.setHeader("vary", "origin");
  }
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const match = /^\/providers\/([a-z0-9-]+)\/contact-templates$/.exec(url.pathname);
  if (match) {
    // salon-del-sol: the catalogue cannot answer (error state); luz-estudio: it is slow (loading state).
    if (match[1] === "salon-del-sol") { res.writeHead(503, { "content-type": "application/json" }); return res.end(JSON.stringify({ title: "Unavailable", status: 503 })); }
    const answer = () => { res.writeHead(200, { "content-type": "application/json", "cache-control": "public, max-age=60" }); res.end(JSON.stringify(body(url))); };
    return match[1] === "luz-estudio" ? setTimeout(answer, 60_000) : answer();
  }
  const forward = request({ hostname: UPSTREAM.hostname, port: UPSTREAM.port, path: req.url, method: req.method, headers: { ...req.headers, host: UPSTREAM.host } }, (upstream) => {
    res.writeHead(upstream.statusCode ?? 502, upstream.headers);
    upstream.pipe(res);
  });
  forward.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(forward);
}).listen(PORT, () => process.stdout.write(`[w5 fixture] :${PORT} → ${UPSTREAM.href}\n`));
