// Stand-in for Celebration 1.15.0 (BE #207) in front of the repo's contract mock, for screenshots only: the public read honours
// ?lang= among es-BO/en-US/pt-BR, returns the texts "the engine" translated and translationStatus. Everything else is forwarded.
import { createServer, request } from "node:http";
const [port = "28301", upstream = "28300", status = "READY"] = process.argv.slice(2);
const TEXT = {
  "en-US": { title: "Ana and Luis", story: "We met in La Paz. Five years later, we say yes." },
  "pt-BR": { title: "Ana e Luis", story: "Nos conhecemos em La Paz. Cinco anos depois, dizemos sim." }
};
createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const forward = (rewrite) => {
    const up = request({ host: "localhost", port: Number(upstream), path: url.pathname + url.search, method: req.method, headers: { ...req.headers, host: `localhost:${upstream}` } }, (answer) => {
      if (!rewrite || answer.statusCode !== 200) { res.writeHead(answer.statusCode ?? 502, answer.headers); answer.pipe(res); return; }
      let body = ""; answer.on("data", (c) => { body += c; }); answer.on("end", () => { const out = JSON.stringify(rewrite(JSON.parse(body))); res.writeHead(200, { "content-type": "application/json" }); res.end(out); });
    });
    req.pipe(up);
  };
  if (req.method === "GET" && /^\/celebrations\/public\/[^/]+$/.test(url.pathname)) {
    const lang = url.searchParams.get("lang");
    return forward((view) => {
      const locale = ["es-BO", "en-US", "pt-BR"].includes(lang ?? "") ? lang : "es-BO";
      const content = { ...view.content, story: "Nos conocimos en La Paz. Cinco años después, decimos que sí.", ...(TEXT[locale] ?? {}) };
      return { ...view, locale, availableLocales: ["es-BO", "en-US", "pt-BR"], content, translationStatus: locale === "es-BO" ? "ORIGINAL" : status };
    });
  }
  forward(null);
}).listen(Number(port), () => console.warn(`l3 proxy ${port} -> ${upstream} (${status})`));
