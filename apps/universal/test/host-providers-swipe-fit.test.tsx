import { act, screen, waitFor, within } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SummaryScreen } from "../src/host/guests/summary-screen";
import { baseHandlers, CELEBRATION, fakeClient, renderApp } from "./support";

/**
 * V17 with a measured section: the hint «Desliza para ver más» is an instruction, so it is only given where the row really slides. jsdom has no layout, so
 * this file gives react-native-web what it measures with: a ResizeObserver that reports the observed nodes on demand, and an `offsetWidth` for the
 * providers' card (`home-providers`). Everything else measures 0, as in the other files.
 */
type Observed = { readonly callback: ResizeObserverCallback; readonly nodes: Set<Element> };
const observers: Observed[] = [];
let sectionWidth = 0;
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");

beforeAll(() => {
  class FakeResizeObserver {
    private readonly entry: Observed;
    constructor(callback: ResizeObserverCallback) { this.entry = { callback, nodes: new Set() }; observers.push(this.entry); }
    observe(node: Element): void { this.entry.nodes.add(node); }
    unobserve(node: Element): void { this.entry.nodes.delete(node); }
    disconnect(): void { this.entry.nodes.clear(); }
  }
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = FakeResizeObserver;
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) { return this.dataset["testid"] === "home-providers" ? sectionWidth : 0; }
  });
});
afterAll(() => {
  if (original) Object.defineProperty(HTMLElement.prototype, "offsetWidth", original);
  delete (window as unknown as { ResizeObserver?: unknown }).ResizeObserver;
});

/** Lays the section out at `width` (as the browser would after a resize) and lets react-native-web's measure run. */
async function layOut(width: number): Promise<void> {
  sectionWidth = width;
  await act(async () => {
    for (const { callback, nodes } of observers) callback([...nodes].map((target) => ({ target }) as ResizeObserverEntry), {} as ResizeObserver);
    await new Promise((resolve) => setTimeout(resolve, 5));
  });
}

const IN_COCHABAMBA = { ...CELEBRATION, status: "PUBLISHED" as const, publishedAt: "2026-10-18T00:00:00Z", content: { ...CELEBRATION.content, locations: { main: { address: "Av. América 123, Cochabamba, Bolivia" } } } };
const SUMMARY = { celebrationId: "c-1", total: 3, confirmed: 1, declined: 0, pending: 2, companions: 0, openCompanionRequests: 0, freshness: { pendingEvents: 0 } };
const category = (code: string, slug: string, name: string, order: number) => ({ code, slug, name, order, count: 2 });
const TWO = [category("VENUE", "salones", "Salones", 1), category("PHOTOGRAPHY", "fotografia", "Fotografía", 2)];
const FIVE = [...TWO, category("CATERING", "catering", "Catering", 3), category("MUSIC", "musica", "Música", 4), category("DECOR", "decoracion", "Decoración", 5)];
const card = (slug: string) => ({ listingId: `l-${slug}`, providerSlug: slug, providerName: slug, name: slug, category: "PHOTOGRAPHY", city: "Cochabamba", department: "Cochabamba", verified: true, sponsored: true, imageUrl: `https://media.test/${slug}.webp` });

function render(categories: readonly object[], featured: readonly object[]) {
  const { client } = fakeClient({
    ...baseHandlers(IN_COCHABAMBA),
    "GET /guests/celebrations/c-1/guest-summary": () => SUMMARY,
    "GET /providers/categories": () => ({ items: categories }),
    "GET /providers": () => ({ items: featured, total: featured.length, page: 1, pageSize: 12 })
  });
  renderApp(<SummaryScreen celebrationId="c-1" onNavigate={() => undefined} />, client);
}
const hinted = (row: HTMLElement): (string | null)[] => within(row).getAllByRole("button").map((button) => button.getAttribute("aria-describedby"));

describe("V17 · the swipe hint follows the measured row", () => {
  it("a 390 pt phone: five categories and two «Destacados» slide, so every card carries the hint", async () => {
    render(FIVE, [card("a"), card("b")]);
    const featured = await screen.findByTestId("home-featured-row");
    await layOut(358);
    const categories = screen.getByTestId("home-providers-row");
    await waitFor(() => expect(hinted(categories).every(Boolean)).toBe(true));
    expect(hinted(featured).every(Boolean)).toBe(true);
    expect(screen.getByTestId("home-providers-row-hint").textContent).toBe("Desliza para ver más");
  });

  it("two categories and one «Destacado» that fit at 390 pt, and everything at 1280: no hint, no hidden text", async () => {
    render(TWO, [card("a")]);
    const featured = await screen.findByTestId("home-featured-row");
    await layOut(358);
    const categories = screen.getByTestId("home-providers-row");
    await waitFor(() => expect(hinted(categories)).toEqual([null, null]));
    expect(hinted(featured)).toEqual([null]);
    expect(screen.queryByTestId("home-providers-row-hint")).toBeNull();
    expect(screen.queryByTestId("home-featured-row-hint")).toBeNull();

    await layOut(1280);
    expect(hinted(screen.getByTestId("home-providers-row"))).toEqual([null, null]);
  });

  it("at 1280 five categories fit at their largest width and say nothing about sliding", async () => {
    render(FIVE, [card("a"), card("b")]);
    await screen.findByTestId("home-featured-row");
    await layOut(1280);
    const categories = screen.getByTestId("home-providers-row");
    await waitFor(() => expect(hinted(categories).every((id) => id === null)).toBe(true));
    // The cards are not shrunk to force a slice (they were 118 pt before): each takes the largest width.
    expect(within(categories).getAllByRole("button").map((button) => button.style.width)).toEqual(Array(5).fill("140px"));
  });
});
