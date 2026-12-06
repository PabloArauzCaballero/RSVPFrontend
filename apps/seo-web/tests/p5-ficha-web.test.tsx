// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { contrastRatio } from "@rsvp/celebration-theme/model";
import { colors, type ColorToken } from "@rsvp/design-tokens";
import { createTranslator } from "@rsvp/i18n/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PartnerMicrosite } from "../components/partner-microsite";
import { Agenda } from "../components/provider/agenda";
import { partnerFromListings } from "../lib/partner";
import type { ProviderCard } from "../lib/providers";
import OfferPage, { generateMetadata as offerMetadata } from "../app/p/[slug]/catalogo/[sku]/page";
import QuotePage from "../app/p/[slug]/cotizar/page";

/** P5 (FE #303) · the public profile of the WEB (`/p/**`), the same fixes as the app's: V70, V74, V74-b and V79. */

/**
 * V74 · the roles each kind of day paints in `.agenda-day` / `.agenda-legend` (components/provider/provider.css). The app paints the same
 * ones (`AGENDA_DAY_ROLES` in apps/universal/src/partner/partner-screens.tsx, pinned in its p5-proveedor-fichas test); seo-web cannot import
 * the app, so the web keeps its own copy here and both tests fail if a role stops reaching its contrast.
 */
type DayRoles = { readonly edge: ColorToken; readonly ground: ColorToken; readonly ink: ColorToken; readonly mark?: ColorToken };
const AGENDA_DAY_ROLES = {
  free: { edge: "success", ground: "successBg", ink: "text" },
  blocked: { edge: "fieldBorder", ground: "canvas", ink: "textMuted", mark: "textMuted" },
  full: { edge: "fieldBorder", ground: "surfaceMuted", ink: "textMuted", mark: "textMuted" }
} as const satisfies Record<"free" | "blocked" | "full", DayRoles>;

const PID = "4f0f2d3d-0000-4000-8000-0000000000aa";
const LISTING = "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11";
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json" } });
const card = (over: Partial<ProviderCard> = {}): ProviderCard => ({
  listingId: LISTING, providerId: PID, providerSlug: "dulce-sol", name: "Torta de bodas tres pisos", category: "CATERING", city: "Santa Cruz", department: "Santa Cruz", verified: true,
  summary: "Bizcocho de vainilla con relleno de dulce de leche y cobertura de fondant, para 120 personas.", priceFrom: { amountMinor: 85000, currency: "BOB" },
  destinations: ["WHATSAPP"], coverage: ["Santa Cruz"], hours: { weekly: [{ weekdays: [1, 2, 3, 4, 5], opens: "09:00", closes: "18:00" }] }, ...over
});
const dom = (html: string): Document => new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, "text/html");
const partner = () => { const value = partnerFromListings("dulce-sol", [card()]); if (!value) throw new Error("expected a partner"); return value; };
/** The catalogue answers the directory, the provider's profile and its microsite (no pictures). */
const catalogue = () => vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
  const url = new URL(String(input));
  if (url.pathname.endsWith(`/providers/${PID}`)) return json({ id: PID, name: "Dulce Sol", currency: "BOB", timeZone: "America/La_Paz", status: "VERIFIED" });
  if (url.pathname.includes(`/providers/${PID}/`)) return json({}, 404);
  return json({ items: [card()], total: 1, page: 1, pageSize: 12 });
}));

const STYLESHEET = resolve(__dirname, "../components/provider/provider.css");

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("V70 · the hours on the web profile", () => {
  it("have their own section, not under «Zona de cobertura», and name the days in the page's language", () => {
    for (const [locale, heading, days, foreign] of [["es-BO", "Horario de atención", "Lun, Mar, Mié, Jue, Vie 09:00-18:00", "Mon"], ["en-US", "Opening hours", "Mon, Tue, Wed, Thu, Fri 09:00-18:00", "Lun"]] as const) {
      const document = dom(renderToStaticMarkup(<PartnerMicrosite partner={partner()} t={createTranslator(locale)} locale={locale} />));
      const coverage = document.querySelector('[aria-labelledby="partner-coverage"]');
      const hours = document.querySelector('[data-testid="partner-hours"]');
      expect(coverage?.querySelector(".partner-hours")).toBeNull();
      expect(hours?.querySelector("h2")?.textContent).toBe(heading);
      expect(hours?.querySelector("li")?.textContent).toBe(days);
      expect(hours?.textContent).not.toContain(foreign);
    }
  });

  it("no hours, no empty section", () => {
    const quiet = partnerFromListings("dulce-sol", [card({ hours: undefined })]);
    if (!quiet) throw new Error("expected a partner");
    expect(dom(renderToStaticMarkup(<PartnerMicrosite partner={quiet} t={createTranslator("es-BO")} locale="es-BO" />)).querySelector('[data-testid="partner-hours"]')).toBeNull();
  });
});

describe("V74 and V74-b · the web's public agenda", () => {
  const days = Array.from({ length: 28 }, (_, index) => { const day = String(index + 1).padStart(2, "0"); return { date: `2027-02-${day}`, weekday: (index + 1) % 7, available: index !== 4 && index !== 9, ...(index === 4 ? { reason: "BLACKOUT" } : index === 9 ? { reason: "FULL" } : {}) }; });
  const agenda = (locale: "es-BO" | "en-US") => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ providerId: PID, timeZone: "America/La_Paz", month: "2027-02", days })));
    return render(<Agenda slug="dulce-sol" providerId={PID} providerName="Dulce Sol" timeZone="America/La_Paz" locale={locale} initialMonth="2027-02" />);
  };

  it("V74-b · the month title raises only its first letter; inside a sentence it stays lower case", async () => {
    agenda("es-BO");
    await screen.findByTestId("agenda-grid");
    expect(screen.getByRole("heading", { level: 2, name: "Febrero de 2027" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Calendario de febrero de 2027" })).toBeTruthy();
    // The stylesheet must not raise each word again.
    expect(readFileSync(STYLESHEET, "utf8")).not.toMatch(/\.agenda-bar h2[^}]*capitalize/);
  });

  it("V74 · the legend names each kind of day with its own sample, the same states as the grid", async () => {
    agenda("en-US");
    await screen.findByTestId("agenda-grid");
    const legend = screen.getByTestId("agenda-legend");
    expect([...legend.querySelectorAll("li")].map((item) => [item.getAttribute("data-state"), item.textContent])).toEqual([["free", "Free"], ["blocked", "Unavailable"], ["full", "Full"]]);
    expect(document.querySelector('[data-date="2027-02-05"]')?.getAttribute("data-state")).toBe("blocked");
    expect(document.querySelector('[data-date="2027-02-10"]')?.getAttribute("data-state")).toBe("full");
  });

  it("V74 · «No disponible» and «Sin cupo» have different rules in the stylesheet, for the day and for its sample", () => {
    const css = readFileSync(STYLESHEET, "utf8");
    const rule = (selector: string): string => { const at = css.indexOf(`${selector} {`); expect(at, selector).toBeGreaterThanOrEqual(0); return css.slice(at, css.indexOf("}", at)); };
    expect(rule('.agenda-day[data-state="blocked"]')).toContain("dashed");
    expect(rule('.agenda-day[data-state="blocked"]')).toContain("line-through");
    expect(rule('.agenda-day[data-state="full"]::after')).toContain("content");
    expect(rule('.agenda-legend li[data-state="blocked"]::before')).toContain("dashed");
    expect(rule('.agenda-legend li[data-state="full"]::before')).toContain("linear-gradient");
    expect(rule('.agenda-day[data-state="blocked"]')).not.toBe(rule('.agenda-day[data-state="full"]'));
  });

  it.each(["light", "dark"] as const)("V74 · AGENDA_DAY_ROLES: edge 3:1 on the page and the card, number 4.5:1, mark 3:1, never the divider, %s", (scheme) => {
    const palette = colors[scheme];
    for (const [kind, look] of Object.entries(AGENDA_DAY_ROLES) as [string, DayRoles][]) {
      expect(look.edge, `${kind} is never outlined with the decorative divider`).not.toBe("border");
      for (const ground of ["canvas", "surface"] as const) expect(contrastRatio(palette[look.edge], palette[ground]), `${scheme} ${kind} edge on ${ground}`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(palette[look.ink], palette[look.ground]), `${scheme} ${kind} number`).toBeGreaterThanOrEqual(4.5);
      if (look.mark) expect(contrastRatio(palette[look.mark], palette[look.ground]), `${scheme} ${kind} mark`).toBeGreaterThanOrEqual(3);
    }
  });

  it("V74 · the day and its sample paint the roles of AGENDA_DAY_ROLES (3:1 edge, WCAG 1.4.11), never the decorative --border", () => {
    const css = readFileSync(STYLESHEET, "utf8");
    const rule = (selector: string): string => { const at = css.indexOf(`${selector} {`); expect(at, selector).toBeGreaterThanOrEqual(0); return css.slice(at, css.indexOf("}", at)); };
    const token = (name: string): string => `var(--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)})`;
    for (const [kind, look] of Object.entries(AGENDA_DAY_ROLES) as [string, DayRoles][]) {
      const cell = rule(`.agenda-day[data-state="${kind}"]`);
      const sample = rule(`.agenda-legend li[data-state="${kind}"]::before`);
      for (const [name, body] of [["cell", cell], ["sample", sample]] as const) {
        expect(body, `${kind} ${name} edge`).toContain(`border-color: ${token(look.edge)}`);
        expect(body, `${kind} ${name} ground`).toContain(`background-color: ${token(look.ground)}`);
      }
      expect(cell, `${kind} number`).toContain(`color: ${token(look.ink)}`);
      if (look.mark) expect(sample, `${kind} sample repeats the mark`).toContain(`linear-gradient(${token(look.mark)}, ${token(look.mark)})`);
    }
    expect(rule('.agenda-day[data-state="full"]::after')).toContain(`background: ${token(AGENDA_DAY_ROLES.full.mark)}`);
    // Negative: no agenda rule draws a day with the 1.2:1 divider or a palette copy, and no scheme overrides a role.
    const agendaRules = [...css.matchAll(/([^{}]*\.agenda-(?:day|legend)[^{}]*)\{([^}]*)\}/g)];
    for (const [, selector, body] of agendaRules) {
      if (selector!.includes("[data-state=")) expect(body, selector).not.toContain("var(--border)");
      expect(body, selector).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
      expect(selector, selector).not.toMatch(/data-theme|prefers-color-scheme/);
    }
  });
});

describe("V79 · the offer's name is its title on the web", () => {
  const params = Promise.resolve({ slug: "dulce-sol", sku: LISTING });

  it("the offer page: h1, breadcrumb and <title> carry the name; the summary reads under it", async () => {
    catalogue();
    const document = dom(renderToStaticMarkup(await OfferPage({ params })));
    expect(document.querySelector("h1")?.textContent).toBe("Torta de bodas tres pisos");
    expect(document.querySelector(".offer-lead")?.textContent).toBe(card().summary);
    expect(document.querySelector('[aria-current="page"]')?.textContent).toBe("Torta de bodas tres pisos");
    expect(document.body.textContent).not.toContain(`${card().summary}Torta`);
    const metadata = await offerMetadata({ params });
    expect(JSON.stringify(metadata.title)).toContain("Torta de bodas tres pisos · Dulce Sol");
    expect(JSON.stringify(metadata.title)).not.toContain("Bizcocho");
  });

  it("the quote form lists each offer by its name, not by its summary", async () => {
    catalogue();
    const page = await QuotePage({ params: Promise.resolve({ slug: "dulce-sol" }), searchParams: Promise.resolve({}) });
    expect(page.props.offers.map((offer: { readonly title: string }) => offer.title)).toEqual(["Torta de bodas tres pisos"]);
  });
});
