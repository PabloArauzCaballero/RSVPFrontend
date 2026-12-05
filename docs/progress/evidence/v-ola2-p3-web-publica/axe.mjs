import { createRequire } from "node:module"; const req = createRequire(new URL("../../../../package.json", import.meta.url));
const { chromium } = createRequire(import.meta.url)("playwright"); const { AxeBuilder } = req("@axe-core/playwright");
const b = await chromium.launch(); let bad = 0;
for (const path of ["/", "/proveedores", "/c/no-existe-zz", "/esto-no-existe", "/r/no-es-uuid", "/c/fixture-ana-y-luis"]) for (const scheme of ["light", "dark"]) for (const width of [390, 768, 1280]) {
  const ctx = await b.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, locale: "es-BO" }); const p = await ctx.newPage();
  await p.goto("http://localhost:3202" + path, { waitUntil: "networkidle" });
  const r = await new AxeBuilder({ page: p }).analyze(); const v = r.violations.filter((x) => ["critical", "serious"].includes(x.impact));
  bad += v.length; console.log(path, scheme, width, v.length ? v.map((x) => `${x.id}(${x.nodes.length})`).join(",") : "0 críticas/serias"); await ctx.close();
}
await b.close(); process.exit(bad ? 1 : 0);
