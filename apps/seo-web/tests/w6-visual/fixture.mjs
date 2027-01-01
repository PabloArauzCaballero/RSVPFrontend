// W6-5 · visual evidence only: a thin layer in front of `scripts/fixture-api.mjs` that publishes a host phone (with consent) on the
// restricted-RSVP celebration `fixture-contacto-rsvp`, so the page shows «Escribir por WhatsApp» next to the `tel:` line. Everything else
// is forwarded to the fixture.
//   node tests/w6-visual/fixture.mjs   (PORT=28130, UPSTREAM=http://localhost:28131)
// It is NOT the backend: what is captured against it proves rendering only (labelled «fixture» in the evidence). Sample data only.
import { createServer, request } from "node:http";

const PORT = Number(process.env.PORT ?? 28130);
const UPSTREAM = new URL(process.env.UPSTREAM ?? "http://localhost:28131");
const CONTACT = "/celebrations/public/fixture-contacto-rsvp";
const PHONE = "+59171234567";

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const forward = request({ hostname: UPSTREAM.hostname, port: UPSTREAM.port, path: req.url, method: req.method, headers: { ...req.headers, host: UPSTREAM.host } }, (upstream) => {
    if (url.pathname !== CONTACT || upstream.statusCode !== 200) {
      res.writeHead(upstream.statusCode ?? 502, upstream.headers);
      upstream.pipe(res);
      return;
    }
    const chunks = [];
    upstream.on("data", (chunk) => chunks.push(chunk));
    upstream.on("end", () => {
      const view = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      view.content.hostContact = { email: "anayluis@example.test", phone: PHONE, consentPublic: true };
      const body = JSON.stringify(view);
      const headers = { ...upstream.headers, "content-length": String(Buffer.byteLength(body)) };
      delete headers["transfer-encoding"];
      res.writeHead(200, headers);
      res.end(body);
    });
  });
  forward.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(forward);
}).listen(PORT, () => process.stdout.write(`[w6-visual] fixture on :${PORT} → ${UPSTREAM.href}\n`));
