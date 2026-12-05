// P4 · segunda ola del plan visual 04-12 (anfitrión, V45–V62): capturas «antes» y «después» a 390×844 (claro; oscuro y letra grande donde el
// hallazgo lo pide), contra el simulador de contratos de la puerta visual (scripts/visual-mock.ts) y Expo web con sesión. No usa el backend real.
//   node apps/universal/scripts/evidence/v-ola2-p4-capturas.mjs http://localhost:8310 <carpeta> <antes|despues>
// Los estados que el simulador no da por sí solo (colaboradores, lista vacía, datos atrasados, regalo que ya no está, miembro sin correo, envío
// push con error) se fijan interceptando la respuesta del simulador en el navegador: la forma sigue siendo la del contrato y solo cambia el dato.
// Espera lo mismo que la puerta visual (e2e/screen-ready.mjs, V96): pantalla dibujada, pedidos respondidos y nada cargando. Nunca un tiempo fijo.
// La letra grande se simula como en el barrido del 04-12 (`zoom: 1.3`): se parece a Dynamic Type grande pero no es igual.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { openScreen, waitForScreenReady } = await import(new URL("../../e2e/screen-ready.mjs", import.meta.url).href);
const API = process.env["VISUAL_API"] ?? "http://localhost:28300";

const [base, outDir, label] = process.argv.slice(2);
if (!base || !outDir || !label) throw new Error("uso: v-ola2-p4-capturas.mjs <url-base> <carpeta> <antes|despues>");
const CID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
const C = `?c=${CID}`;
const GUEST = "00000000-0000-4000-8000-000000000012";
const VARIANTS = {
  "390-claro": { w: 390, h: 844, dark: false, zoom: 1 },
  "390-oscuro": { w: 390, h: 844, dark: true, zoom: 1 },
  "390-letra-grande": { w: 390, h: 844, dark: false, zoom: 1.3 }
};

/** Rewrites the JSON the mock answers for the API paths that match `pattern` (only the data changes; the shape stays the contract's). */
const patch = (pattern, change) => ({ pattern, change });
const withCollaborators = patch(new RegExp(`/celebrations/${CID}$`), (body) => ({ ...body, collaborators: [{ userId: "9b2f6c1e-3a4d-4e5f-8a7b-1c2d3e4f5a6b", role: "CO_HOST" }] }));
const emptyGuests = [
  patch(/\/guest-list(\?|$)/, (body) => ({ ...body, items: [], total: 0 })),
  patch(/\/guest-summary$/, (body) => ({ ...body, total: 0, confirmed: 0, declined: 0, pending: 0, companions: 0 }))
];
const staleFreshness = patch(/\/guest-list|\/guest-summary|\/rsvps/, (body) => (body && typeof body === "object" && body.freshness ? { ...body, freshness: { ...body.freshness, stale: true, pendingEvents: 3, oldestPendingAt: new Date(Date.parse("2026-11-04T15:00:00.000Z") - 42_000).toISOString() } } : body));
const giftGone = patch(/\/gifts\/celebrations\/[^/]+\/items/, (body) => ({ ...body, items: (body.items ?? []).filter((item) => item.id !== "g-3") }));
// The mock has no «my organizations»: one organization of the signed-in host, with a member whose address the contract leaves out.
const ORG = "77777777-7777-4777-8777-777777777771";
const organization = { id: ORG, name: "Bodas La Paz", ownerUserId: "u-host", members: [{ userId: "u-host", email: "anfitrion@example.com", role: "PLANNER" }, { userId: "4c3b2a19-8d7e-4f6a-9b5c-2d1e0f9a8b7c", role: "HOST" }] };
const organizations = [
  patch(/^\/identity\/organizations$/, () => ({ items: [{ id: ORG, name: organization.name, ownerUserId: "u-host" }] })),
  patch(/^\/identity\/organizations\/[^/]+$/, () => organization),
  patch(/^\/identity\/organizations\/[^/]+\/invitations/, () => ({ items: [] }))
];
const deliveryWithError = patch(/\/push-deliveries/, () => ({ items: [{ id: "d-1", notificationId: "n-1", deviceId: "dev-1", deviceVersion: 1, status: "FAILED", attempts: 3, receiptChecks: 1, availableAt: "2026-11-04T14:00:00.000Z", lastError: "DeviceNotRegistered: \"ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]\" is not a registered push notification recipient" }] }));

// The native editor drawn by react-native-web (`/editor-nativo`, development builds only), with the design of the editor gate
// (e2e/fixtures/design-document.json). «Sin textos» is the same design without blocks: the text tool has nothing to edit (V54).
const DOCUMENT = JSON.parse(readFileSync(new URL("../../e2e/fixtures/design-document.json", import.meta.url), "utf8"));
const record = (document) => ({ id: "d-1", kind: "CELEBRATION", celebrationId: CID, name: "Mi invitación", draftVersion: 1, publishedVersion: null, hasUnpublishedChanges: false, document, createdAt: "2026-11-29T00:00:00Z", updatedAt: "2026-11-29T00:00:00Z" });
const nativeEditor = (document) => [
  patch(/^\/media\/designs\/[^/]+\/versions/, () => ({ items: [], nextBefore: null })),
  patch(/^\/media\/celebrations\/[^/]+\/assets/, () => ({ items: [] })),
  patch(/^\/media\/celebrations\/[^/]+\/design$/, () => record(document))
];

// V49 · a celebration with one recommendation, in a city with 15 DOne providers: the first page (12) and «Cargar más» for the rest.
const PROVIDERS = Array.from({ length: 15 }, (_, index) => {
  const n = String(index + 1).padStart(2, "0");
  return { listingId: `7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b${n}`, providerId: `p-${n}`, providerSlug: `proveedor-${n}`, providerName: `Hospedaje ${n}`, name: `Habitación ${n}`, category: "LODGING", city: "La Paz", department: "La Paz", verified: true, sponsored: false, summary: null, priceFrom: null, imageUrl: null };
});
const manyProviders = [
  patch(new RegExp(`/celebrations/${CID}$`), (body) => ({ ...body, content: { ...(body.content ?? {}), recommendations: [{ id: "r-1", kind: "lodging", name: "Dónde dormir" }] } })),
  patch(/^\/providers\?/, (_body) => ({ items: PROVIDERS.slice(0, 12), total: PROVIDERS.length, page: 1, pageSize: 12 }))
];

/** Screen, path, variants, the state it needs, the taps that open the part to look at, and the testID brought into view before the picture. */
const SHOTS = [
  { name: "configuracion-plazo", path: `/configuracion${C}`, variants: ["390-claro"], scrollTo: "deadline-time", ids: "V50" },
  { name: "configuracion-formato", path: `/configuracion${C}`, variants: ["390-claro"], taps: ["more-settings"], scrollTo: "settings-time-zone", ids: "V50" },
  { name: "configuracion-equipo", path: `/configuracion${C}`, variants: ["390-claro"], patches: [withCollaborators], taps: ["more-settings"], scrollTo: "add-member", ids: "V45" },
  { name: "invitados-importar", path: `/invitados/importar${C}`, variants: ["390-claro", "390-letra-grande"], ids: "V46" },
  { name: "invitados-vacio", path: `/invitados${C}`, variants: ["390-claro"], patches: emptyGuests, ids: "V46" },
  { name: "invitados-atrasado", path: `/invitados${C}`, variants: ["390-claro"], patches: [staleFreshness], scrollTo: /^Actualizado /, ids: "V58" },
  { name: "respuestas-atrasado", path: `/rsvp/reporte${C}`, variants: ["390-claro"], patches: [staleFreshness], scrollTo: /^Actualizado /, ids: "V58" },
  { name: "regalos-bandeja-sin-regalo", path: `/bandeja/regalos${C}`, variants: ["390-claro"], patches: [giftGone], ids: "V48" },
  { name: "editor-general", path: `/editor/general${C}`, variants: ["390-claro"], scrollTo: "field-event-time", ids: "V50" },
  { name: "invitado-ficha", path: `/invitados/${GUEST}${C}`, variants: ["390-claro"], ids: "V51" },
  { name: "preferencias-silencio", path: `/preferencias${C}`, variants: ["390-claro"], taps: ["prefs-more"], scrollTo: "quiet-default", ids: "V55" },
  { name: "proveedores", path: `/evento/proveedores${C}`, variants: ["390-claro", "390-letra-grande"], ids: "V62" },
  { name: "vista-previa", path: `/preview${C}`, variants: ["390-claro", "390-oscuro"], ids: "V57" },
  { name: "onboarding-paso2", path: "/onboarding/1", variants: ["390-claro"], taps: ["@first-choice", "onboarding-next"], ids: "V59" },
  { name: "organizaciones", path: "/organizaciones", variants: ["390-claro"], patches: organizations, taps: [`org-${ORG}`], scrollTo: "org-member-email", ids: "V60" },
  { name: "editor-nativo-colores", path: `/editor-nativo${C}`, variants: ["390-claro"], patches: nativeEditor(DOCUMENT), taps: ["tool-style"], scrollTo: /^Acento$/, ids: "V52" },
  { name: "editor-nativo-sin-textos", path: `/editor-nativo${C}`, variants: ["390-oscuro"], patches: nativeEditor({ ...DOCUMENT, blocks: [] }), taps: ["tool-texts"], ids: "V54" },
  { name: "editor-secciones-proveedor", path: `/editor/secciones${C}`, variants: ["390-claro"], patches: manyProviders, scrollTo: "recommendation-listing-more", ids: "V49" },
  { name: "permisos-push-envios", path: `/permisos-push${C}`, variants: ["390-claro"], patches: [deliveryWithError], taps: ["push-more"], scrollTo: "refresh-deliveries", ids: "V61" }
];
const only = process.env["SOLO"]?.split(",").filter(Boolean) ?? [];

/** A tap: a testID, or the first event type of the onboarding, which has no stable testID. */
async function tap(page, target) {
  if (target === "@first-choice") return page.locator("[role=radio], [aria-checked]").first().click();
  return page.getByTestId(target).click();
}

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch(process.env["CHROMIUM_PATH"] ? { executablePath: process.env["CHROMIUM_PATH"] } : {});
const report = [];
for (const shot of SHOTS.filter((candidate) => only.length === 0 || only.includes(candidate.name))) {
  for (const variant of shot.variants) {
    const cfg = VARIANTS[variant];
    const context = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, deviceScaleFactor: 2, colorScheme: cfg.dark ? "dark" : "light", reducedMotion: "reduce", locale: "es-BO", timezoneId: "America/La_Paz", hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-11-04T15:00:00.000Z"));
    for (const { pattern, change } of shot.patches ?? []) {
      await page.route((url) => url.href.startsWith(API) && pattern.test(url.pathname + url.search), async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        // The mock may not know the path (404): the state then comes whole from `change`, with the contract's 200.
        const response = await route.fetch();
        let body = null;
        try { body = JSON.parse(await response.text()); } catch { body = null; }
        return route.fulfill({ status: 200, headers: { ...response.headers(), "content-type": "application/json" }, json: change(body ?? {}) });
      });
    }
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 200)));
    try {
      const api = await openScreen(page, base + shot.path, API);
      for (const target of shot.taps ?? []) {
        await tap(page, target);
        await waitForScreenReady(page, api);
      }
      if (cfg.zoom !== 1) {
        await page.addStyleTag({ content: `html{zoom:${cfg.zoom}}` });
        await waitForScreenReady(page, api);
      }
      if (shot.scrollTo) {
        // Centred, so what is around the part (the help under a field, the notice above a button) is in the picture too.
        const target = shot.scrollTo instanceof RegExp ? page.getByText(shot.scrollTo).first() : page.getByTestId(shot.scrollTo).first();
        await target.evaluate((element) => element.scrollIntoView({ block: "center" }));
        await waitForScreenReady(page, api);
      }
      const body = await page.evaluate(() => document.body.innerText);
      // V59: the height of the «Vista previa · Mostrar/Ocultar» control, the box a finger has to hit.
      const previewToggle = await page.getByText(/^Así va quedando ·/).first().evaluate((node) => Math.round(node.closest("[role=button]")?.getBoundingClientRect().height ?? 0)).catch(() => null);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const blocking = axe.violations.filter((violation) => violation.impact === "critical" || violation.impact === "serious").map((violation) => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.html.slice(0, 160)}`);
      const file = `${shot.name}--${variant}--${label}.png`;
      await page.screenshot({ path: `${outDir}/${file}` });
      const uuids = [...new Set(body.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? [])];
      const rawKeys = [...new Set(body.match(/\b[a-z]+(?:\.[a-zA-Z]+){2,}\b/g) ?? [])];
      report.push({ shot: shot.name, ids: shot.ids, variant, file, errors, uuids, rawKeys, axeBlocking: blocking, ...(previewToggle === null ? {} : { previewToggleHeight: previewToggle }) });
      console.log(variant, shot.name, previewToggle === null ? "" : `toggle=${previewToggle}px`, uuids.length ? `UUID=${uuids.length}` : "", rawKeys.length ? `KEYS=${rawKeys.join(",")}` : "", blocking.length ? `AXE=${blocking.join(" | ")}` : "", errors.length ? `PAGEERROR=${errors[0]}` : "");
    } catch (error) {
      report.push({ shot: shot.name, ids: shot.ids, variant, fail: String(error).slice(0, 300), errors });
      console.log(variant, shot.name, "FAIL", String(error).slice(0, 200));
    }
    await context.close();
  }
}
await browser.close();
const file = `${outDir}/medidas-${label}${only.length ? `-${only.join("-")}` : ""}.json`;
writeFileSync(file, `${JSON.stringify(report, null, 1)}\n`);
