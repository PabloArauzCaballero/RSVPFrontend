// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as CelebrationModule from "../lib/celebration";
import { TEMPLATES, VIEW } from "./celebration-fixtures";

/**
 * P3 · «Fuera de la invitación». Owner's decision (2026-12-01): providers are for the host; guests do not see a marketplace in the invitation
 * (they still see providers' products inside the gift list, untouched here). Every test turns the OLD switch on (GUEST_MARKETPLACE=on) and gives
 * the catalogue providers: the exact conditions under which the tab and the RSVP entry used to appear. They must not come back.
 */
const PAGE = { view: VIEW, template: TEMPLATES[0]!, gallery: [] };
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "accept-language": "es-BO" }) }));
vi.mock("../lib/celebration", async (original) => ({ ...(await original<typeof CelebrationModule>()), loadPublicPage: vi.fn(async () => PAGE) }));

const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
  const path = new URL(String(input)).pathname;
  if (path === "/providers/categories") return json({ items: [{ code: "VENUE", slug: "salones", name: "Salones", order: 1, count: 3 }] });
  return json({});
});
beforeEach(() => { vi.stubEnv("GUEST_MARKETPLACE", "on"); vi.stubGlobal("fetch", fetchSpy); fetchSpy.mockClear(); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const dom = (markup: string): Document => new DOMParser().parseFromString(markup, "text/html");
const providerLinks = (doc: Document) => [...doc.querySelectorAll("a")].map((link) => link.getAttribute("href") ?? "").filter((href) => /\/c\/[^/]+\/proveedores/.test(href));
const catalogueCalls = () => fetchSpy.mock.calls.map(([input]) => new URL(String(input)).pathname).filter((path) => path.startsWith("/providers"));
/** The first element the page returns, and the props it hands its child (RsvpExperience inside <main>). */
const childProps = (element: unknown): Record<string, unknown> => {
  const root = element as ReactElement<{ children?: unknown }>;
  const child = isValidElement(root.props.children) ? (root.props.children as ReactElement<Record<string, unknown>>) : root;
  return child.props as Record<string, unknown>;
};

describe("la invitación pública no tiene pestaña de proveedores", () => {
  it("portada (/c/{slug}): la página no pide al catálogo, no le pasa nada de proveedores a la vista y la barra no enlaza /proveedores", async () => {
    const { default: CelebrationPage } = await import("../app/c/[slug]/page");
    const element = (await CelebrationPage({ params: Promise.resolve({ slug: "ana-y-luis" }), searchParams: Promise.resolve({ lang: "es-BO" }) })) as ReactElement<Record<string, unknown>>;
    expect(Object.keys(element.props).sort()).toEqual(["page"]);
    expect(catalogueCalls()).toEqual([]);
    const doc = dom(renderToStaticMarkup(element));
    expect(doc.querySelector("nav.celebration-nav")).not.toBeNull();
    expect(doc.querySelector('[data-testid="nav-providers"]')).toBeNull();
    expect(providerLinks(doc)).toEqual([]);
    expect(doc.body.textContent).not.toContain("Proveedores para mi evento");
  });

  it("página de sección (/c/{slug}/historia): igual, la sección sigue siendo la página actual", async () => {
    const { default: SectionPage } = await import("../app/c/[slug]/[section]/page");
    const element = (await SectionPage({ params: Promise.resolve({ slug: "ana-y-luis", section: "historia" }), searchParams: Promise.resolve({ lang: "es-BO" }) })) as ReactElement<Record<string, unknown>>;
    expect(Object.keys(element.props).sort()).toEqual(["only", "page"]);
    expect(catalogueCalls()).toEqual([]);
    const doc = dom(renderToStaticMarkup(element));
    expect(providerLinks(doc)).toEqual([]);
    expect(doc.querySelector('nav.celebration-nav a[aria-current="page"]')?.getAttribute("href")).toBe("/c/ana-y-luis/historia");
  });

  it("en inglés tampoco: ni «Vendors for my event» ni enlace", async () => {
    const { PublicCelebration } = await import("../components/public-celebration");
    const doc = dom(renderToStaticMarkup(<PublicCelebration page={{ ...PAGE, view: { ...VIEW, locale: "en-US" } }} />));
    expect(providerLinks(doc)).toEqual([]);
    expect(doc.body.textContent).not.toContain("Vendors for my event");
  });
});

describe("la página de respuesta (RSVP) no ofrece proveedores", () => {
  it("con y sin enlace personal: la página no pregunta al catálogo y no entrega dirección de proveedores", async () => {
    const { default: RsvpEntryPage } = await import("../app/c/[slug]/rsvp/page");
    const { default: RsvpTokenPage } = await import("../app/c/[slug]/rsvp/[token]/page");
    const entry = await RsvpEntryPage({ params: Promise.resolve({ slug: "ana-y-luis" }), searchParams: Promise.resolve({ lang: "es-BO" }) });
    const personal = await RsvpTokenPage({ params: Promise.resolve({ slug: "ana-y-luis" }), searchParams: Promise.resolve({ lang: "es-BO" }) });
    for (const element of [entry, personal]) {
      expect(childProps(element)).not.toHaveProperty("providersHref");
      expect(Object.keys(childProps(element)).sort()).toEqual(["locale", "siteOrigin", "slug"]);
    }
    expect(catalogueCalls()).toEqual([]);
  });
});

describe("la dirección vieja /c/{slug}/proveedores redirige a la invitación", () => {
  const GET = async (path: string, slug = "ana-y-luis") => (await import("../app/c/[slug]/proveedores/route")).GET(new Request(`https://invita.test${path}`), { params: Promise.resolve({ slug }) });

  it("308 a /c/{slug}, conserva el idioma del invitado y no se guarda en caché", async () => {
    const response = await GET("/c/ana-y-luis/proveedores?lang=en-US");
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("/c/ana-y-luis?lang=en-US");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe("");
    expect(catalogueCalls()).toEqual([]);
  });

  it("descarta los filtros viejos (categoría, ciudad, página) y un idioma que no existe", async () => {
    expect((await GET("/c/ana-y-luis/proveedores?categoria=catering&ciudad=la-paz&pagina=2&lang=es-BO")).headers.get("location")).toBe("/c/ana-y-luis?lang=es-BO");
    expect((await GET("/c/ana-y-luis/proveedores?lang=xx-YY")).headers.get("location")).toBe("/c/ana-y-luis");
    expect((await GET("/c/ana-y-luis/proveedores")).headers.get("location")).toBe("/c/ana-y-luis");
  });

  it("negativo: un slug raro no rompe la cabecera ni sale del sitio (siempre una ruta relativa bajo /c/)", async () => {
    for (const slug of ["boda de ñandú", "//evil.example", "a/../../admin", "https://evil.example"]) {
      const location = (await GET("/x", slug)).headers.get("location") ?? "";
      expect(location.startsWith("/c/")).toBe(true);
      expect(location.slice(3)).not.toContain("/");
      expect(new URL(location, "https://invita.test").origin).toBe("https://invita.test");
    }
  });

  it("ya no existe una página de marketplace del invitado en el sitio", () => {
    const dir = join(process.cwd(), "app/c/[slug]/proveedores");
    expect(readdirSync(dir)).toEqual(["route.ts"]);
    expect(existsSync(join(process.cwd(), "components/marketplace/guest-marketplace.tsx"))).toBe(false);
    expect(existsSync(join(process.cwd(), "lib/marketplace.ts"))).toBe(false);
  });

  it("la redirección conserva las cabeceras privadas (no-store, no-referrer, noindex) y robots la sigue excluyendo", async () => {
    const config = (await import("../next.config.js")) as unknown as { default?: { headers: () => Promise<readonly { source: string; headers: readonly { key: string; value: string }[] }[]> }; headers?: () => Promise<readonly { source: string; headers: readonly { key: string; value: string }[] }[]> };
    const headers = await (config.default ?? config).headers!();
    const rule = headers.find((entry) => entry.source === "/c/:slug/proveedores");
    expect(Object.fromEntries((rule?.headers ?? []).map((header) => [header.key, header.value]))).toMatchObject({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" });
    expect(readFileSync(join(process.cwd(), "app/robots.ts"), "utf8")).toContain('"/c/*/proveedores"');
  });
});

describe("despliegue: el sitio ya no lee GUEST_MARKETPLACE", () => {
  const read = (path: string): string => readFileSync(join(process.cwd(), "../..", path), "utf8");
  it("ni la imagen de seo-web ni su servicio en el compose de Coolify la declaran (la de la app sigue hasta P2)", () => {
    expect(read("deploy/Dockerfile.seo-web")).not.toContain("GUEST_MARKETPLACE");
    const compose = read("docker-compose.coolify.yml");
    const seoWeb = compose.slice(compose.indexOf("\n  seo-web:"));
    expect(seoWeb).not.toContain("GUEST_MARKETPLACE");
    expect(compose.slice(0, compose.indexOf("\n  seo-web:"))).toMatch(/EXPO_PUBLIC_GUEST_MARKETPLACE: \$\{GUEST_MARKETPLACE:-off\}/);
  });
  it("ningún archivo del sitio (app, components, lib) consulta la variable", () => {
    const walk = (dir: string): string[] => readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(`${dir}/${entry.name}`) : /\.(ts|tsx)$/.test(entry.name) ? [`${dir}/${entry.name}`] : []);
    const readers = ["app", "components", "lib"].flatMap(walk).filter((file) => readFileSync(join(process.cwd(), file), "utf8").includes("GUEST_MARKETPLACE"));
    expect(readers).toEqual([]);
  });
});
