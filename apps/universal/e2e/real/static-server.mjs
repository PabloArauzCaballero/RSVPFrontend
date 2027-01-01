import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { extname, join, normalize } from "node:path";

/**
 * Same origin for the app and its API, like the web image (deploy/nginx-spa.conf + nginx-api-proxy.conf): serves an
 * `expo export --platform web` folder with the single-page fallback and forwards `/api/*` to the gateway with the prefix stripped,
 * rewriting the cookie path the way `proxy_cookie_path /identity/auth /api/identity/auth` does. Real-backend e2e only.
 * Usage: node static-server.mjs <dir> <port> [gateway-port]
 */
const [root = ".", port = "8081", gateway = "8000"] = process.argv.slice(2);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".ttf": "font/ttf", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg" };
createServer((req, res) => {
  if ((req.url ?? "").startsWith("/api/")) {
    const upstream = httpRequest({ host: "localhost", port: Number(gateway), path: (req.url ?? "").slice("/api".length), method: req.method, headers: { ...req.headers, host: `localhost:${gateway}` } }, (answer) => {
      const headers = { ...answer.headers };
      if (headers["set-cookie"]) headers["set-cookie"] = headers["set-cookie"].map((cookie) => cookie.replace("Path=/identity/auth", "Path=/api/identity/auth"));
      res.writeHead(answer.statusCode ?? 502, headers);
      answer.pipe(res);
    });
    upstream.on("error", () => { res.writeHead(502).end(); });
    req.pipe(upstream);
    return;
  }
  const path = normalize(decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/")).replace(/^(\.\.[/\\])+/, "");
  let file = join(root, path);
  if (!existsSync(file) || statSync(file).isDirectory()) file = existsSync(join(file, "index.html")) ? join(file, "index.html") : existsSync(`${file}.html`) ? `${file}.html` : join(root, "index.html");
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
}).listen(Number(port), () => console.warn(`static ${root} on ${port}`));
