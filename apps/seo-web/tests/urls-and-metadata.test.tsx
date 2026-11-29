// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "@rsvp/i18n/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Landing } from "../components/landing";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { appUrl, LOGIN_PATH, REGISTER_PATH } from "../lib/app-url";
import { browserApiUrl, LOCAL_API_URL, serverApiUrl } from "../lib/api-url";
import { apiBaseUrl } from "../lib/api";
import { guestApiBase } from "../lib/guest-client";
import sitemap from "../app/sitemap";
import { generateMetadata as catalogMetadata } from "../app/p/[slug]/catalogo/page";
import { generateMetadata as offerMetadata } from "../app/p/[slug]/catalogo/[sku]/page";
import { generateMetadata as guestProvidersMetadata } from "../app/c/[slug]/proveedores/page";
import { generateMetadata as rsvpEntryMetadata } from "../app/c/[slug]/rsvp/page";
import { generateMetadata as rsvpTokenMetadata } from "../app/c/[slug]/rsvp/[token]/page";
import { generateMetadata as legacyRsvpMetadata } from "../app/rsvp/[token]/page";
import { metadata as previewMetadata } from "../app/vista-previa/page";
import { metadata as mapMetadata } from "../app/mapa/incrustado/page";

const t = createTranslator("es-BO");
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json" } });
const card = (extra: Record<string, unknown> = {}) => ({ listingId: "l-1", providerSlug: "hotel-andino", name: "Salón", summary: "Salón amplio", category: "VENUE", city: "La Paz", department: "La Paz", verified: true, ...extra });
const hrefsOf = (html: string, pattern: RegExp): string[] => [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1] ?? "").filter((href) => pattern.test(href));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("«Crear mi celebración» opens sign-up, «Ingresar» opens sign-in", () => {
  it("the header: create → /registro, sign in → /login", () => {
    const html = renderToStaticMarkup(<SiteHeader t={t} />);
    expect(html).toContain(`href="${appUrl("/registro")}">${t("landing.nav.create")}`);
    expect(html).toContain(`href="${appUrl("/login")}">${t("landing.nav.signIn")}`);
  });

  it("the footer: create → /registro", () => {
    expect(renderToStaticMarkup(<SiteFooter t={t} locale="es-BO" />)).toContain(`href="${appUrl("/registro")}">${t("landing.footer.create")}`);
  });

  it("every call to action of the landing (hero, styles, roles, closing) goes to /registro and none to /login", () => {
    const html = renderToStaticMarkup(<Landing t={t} locale="es-BO" />);
    const app = hrefsOf(html, new RegExp(`^${appUrl("").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/`));
    expect(app.length).toBeGreaterThanOrEqual(4);
    expect(new Set(app)).toEqual(new Set([appUrl("/registro")]));
  });

  it("the paths are the universal app's public auth routes", () => {
    expect([REGISTER_PATH, LOGIN_PATH]).toEqual(["/registro", "/login"]);
  });
});

describe("sitemap · /proveedores/{categoria}/{ciudad}", () => {
  it("lists only the combinations with verified providers, each with hreflang alternates", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/providers") {
        const withResults = url.searchParams.get("category") === "VENUE" && url.searchParams.get("city") === "la-paz";
        const anyCity = !url.searchParams.get("city");
        return json({ items: withResults || anyCity ? [card()] : [], total: withResults || anyCity ? 1 : 0, page: 1, pageSize: 12 });
      }
      return json({}, 404);
    }));
    const entries = await sitemap();
    const paths = entries.map((entry) => new URL(entry.url).pathname);
    const cityPages = paths.filter((path) => /^\/proveedores\/[^/]+\/[^/]+$/.test(path) && !path.includes("/buscar/"));
    expect(new Set(cityPages)).toEqual(new Set(["/proveedores/salones/la-paz"]));
    const entry = entries.find((candidate) => candidate.url === "http://localhost:3000/proveedores/salones/la-paz?lang=en-US" || new URL(candidate.url).pathname === "/proveedores/salones/la-paz");
    expect(Object.keys(entry?.alternates?.languages ?? {})).toEqual(expect.arrayContaining(["es-BO", "en-US"]));
    expect(cityPages.filter((path) => path === "/proveedores/salones/la-paz")).toHaveLength(2);
  });

  it("an unreachable catalogue keeps the combinations (same rule as the page's metadata: noindex only when it answered empty)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 503)));
    const paths = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(paths).toContain("/proveedores/salones/la-paz");
  });
});

describe("metadata", () => {
  it("/p/{slug}/catalogo is canonical (absolute) with hreflang, like /p/{slug}", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ items: [card()], total: 1, page: 1, pageSize: 12 })));
    const metadata = await catalogMetadata({ params: Promise.resolve({ slug: "hotel-andino" }) });
    expect(metadata.alternates?.canonical).toBe("http://localhost:3000/p/hotel-andino/catalogo");
    expect(Object.keys(metadata.alternates?.languages ?? {})).toEqual(expect.arrayContaining(["es-BO", "en-US", "x-default"]));
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });

  it("/p/{slug}/catalogo/{sku} is canonical (absolute) with hreflang", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ items: [card()], total: 1, page: 1, pageSize: 12 })));
    const metadata = await offerMetadata({ params: Promise.resolve({ slug: "hotel-andino", sku: "l-1" }) });
    expect(metadata.alternates?.canonical).toBe("http://localhost:3000/p/hotel-andino/catalogo/l-1");
    expect(metadata.alternates?.languages).toBeDefined();
    expect(metadata.description).toBeTruthy();
  });

  it("the internal pages do not repeat the brand: «DOne», not «DOne · DOne»", () => {
    expect(previewMetadata.title).toEqual({ absolute: "DOne" });
    expect(mapMetadata.title).toEqual({ absolute: "DOne" });
  });

  it("the RSVP pages have a localized title instead of the hardcoded «RSVP»", async () => {
    const searchParams = (lang: string) => Promise.resolve({ lang });
    const params = Promise.resolve({ slug: "ana-y-luis", token: "x" });
    for (const generate of [rsvpEntryMetadata, rsvpTokenMetadata, legacyRsvpMetadata]) {
      expect((await generate({ params, searchParams: searchParams("es-BO") } as never)).title).toBe("Tu respuesta");
      expect((await generate({ params, searchParams: searchParams("en-US") } as never)).title).toBe("Your response");
    }
  });

  it("/c/{slug}/proveedores names the celebration, not the raw slug (the slug only when it cannot be read)", async () => {
    vi.stubEnv("GUEST_MARKETPLACE", "on");
    vi.stubGlobal("fetch", vi.fn(async () => json({ celebrationId: "c-1", slug: "ana-y-luis", content: { title: "Boda de Ana y Luis" } })));
    const params = Promise.resolve({ slug: "ana-y-luis" });
    expect((await guestProvidersMetadata({ params, searchParams: Promise.resolve({ lang: "es-BO" }) })).title).toBe("Proveedores para mi evento · Boda de Ana y Luis");
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 503)));
    expect((await guestProvidersMetadata({ params, searchParams: Promise.resolve({ lang: "en-US" }) })).title).toBe("Vendors for my event · ana-y-luis");
  });
});

describe("one API default", () => {
  it("every client falls back to the same local gateway, defined once", () => {
    vi.stubEnv("RSVP_API_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    delete process.env.RSVP_API_URL;
    delete process.env.NEXT_PUBLIC_API_URL;
    expect([serverApiUrl(), apiBaseUrl(), browserApiUrl(), guestApiBase()]).toEqual(Array(4).fill(LOCAL_API_URL));
  });

  it("the server prefers RSVP_API_URL; the browser only knows the public variable", () => {
    vi.stubEnv("RSVP_API_URL", "http://internal:8000");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test");
    expect(apiBaseUrl()).toBe("http://internal:8000");
    expect(browserApiUrl()).toBe("https://api.example.test");
    expect(guestApiBase()).toBe("https://api.example.test");
  });
});
