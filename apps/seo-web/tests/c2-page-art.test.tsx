// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { createTranslator } from "@rsvp/i18n/server";
import { LegalDocumentPage } from "../components/legal-document";
import { PageTop, ProviderResults, resultsHaveProviders } from "../components/provider-directory";
import type { ProviderPage } from "../lib/providers";

afterEach(cleanup);

/**
 * C2 · the public pages that are not the invitation carry one small drawing beside their title: inline SVG (no image request,
 * so the LCP and the crawlable text are untouched), decorative (`aria-hidden`) and absent when the page already shows the
 * drawing of an empty or error state.
 */
const t = createTranslator("es-BO");
const empty: ProviderPage = { items: [], total: 0, page: 1, pageSize: 20, available: true };
const down: ProviderPage = { ...empty, available: false };
const art = (root: ParentNode): string[] => [...root.querySelectorAll("svg[data-art]")].map((svg) => svg.getAttribute("data-art") ?? "");

describe("C2 · drawings at the top of the public pages", () => {
  it("directory: the market drawing sits beside the h1, decorative, with the title still the page's only h1", () => {
    const { container } = render(<PageTop t={t} items={[]} title={t("directory.title")} lead={t("directory.lead")} art />);
    expect(art(container)).toEqual(["vendorMarket"]);
    const svg = container.querySelector("svg[data-art]") as SVGElement;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector(".top__head h1")?.textContent).toBe(t("directory.title"));
    expect(container.querySelector("img")).toBeNull();
  });

  it("negative: no results or a catalogue that did not answer keeps only the state's own drawing", () => {
    expect(resultsHaveProviders(empty)).toBe(false);
    expect(resultsHaveProviders(down)).toBe(false);
    for (const page of [empty, down]) {
      const html = renderToStaticMarkup(<><PageTop t={t} items={[]} title="Buscar" art={resultsHaveProviders(page)} /><ProviderResults page={page} t={t} locale="es-BO" path="/proveedores/buscar" /></>);
      const root = document.createElement("div");
      root.innerHTML = html;
      expect(art(root)).toHaveLength(1);
      expect(art(root)[0]).not.toBe("vendorMarket");
    }
  });

  it.each(["privacy", "terms"] as const)("legal (%s): the page drawing beside the title, decorative, the h1 unchanged", (document) => {
    const { container } = render(<LegalDocumentPage document={document} t={t} />);
    expect(art(container)).toEqual(["legalDoc"]);
    expect(container.querySelector("svg[data-art]")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector("h1#legal-title")?.textContent).toBe(t(`legal.${document}.title`));
  });
});
