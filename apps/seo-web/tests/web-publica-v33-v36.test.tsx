import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "@rsvp/i18n/server";
import { SiteFooter, SiteHeader } from "../components/site-chrome";
import { viewport } from "../app/layout";
import { GET } from "../app/r/[listingId]/route";

const requestHeaders = vi.hoisted(() => ({ acceptLanguage: "en-US,en;q=0.9" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "accept-language": requestHeaders.acceptLanguage }) }));
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font" });
  return { Geist: font, Geist_Mono: font, Fraunces: font };
});

const css = (file: string): string => readFileSync(join(__dirname, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
const SITE_CSS = css("../app/globals.css");
const THEME_CSS = css("../../../packages/celebration-theme/styles.css");
const t = createTranslator("es-BO");

describe("V33 · «Ingresar» también en el teléfono", () => {
  it("la cabecera marca «Proveedores» como secundario e «Ingresar» con su clase propia", () => {
    const html = renderToStaticMarkup(<SiteHeader t={t} />);
    expect(html).toMatch(/<a class="site-nav__secondary" href="\/proveedores">Proveedores<\/a>/);
    expect(html).toMatch(/<a class="site-nav__signin" href="[^"]*\/login[^"]*">Ingresar<\/a>/);
  });

  it("bajo 640 px solo se oculta «Proveedores»; ninguna regla oculta «Ingresar» ni el botón", () => {
    const phone = SITE_CSS.match(/@media \(max-width: 40rem\) \{(.*?)\} \}/)?.[1] ?? "";
    expect(phone).toContain(".site-nav a.site-nav__secondary { display: none; }");
    // The old rule hid every link except the button (V33): it must not come back.
    expect(SITE_CSS).not.toContain(".site-nav a:not(.site-nav__cta) { display: none; }");
    expect(SITE_CSS).not.toMatch(/\.site-nav__signin[^{]*\{[^}]*display: none/);
  });

  it("el pie también ofrece «Ingresar», junto a «Crear mi celebración»", () => {
    const html = renderToStaticMarkup(<SiteFooter t={t} locale="es-BO" />);
    expect(html).toMatch(/href="[^"]*\/login[^"]*">Ingresar<\/a><a href="[^"]*">Crear mi celebración<\/a>/);
  });
});

describe("V34 · zona segura del iPhone", () => {
  it("la página declara viewport-fit=cover, sin la cual iOS da 0 a todos los env(safe-area-inset-*)", () => {
    expect(viewport.viewportFit).toBe("cover");
  });

  it("con cover, la cabecera, los costados y el espacio bajo la barra fija de la invitación suman la zona segura", () => {
    expect(SITE_CSS).toMatch(/\.site-header \{[^}]*padding-top: env\(safe-area-inset-top\)/);
    expect(SITE_CSS).toMatch(/body \{[^}]*padding-inline: env\(safe-area-inset-left\) env\(safe-area-inset-right\)/);
    expect(SITE_CSS).toContain("padding: .75rem 1.5rem calc(.75rem + env(safe-area-inset-bottom))");
    expect(THEME_CSS).toContain("max(.5rem, env(safe-area-inset-bottom))");
    expect(THEME_CSS).toContain("body:has(.cdesign-dock) { padding-bottom: calc(5.5rem + env(safe-area-inset-bottom)); }");
  });
});

describe("V35 · la página de error de /r/{id} en el idioma del navegador", () => {
  const LISTING = "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11";
  const params = { params: Promise.resolve({ listingId: LISTING }) };
  afterEach(() => vi.unstubAllGlobals());
  const failure = async (query: string, acceptLanguage?: string): Promise<string> => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    const headers = acceptLanguage ? { "accept-language": acceptLanguage } : undefined;
    return (await GET(new Request(`http://site.test/r/${LISTING}${query}`, { headers }), params)).text();
  };

  it.each([
    ["en-US,en;q=0.9", "en-US", "We could not open the link"],
    ["pt-BR,pt;q=0.9,en;q=0.8", "pt-BR", "Não conseguimos abrir o link"],
    ["pt-PT", "pt-BR", "Não conseguimos abrir o link"],
    ["es-ES,es;q=0.9", "es-BO", "No pudimos abrir el enlace"]
  ])("Accept-Language %s → %s", async (acceptLanguage, lang, title) => {
    const html = await failure("", acceptLanguage);
    expect(html).toContain(`<html lang="${lang}">`);
    expect(html).toContain(`<h1>${title}</h1>`);
  });

  it("el ?locale del enlace manda sobre el navegador", async () => {
    expect(await failure("?locale=en-US", "pt-BR")).toContain('<html lang="en-US">');
  });

  it("frontera: sin Accept-Language o con un idioma que no ofrecemos, español", async () => {
    expect(await failure("")).toContain('<html lang="es-BO">');
    expect(await failure("", "fr-FR,de;q=0.8")).toContain('<html lang="es-BO">');
  });
});

describe("V36 · «Ir al inicio» es el mismo botón en los dos callejones sin salida", () => {
  it("«Celebración no disponible» usa el botón sólido de «Esta página no existe», en el idioma del navegador", async () => {
    const { default: CelebrationNotFound } = await import("../app/c/[slug]/not-found");
    const html = renderToStaticMarkup(await CelebrationNotFound());
    expect(html).toMatch(/<a class="btn btn--solid" href="\/">[^<]+<\/a>/);
    expect(html).not.toContain("textlink");
    const site404 = readFileSync(join(__dirname, "../app/not-found.tsx"), "utf8");
    expect(site404).toContain('className="btn btn--solid" href="/"');
  });

  it.each([
    ["pt-BR,pt;q=0.9", "Esta celebração não está disponível"],
    ["en-US,en;q=0.9", "This celebration is not available"],
    ["es-BO", "Esta celebración no está disponible"]
  ])("en el idioma del navegador, portugués incluido (Accept-Language %s)", async (acceptLanguage, title) => {
    requestHeaders.acceptLanguage = acceptLanguage;
    const { default: CelebrationNotFound } = await import("../app/c/[slug]/not-found");
    expect(renderToStaticMarkup(await CelebrationNotFound())).toContain(`<h1>${title}</h1>`);
  });
});
