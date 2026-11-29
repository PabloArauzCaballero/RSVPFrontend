import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/site-locale", () => ({ siteI18n: async () => ({ t: (key: string) => key, locale: "es-BO" }) }));

describe("directorio /proveedores en teléfono", () => {
  it("marca el cuerpo de la portada para ordenar categorías antes que los filtros", async () => {
    const { default: DirectoryHome } = await import("../app/proveedores/page");
    const html = JSON.stringify(await DirectoryHome());
    expect(html).toContain("dir-body dir-body--home");
  });

  it("el CSS lleva el formulario después de las listas en ≤767 px y estira «Buscar»", () => {
    const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
    expect(css).toMatch(/@media \(max-width: 767px\)\s*{[^}]*\.dir-body--home \.directory-search \{ order: 2; \}/s);
    expect(css).toContain(".dir-body--home .directory-search .rsvp-button { justify-self: stretch; width: 100%;");
  });
});

describe("filtros secundarios plegados (ronda 2)", () => {
  it("plega precio, fecha, verificados y radio salvo que alguno esté en uso", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { SearchForm } = await import("../components/provider-directory");
    const t = (key: string) => key;
    const folded = renderToStaticMarkup(SearchForm({ t, values: {} }));
    expect(folded).toContain('class="directory-more"');
    expect(folded).not.toMatch(/<details[^>]* open/);
    expect(folded).toMatch(/<details[^>]*>\s*<summary>directory\.filters\.more<\/summary>.*name="precioMax".*name="fecha".*name="radio"/s);
    expect(folded.indexOf("name=\"categoria\"")).toBeLessThan(folded.indexOf("<details"));
    const open = renderToStaticMarkup(SearchForm({ t, values: { precioMax: "500" } }));
    expect(open).toMatch(/<details[^>]* open/);
  });
});

describe("filtros secundarios en escritorio (ronda 2)", () => {
  it("el CSS los mantiene visibles en ≥768 px y da foco y flecha al resumen", () => {
    const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
    expect(css).toContain("@supports selector(::details-content)");
    expect(css).toContain(".directory-more::details-content { content-visibility: visible;");
    expect(css).toContain(".directory-more > summary:focus-visible");
  });
});
