import { onlineManager } from "@tanstack/react-query";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogScreen } from "../src/host/gifts/catalog-screen";
import { ExternalScreen } from "../src/host/gifts/external-screen";
import { GiftDetailScreen } from "../src/host/gifts/gift-detail-screen";
import { GiftsScreen } from "../src/host/gifts/gifts-screen";
import { ProvidersScreen } from "../src/host/gifts/providers-screen";
import { GuestGiftsScreen } from "../src/guest/gifts-screen";
import { pickMedia } from "../src/platform/pick-media";
import { resetSecureStore } from "./stubs/expo-secure-store";
import { baseHandlers, CELEBRATION, fakeClient, GEO, HOST, HttpFailure, renderApp, type Handler } from "./support";

vi.mock("../src/platform/pick-media", async (original) => ({ ...(await original<object>()), pickMedia: vi.fn() }));

/** D-11 · «Regalos libres»: the host builds the list as they like. Rules of the assignment B (docs/bugs/auditorias/2026-12-25/anfitrion-libre). */
const ITEMS = "/gifts/celebrations/c-1/items";
const navigate = vi.fn();
const bob = (amountMinor: number) => ({ amountMinor, currency: "BOB" });
const gift = (id: string, over: Record<string, unknown> = {}) => ({ id, listId: "l", celebrationId: "c-1", title: id, price: bob(10_000), priceKnown: true, source: "CATALOGED", status: "AVAILABLE", availability: "AVAILABLE", version: 1, createdAt: "2026-12-01T00:00:00Z", productListingId: `listing-${id}`, quantity: 1, groupGiftEnabled: false, giftIdeaCode: null, variantCode: null, photoAssetId: null, category: null, unitsReserved: 0, unitsLeft: 1, ...over });
const own = (id: string, over: Record<string, unknown> = {}) => gift(id, { source: "EXTERNAL", productListingId: null, externalUrl: null, price: bob(0), priceKnown: false, ...over });
const listOf = (items: readonly unknown[], over: Record<string, unknown> = {}) => ({ items, partnerPriorityEnabled: true, orderVersion: 5, nextCursor: null, deliveryNotes: null, closed: false, ...over });
const product = (n: number, over: Record<string, unknown> = {}) => ({ listingId: `p-${n}`, title: `Olla ${n}`, price: bob(15_000), provider: { name: "Casa Bella", slug: "casa-bella" }, photo: null, stock: "AVAILABLE", variants: [], featured: false, deliversToCity: true, leadTimeDays: 1, shippingCostMinor: 0, destinations: ["WHATSAPP"], category: "HOME", giftIdeas: ["COOKWARE"], ...over });
const pageOf = (items: readonly unknown[], over: Record<string, unknown> = {}) => ({ items, total: items.length, nextCursor: null, ...over });
const IDEAS = { scope: "EVENT_TYPE", items: [{ idea: { code: "COOKWARE", name: "Ollas y sartenes" }, productCount: 2, priceRange: { minMinor: 1, maxMinor: 2, currency: "BOB" }, products: [] }] };
const handlers = (extra: Record<string, Handler>, celebration = CELEBRATION): Record<string, Handler> => ({
  ...baseHandlers(celebration), "GET /providers/geo": () => GEO, "GET /providers/gift-ideas/recommendations": () => IDEAS, "GET /providers/categories": () => ({ items: [{ code: "HOME", name: "Hogar", listingType: "PRODUCT" }] }),
  [`GET ${ITEMS}`]: () => listOf([]), "GET /listings/gift-catalog": () => pageOf([product(1), product(2)]), "GET /gifts/celebrations/c-1/reservations": () => ({ items: [], nextCursor: null }), ...extra
});
/** A list that keeps what the batch adds; the first `lost` answers never arrive. */
function storedBatch(lost = 0): Record<string, Handler> {
  const items: unknown[] = [];
  let calls = 0;
  return {
    [`GET ${ITEMS}`]: () => listOf(items),
    [`POST ${ITEMS}/batch`]: (call) => {
      if (calls++ < lost) return new HttpFailure(504, {});
      const added = gift(`new-${items.length + 1}`, { productListingId: (call.body as { items: { productListingId: string }[] }).items[0]?.productListingId });
      items.push(added);
      return { items: [added], deliveryNotes: null };
    }
  };
}
const bodies = (calls: readonly { readonly method: string; readonly path: string; readonly body?: unknown }[], method: string, path: string) => calls.filter((call) => call.method === method && call.path === path).map((call) => call.body);
const type = (testId: string, value: string): void => { fireEvent.change(screen.getByTestId(testId), { target: { value } }); };

beforeEach(() => { navigate.mockClear(); vi.mocked(pickMedia).mockReset(); resetSecureStore(); });
afterEach(() => { cleanup(); });

describe("B8 · «Agregar regalo» is a catalog, not an assistant", () => {
  it("search, filters, ideas and products are there from the start; one tap adds each product, several without leaving", async () => {
    const { client, calls } = fakeClient(handlers(storedBatch()));
    renderApp(<CatalogScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("add-p-1");
    for (const id of ["catalog-search", "filter-category", "filter-price", "filter-city", "filter-sort", "add-own"]) expect(screen.getByTestId(id)).toBeTruthy();
    expect(screen.getByTestId("catalog-count").textContent).toBe("2 productos");
    fireEvent.click(screen.getByTestId("add-p-1"));
    fireEvent.click(screen.getByTestId("add-p-2"));
    await screen.findByTestId("listed-p-1");
    await screen.findByTestId("listed-p-2");
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId("added-count").textContent).toBe("Agregaste 2 regalos");
    const sent = bodies(calls, "POST", `${ITEMS}/batch`);
    expect(sent).toEqual([1, 2].map((id) => ({ items: [{ productListingId: `p-${id}`, giftIdeaCode: "COOKWARE", quantity: 1, groupGiftEnabled: false }] })));
    const keys = calls.filter((call) => call.path.endsWith("/batch")).map((call) => call.headers.get("idempotency-key"));
    expect(new Set(keys).size).toBe(2);
    // What is on the list opens its own screen.
    fireEvent.click(screen.getByTestId("open-p-1"));
    expect(navigate).toHaveBeenCalledWith("/regalos/new-1?c=c-1");
  });

  it("a double tap adds once; a lost answer says so and the retry repeats the same key", async () => {
    const { client, calls } = fakeClient(handlers(storedBatch(1)));
    renderApp(<CatalogScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const add = await screen.findByTestId("add-p-1");
    fireEvent.click(add);
    fireEvent.click(add);
    expect((await screen.findByTestId("add-error-p-1")).textContent).toMatch(/no se agregará dos veces/);
    fireEvent.click(screen.getByTestId("add-p-1"));
    await screen.findByTestId("listed-p-1");
    const keys = calls.filter((call) => call.path.endsWith("/batch")).map((call) => call.headers.get("idempotency-key"));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it("the filters and the text go to the search; an idea is a shortcut that turns on and off; nothing found offers to write it", async () => {
    const { client, calls } = fakeClient(handlers({ "GET /listings/gift-catalog": (call) => (call.url.includes("q=zzz") ? pageOf([]) : pageOf([product(1)])) }));
    renderApp(<CatalogScreen celebrationId="c-1" onNavigate={navigate} initialPrice="b1" />, client);
    await screen.findByTestId("add-p-1");
    const last = (): URLSearchParams => new URLSearchParams(calls.filter((call) => call.path === "/listings/gift-catalog").at(-1)?.url.split("?")[1]);
    expect(last().get("maxPriceMinor")).toBe("20000");
    fireEvent.click(await screen.findByTestId("idea-COOKWARE"));
    await waitFor(() => expect(last().get("idea")).toBe("COOKWARE"));
    fireEvent.click(screen.getByTestId("idea-COOKWARE"));
    fireEvent.change(screen.getByTestId("filter-category"), { target: { value: "HOME" } });
    await waitFor(() => { expect(last().get("category")).toBe("HOME"); expect(last().has("idea")).toBe(false); });
    type("catalog-search", "zzz");
    expect(await screen.findByText("No encontramos productos así")).toBeTruthy();
    fireEvent.click(screen.getByTestId("catalog-clear"));
    await screen.findByTestId("add-p-1");
    fireEvent.click(screen.getByTestId("add-own"));
    expect(navigate).toHaveBeenLastCalledWith("/regalos/externo?c=c-1");
    type("catalog-search", " zzz & más ");
    fireEvent.click(screen.getByTestId("add-own"));
    expect(navigate).toHaveBeenLastCalledWith("/regalos/externo?c=c-1&nombre=zzz%20%26%20m%C3%A1s");
  });

  it("added by a try whose answer was lost and removed since: never «en tu lista»; it says so and the next try is a new request that does add it", async () => {
    let calls409 = 0;
    const items: unknown[] = [];
    const { client, calls } = fakeClient(handlers({
      [`GET ${ITEMS}`]: () => listOf(items),
      [`POST ${ITEMS}/batch`]: () => {
        calls409 += 1;
        if (calls409 === 1) return new HttpFailure(504, {});
        if (calls409 === 2) return new HttpFailure(409, { code: "GIFT_REMOVED" });
        items.push(gift("again", { productListingId: "p-1" }));
        return { items: [items[0]], deliveryNotes: null };
      }
    }));
    renderApp(<CatalogScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("add-p-1"));
    await screen.findByTestId("add-error-p-1");
    fireEvent.click(screen.getByTestId("add-p-1"));
    await waitFor(() => expect(screen.getByTestId("add-error-p-1").textContent).toMatch(/después alguien lo quitó de la lista/));
    expect(screen.queryByTestId("listed-p-1")).toBeNull();
    expect(screen.queryByTestId("added-count")).toBeNull();
    fireEvent.click(screen.getByTestId("add-p-1"));
    await screen.findByTestId("listed-p-1");
    const keys = calls.filter((call) => call.path.endsWith("/batch")).map((call) => call.headers.get("idempotency-key"));
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("adding without connection says it is the connection; the search comes back by itself when the network does", async () => {
    let down = true;
    const { client } = fakeClient(handlers({ [`POST ${ITEMS}/batch`]: () => { throw new TypeError("Failed to fetch"); }, "GET /listings/gift-catalog": (call) => { if (down && call.url.includes("q=olla")) throw new TypeError("Failed to fetch"); return pageOf([product(1)]); } }));
    renderApp(<CatalogScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("add-p-1"));
    expect((await screen.findByTestId("add-error-p-1")).textContent).toMatch(/^Sin conexión: no sabemos si se agregó/);
    type("catalog-search", "olla");
    await screen.findByTestId("catalog-error", {}, { timeout: 4000 });
    down = false;
    act(() => { onlineManager.setOnline(false); onlineManager.setOnline(true); });
    await waitFor(() => expect(screen.queryByTestId("catalog-error")).toBeNull());
    expect(screen.getByTestId("add-p-1")).toBeTruthy();
  });

  it("without network it says so and tries again; the old address of the providers opens the same catalog", async () => {
    let down = true;
    const { client } = fakeClient(handlers({ "GET /listings/gift-catalog": () => { if (down) throw new TypeError("offline"); return pageOf([product(1)]); } }));
    renderApp(<ProvidersScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect((await screen.findByTestId("catalog-error", {}, { timeout: 4000 })).textContent).toMatch(/Sin conexión/);
    down = false;
    fireEvent.click(screen.getByTestId("catalog-retry"));
    await screen.findByTestId("add-p-1");
  });

  it("a product already on the list says so, also with two products of the same idea", async () => {
    const { client } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([gift("a", { productListingId: "p-1", giftIdeaCode: "COOKWARE" })]) }));
    renderApp(<CatalogScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("listed-p-1");
    expect(screen.getByTestId("add-p-2")).toBeTruthy();
  });
});

describe("B9 · «Agregar algo mío»: the name and save", () => {
  it("only the name is needed: no price is sent (never 0), it is published at once and the form is ready for another", async () => {
    const { client, calls } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => own("x") }));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    expect(screen.queryByTestId("own-details")).toBeNull();
    fireEvent.click(screen.getByTestId("own-save"));
    // In the field and beside the button.
    expect(await screen.findAllByText("Escribe el nombre del regalo.")).toHaveLength(2);
    type("own-name", " Una cena en casa ");
    fireEvent.click(screen.getByTestId("own-save"));
    expect((await screen.findByTestId("own-saved")).textContent).toMatch(/«Una cena en casa» ya está en tu lista/);
    expect(bodies(calls, "POST", ITEMS)).toEqual([{ source: "EXTERNAL", title: "Una cena en casa", publish: true }]);
    expect(calls.find((call) => call.method === "POST")?.headers.get("idempotency-key")).toBeTruthy();
    expect((screen.getByTestId("own-name") as HTMLInputElement).value).toBe("");
  });

  it("everything else is optional; a wrong price or link is said even with the details folded", async () => {
    const { client, calls } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => own("x") }));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    type("own-name", "Cafetera");
    fireEvent.click(screen.getByTestId("own-more"));
    type("own-url", "tienda.example/cafetera");
    type("own-price", "abc");
    fireEvent.click(screen.getByTestId("own-more"));
    fireEvent.click(screen.getByTestId("own-save"));
    expect(await screen.findByText(/Escribe un monto/)).toBeTruthy();
    expect(bodies(calls, "POST", ITEMS)).toEqual([]);
    fireEvent.click(screen.getByTestId("own-more"));
    type("own-price", "150,50");
    type("own-note", "Color negro");
    fireEvent.click(screen.getByTestId("quantity-more"));
    fireEvent.click(screen.getByTestId("own-save"));
    await screen.findByTestId("own-saved");
    expect(bodies(calls, "POST", ITEMS)).toEqual([{ source: "EXTERNAL", title: "Cafetera", publish: true, url: "https://tienda.example/cafetera", price: bob(15_050), description: "Color negro", quantity: 2 }]);
  });

  it("a price pasted in another currency is not saved as this one; with the mark of its own it is", async () => {
    const { client, calls } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => own("x") }));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    type("own-name", "Maleta");
    fireEvent.click(screen.getByTestId("own-more"));
    type("own-price", "US$ 100");
    fireEvent.click(screen.getByTestId("own-save"));
    expect((await screen.findByTestId("own-problem")).textContent).toBe("Este precio va en Bs. Escribe el monto en esa moneda.");
    expect(bodies(calls, "POST", ITEMS)).toEqual([]);
    type("own-price", "Bs 1.500,50");
    fireEvent.click(screen.getByTestId("own-save"));
    await screen.findByTestId("own-saved");
    expect(bodies(calls, "POST", ITEMS)).toEqual([{ source: "EXTERNAL", title: "Maleta", publish: true, price: bob(150_050) }]);
  });

  it("the photo is a file of the celebration; if it fails the gift is saved without it", async () => {
    vi.mocked(pickMedia).mockRejectedValue(new Error("unreadable"));
    const { client, calls } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => own("x") }));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    type("own-name", "Cuadro");
    fireEvent.click(screen.getByTestId("own-more"));
    fireEvent.click(screen.getByTestId("own-photo-pick"));
    expect((await screen.findByTestId("own-photo-error")).textContent).toMatch(/guarda sin foto/);
    fireEvent.click(screen.getByTestId("own-save"));
    await screen.findByTestId("own-saved");
    expect(bodies(calls, "POST", ITEMS)).toEqual([{ source: "EXTERNAL", title: "Cuadro", publish: true }]);
  });

  it("partner products are suggested while writing and never stop: one tap saves the host's own, one tap adds the partner's", async () => {
    const priority = { ...CELEBRATION, settings: { ...CELEBRATION.settings, partnerPriorityEnabled: true } };
    const { client, calls } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => own("x"), [`POST ${ITEMS}/batch`]: () => ({ items: [gift("new", { productListingId: "p-1" })], deliveryNotes: null }) }, priority));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    type("own-name", "Olla");
    await screen.findByTestId("own-similar");
    fireEvent.click(screen.getByTestId("similar-add-p-1"));
    await waitFor(() => expect(bodies(calls, "POST", `${ITEMS}/batch`)).toHaveLength(1));
    fireEvent.click(screen.getByTestId("own-save"));
    await screen.findByTestId("own-saved");
    expect(bodies(calls, "POST", ITEMS)).toHaveLength(1);
  });

  it("the first gift of a celebration creates its list and repeats the same request with the same key, also when somebody created it at the same time", async () => {
    for (const outcome of [undefined, new HttpFailure(409, { code: "GIFT_LIST_EXISTS" })]) {
      let hasList = false;
      const { client, calls } = fakeClient(handlers({ "POST /gifts/celebrations/c-1/gift-list": () => { hasList = true; return outcome ?? {}; }, [`POST ${ITEMS}`]: () => (hasList ? own("x") : new HttpFailure(404, { code: "GIFT_LIST_NOT_FOUND" })) }));
      renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
      await screen.findByTestId("own-name");
      type("own-name", "Licuadora");
      fireEvent.click(screen.getByTestId("own-save"));
      await screen.findByTestId("own-saved");
      const keys = calls.filter((call) => call.method === "POST" && call.path === ITEMS).map((call) => call.headers.get("idempotency-key"));
      expect(keys).toHaveLength(2);
      expect(keys[0]).toBe(keys[1]);
      cleanup();
    }
  });

  it("a refusal keeps what the host wrote", async () => {
    const { client } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => new HttpFailure(403, { code: "HOST_REQUIRED" }) }));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    type("own-name", "Licuadora");
    fireEvent.click(screen.getByTestId("own-save"));
    expect(await screen.findByText(/Solo los anfitriones/)).toBeTruthy();
    expect((screen.getByTestId("own-name") as HTMLInputElement).value).toBe("Licuadora");
  });
});

describe("B9 · what came of «Guardar» is beside the button", () => {
  /** The bar of the screen (or its header on a wide window) is always in sight; the form may be scrolled anywhere. */
  const outsideForm = (testId: string): void => { expect(screen.getByTestId("own-name").closest('[data-testid="screen-stack"]')).toBeTruthy(); expect(screen.getByTestId(testId)).toBeTruthy(); };

  it("without a name the first try goes to the name and says it by the button too", async () => {
    const { client, calls } = fakeClient(handlers({}));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    fireEvent.click(screen.getByTestId("own-more"));
    type("own-note", "Color rojo");
    fireEvent.click(screen.getByTestId("own-save"));
    expect((await screen.findByTestId("own-problem")).textContent).toBe("Escribe el nombre del regalo.");
    outsideForm("own-problem");
    expect(document.activeElement).toBe(screen.getByTestId("own-name"));
    expect(bodies(calls, "POST", ITEMS)).toEqual([]);
  });

  it("the name looked for in the catalog is already written, and it is not «sin guardar» until somebody touches it", async () => {
    const { client, calls } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => own("x") }));
    renderApp(<ExternalScreen celebrationId="c-1" initialName=" zzzz " onNavigate={navigate} />, client);
    expect((await screen.findByTestId("own-name") as HTMLInputElement).value).toBe("zzzz");
    fireEvent.click(screen.getByTestId("own-save"));
    await screen.findByTestId("own-saved");
    expect(bodies(calls, "POST", ITEMS)).toEqual([{ source: "EXTERNAL", title: "zzzz", publish: true }]);
    expect((screen.getByTestId("own-name") as HTMLInputElement).value).toBe("");
  });

  it("removed since the lost answer: it says so, keeps the text, and saving again is a new request", async () => {
    let tries = 0;
    const { client, calls } = fakeClient(handlers({ [`POST ${ITEMS}`]: () => { tries += 1; return tries === 1 ? new HttpFailure(504, {}) : tries === 2 ? new HttpFailure(409, { code: "GIFT_REMOVED" }) : own("x"); } }));
    renderApp(<ExternalScreen celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("own-name");
    type("own-name", "Hamaca");
    fireEvent.click(screen.getByTestId("own-save"));
    await waitFor(() => expect(tries).toBe(1));
    await waitFor(() => expect(screen.getByTestId("own-save").getAttribute("aria-busy")).not.toBe("true"));
    fireEvent.click(screen.getByTestId("own-save"));
    expect(await screen.findByText(/después alguien lo quitó de la lista/)).toBeTruthy();
    expect(screen.queryByTestId("own-saved")).toBeNull();
    fireEvent.click(screen.getByTestId("own-save"));
    await screen.findByTestId("own-saved");
    const keys = calls.filter((call) => call.method === "POST" && call.path === ITEMS).map((call) => call.headers.get("idempotency-key"));
    expect([keys[1] === keys[0], keys[2] === keys[0]]).toEqual([true, false]);
  });
});

describe("B10 · a gift of the list: edit, remove and order", () => {
  const detail = (id: string, client: Parameters<typeof renderApp>[1]) => renderApp(<GiftDetailScreen celebrationId="c-1" giftId={id} onNavigate={navigate} />, client);

  it("tapping a gift opens it, and the row says a gift without a price has none", async () => {
    const { client } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([own("Cena"), gift("Torta")]) }));
    renderApp(<GiftsScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const row = await screen.findByTestId("gift-Cena");
    expect(row.textContent).toMatch(/Sin precio/);
    expect(row.textContent).not.toMatch(/Bs/);
    // The order is the server's: the host's own gift stays first.
    expect(screen.getAllByTestId(/^gift-(Cena|Torta)$/).map((node) => node.getAttribute("data-testid"))).toEqual(["gift-Cena", "gift-Torta"]);
    expect(screen.getByTestId("balance-unpriced").textContent).toMatch(/1 regalo no tiene precio/);
    fireEvent.click(screen.getByTestId("open-gift-Cena"));
    expect(navigate).toHaveBeenCalledWith("/regalos/Cena?c=c-1");
  });

  it("edits its own gift sending only what changed, with the version; the price can be taken off", async () => {
    let item = own("g", { title: "Cafetera", price: bob(20_000), priceKnown: true, externalUrl: "https://t.example/a", version: 3 });
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([item, gift("z")]), [`PATCH ${ITEMS}/g`]: () => (item = { ...item, title: "Cafetera roja", price: bob(0), priceKnown: false, version: 4 }) }));
    detail("g", client);
    await screen.findByTestId("own-name");
    expect((screen.getByTestId("own-price") as HTMLInputElement).value).toBe("200");
    type("own-name", "Cafetera roja");
    type("own-price", "");
    fireEvent.click(screen.getByTestId("gift-save"));
    await screen.findByTestId("gift-saved");
    expect(bodies(calls, "PATCH", `${ITEMS}/g`)).toEqual([{ version: 3, title: "Cafetera roja", price: null }]);
    expect(screen.getByTestId("gift-price").textContent).toBe("Sin precio");
  });

  it("a field that is wrong is named beside «Guardar cambios», with the focus on it, and nothing is sent", async () => {
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([own("g"), gift("z")]) }));
    detail("g", client);
    await screen.findByTestId("own-name");
    type("own-price", "mucho");
    fireEvent.click(screen.getByTestId("gift-save"));
    expect((await screen.findByTestId("gift-problem")).textContent).toMatch(/Escribe un monto/);
    expect(document.activeElement).toBe(screen.getByTestId("own-price"));
    type("own-price", "1.500");
    expect(screen.queryByTestId("gift-problem")).toBeNull();
    fireEvent.click(screen.getByTestId("gift-save"));
    await waitFor(() => expect(bodies(calls, "PATCH", `${ITEMS}/g`)).toEqual([{ version: 1, price: bob(150_000) }]));
  });

  it("two hosts: a conflict reads the gift again, keeps what this one wrote, shows what the other changed, and saving again works", async () => {
    let item = own("g", { title: "Cafetera", version: 3 });
    let patches = 0;
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([item, gift("z")]), [`PATCH ${ITEMS}/g`]: () => { if (patches++ === 0) { item = { ...item, description: "La cambió Luis", version: 4 }; return new HttpFailure(409, { code: "GIFT_VERSION_CONFLICT" }); } return (item = { ...item, title: "Cafetera negra", version: 5 }); } }));
    detail("g", client);
    await screen.findByTestId("own-name");
    type("own-name", "Cafetera negra");
    fireEvent.click(screen.getByTestId("gift-save"));
    await screen.findByTestId("gift-conflict");
    await waitFor(() => expect((screen.getByTestId("own-note") as HTMLTextAreaElement).value).toBe("La cambió Luis"));
    expect((screen.getByTestId("own-name") as HTMLInputElement).value).toBe("Cafetera negra");
    fireEvent.click(screen.getByTestId("gift-save"));
    await screen.findByTestId("gift-saved");
    expect(bodies(calls, "PATCH", `${ITEMS}/g`)).toEqual([{ version: 3, title: "Cafetera negra" }, { version: 4, title: "Cafetera negra" }]);
  });

  it("a partner gift changes its quantity, version and note, never its title or price, and the quantity stops at what is reserved", async () => {
    const variants = [{ id: "s", label: "Chica", price: bob(15_000), stock: "AVAILABLE" }, { id: "l", label: "Grande", price: bob(18_000), stock: "AVAILABLE" }];
    const item = gift("g", { productListingId: "p-1", quantity: 3, unitsReserved: 2, unitsLeft: 1, variantCode: "s", status: "AVAILABLE" });
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([item, gift("z")]), "GET /listings/gift-catalog": () => pageOf([product(1, { variants })]), [`PATCH ${ITEMS}/g`]: () => ({ ...item, version: 2 }) }));
    detail("g", client);
    await screen.findByTestId("variant-l");
    expect(screen.queryByTestId("own-name")).toBeNull();
    expect(screen.queryByTestId("own-price")).toBeNull();
    fireEvent.click(screen.getByTestId("quantity-less"));
    expect(screen.getByTestId("quantity-less").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByTestId("variant-l"));
    type("own-note", "Con tapa");
    fireEvent.click(screen.getByTestId("gift-save"));
    await screen.findByTestId("gift-saved");
    expect(bodies(calls, "PATCH", `${ITEMS}/g`)).toEqual([{ version: 1, quantity: 2, variantCode: "l", description: "Con tapa" }]);
  });

  it("removes a free gift with one question and goes back to the list, which says so once", async () => {
    let items = [gift("Torta"), gift("Mesa")];
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf(items), [`DELETE ${ITEMS}/Torta`]: () => { items = items.slice(1); return undefined; } }));
    detail("Torta", client);
    fireEvent.click(await screen.findByTestId("gift-remove"));
    expect(screen.getByText("¿Quitar «Torta»?")).toBeTruthy();
    fireEvent.click(screen.getByTestId("remove-confirm"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/regalos?c=c-1"));
    expect(calls.filter((call) => call.method === "DELETE").map((call) => call.url)).toEqual([`${ITEMS}/Torta`]);
    cleanup();
    renderApp(<GiftsScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect((await screen.findByTestId("gift-removed")).textContent).toBe("Quitaste «Torta» de tu lista.");
  });

  it("somebody reserves while the question is open: the same dialog asks again with the facts and only then confirms the cancellation", async () => {
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([gift("Torta"), gift("Mesa")]), [`DELETE ${ITEMS}/Torta`]: (call) => (call.url.includes("cancelReservations=true") ? undefined : new HttpFailure(409, { code: "GIFT_HAS_RESERVATIONS", activeReservations: 2 })) }));
    detail("Torta", client);
    fireEvent.click(await screen.findByTestId("gift-remove"));
    fireEvent.click(screen.getByTestId("remove-confirm"));
    // It promises only what always happens: nobody can write to a guest without an e-mail, and every guest reads it on their page.
    expect(await screen.findByText(/cancelamos 2 reservas\. Quienes lo reservaron lo verán al abrir su enlace/)).toBeTruthy();
    expect(screen.getByText("Quitar y cancelar las reservas")).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("remove-confirm"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/regalos?c=c-1"));
    expect(calls.filter((call) => call.method === "DELETE").map((call) => call.url)).toEqual([`${ITEMS}/Torta`, `${ITEMS}/Torta?cancelReservations=true`]);
  });

  it("a «No disponible» gift in the middle is neither counted nor a step: «Subir» moves what the host and the guest see", async () => {
    let items = [gift("Primero"), gift("Medio"), gift("Ido", { availability: "UNAVAILABLE", unavailableReason: "OUT_OF_STOCK" }), gift("Último")];
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf(items), "PUT /gifts/celebrations/c-1/gift-list/order": (call) => { const ids = (call.body as { itemIds: string[] }).itemIds; items = ids.map((id) => items.find((item) => item.id === id)!); return { itemIds: ids, orderVersion: 6 }; } }));
    detail("Último", client);
    fireEvent.click(await screen.findByTestId("gift-move"));
    expect(screen.getByTestId("gift-position").textContent).toMatch(/Lugar 3 de 3/);
    fireEvent.click(screen.getByTestId("move-up"));
    await waitFor(() => expect(screen.getByTestId("gift-position").textContent).toMatch(/Lugar 2 de 3/));
    expect(bodies(calls, "PUT", "/gifts/celebrations/c-1/gift-list/order")).toEqual([{ itemIds: ["Primero", "Último", "Ido", "Medio"], orderVersion: 5 }]);
    cleanup();
    detail("Ido", client);
    await screen.findByTestId("gift-remove");
    expect(screen.queryByTestId("gift-move")).toBeNull();
  });

  it("a gift priced in another currency shows it and keeps it when the price is edited", async () => {
    const item = own("g", { title: "Cafetera", price: { amountMinor: 45_050, currency: "USD" }, priceKnown: true, version: 3 });
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([item]), [`PATCH ${ITEMS}/g`]: () => ({ ...item, version: 4 }) }));
    detail("g", client);
    await screen.findByLabelText("Precio en USD (opcional)");
    type("own-price", "460");
    fireEvent.click(screen.getByTestId("gift-save"));
    await waitFor(() => expect(bodies(calls, "PATCH", `${ITEMS}/g`)).toEqual([{ version: 3, price: { amountMinor: 46_000, currency: "USD" } }]));
  });

  it.each([["BOB", "US$ 460", "Este precio va en Bs."], ["USD", "Bs 460", "Este precio va en USD."]])("a price in %s edited to «%s» is told beside the field and nothing is sent", async (currency, typed, words) => {
    const item = own("g", { title: "Cafetera", price: { amountMinor: 45_050, currency }, priceKnown: true, version: 3 });
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([item]), [`PATCH ${ITEMS}/g`]: () => ({ ...item, version: 4 }) }));
    detail("g", client);
    await screen.findByTestId("own-price");
    type("own-price", typed);
    fireEvent.click(screen.getByTestId("gift-save"));
    expect((await screen.findByTestId("gift-problem")).textContent).toContain(words);
    expect(document.activeElement).toBe(screen.getByTestId("own-price"));
    expect(screen.getAllByText(new RegExp(words))).toHaveLength(2);
    expect(bodies(calls, "PATCH", `${ITEMS}/g`)).toEqual([]);
  });

  it("orders with one tap and with a typed place; somebody else ordering first is said and nothing is lost", async () => {
    let items = ["a", "b", "c", "d", "e", "f"].map((id) => gift(id));
    let conflict = false;
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf(items), "PUT /gifts/celebrations/c-1/gift-list/order": (call) => { if (conflict) return new HttpFailure(409, { code: "GIFT_ORDER_CONFLICT" }); const ids = (call.body as { itemIds: string[] }).itemIds; items = ids.map((id) => gift(id)); return { itemIds: ids, orderVersion: 6 }; } }));
    detail("c", client);
    fireEvent.click(await screen.findByTestId("gift-move"));
    expect((await screen.findByTestId("gift-position")).textContent).toMatch(/Lugar 3 de 6/);
    fireEvent.click(screen.getByTestId("move-first"));
    await waitFor(() => expect(screen.getByTestId("gift-position").textContent).toMatch(/Lugar 1 de 6/));
    expect(bodies(calls, "PUT", "/gifts/celebrations/c-1/gift-list/order")).toEqual([{ itemIds: ["c", "a", "b", "d", "e", "f"], orderVersion: 5 }]);
    type("move-place", "9");
    fireEvent.click(screen.getByTestId("move-go"));
    expect(screen.getByText("Escribe un número entre 1 y 6.")).toBeTruthy();
    type("move-place", "5");
    await act(async () => { fireEvent.click(screen.getByTestId("move-go")); });
    await waitFor(() => expect(screen.getByTestId("gift-position").textContent).toMatch(/Lugar 5 de 6/));
    conflict = true;
    fireEvent.click(screen.getByTestId("move-up"));
    expect(await screen.findByText(/Otra persona ordenó la lista/)).toBeTruthy();
    expect(screen.getByTestId("gift-position").textContent).toMatch(/Lugar 5 de 6/);
  });

  it("a gift somebody already removed says so and offers the way back", async () => {
    const { client } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([gift("a")]) }));
    detail("gone", client);
    fireEvent.click(await screen.findByTestId("gift-gone-back"));
    expect(navigate).toHaveBeenCalledWith("/regalos?c=c-1");
  });

  it("a collaborator who can only read gets no editor", async () => {
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([gift("a")]) }, { ...CELEBRATION, access: "READ" }));
    detail("a", client);
    await waitFor(() => expect(calls.some((call) => call.path === "/celebrations/c-1")).toBe(true));
    await waitFor(() => expect(screen.queryByTestId("gift-remove")).toBeNull());
    expect(screen.queryByTestId("gift-save")).toBeNull();
  });
});

describe("the list keeps what the assistant used to hold", () => {
  it("delivery notes are edited on the list and only sent when they changed; a contact is refused in the host's words", async () => {
    let refuse = true;
    const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([gift("a")], { deliveryNotes: "En portería" }), "PUT /gifts/celebrations/c-1/gift-list/delivery-notes": () => (refuse ? new HttpFailure(422, { code: "CONTACT_IN_TEXT" }) : {}) }));
    renderApp(<GiftsScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const notes = await screen.findByTestId("delivery-notes") as HTMLTextAreaElement;
    expect(notes.value).toBe("En portería");
    type("delivery-notes", "Llama al 70000000");
    fireEvent.click(screen.getByTestId("delivery-save"));
    expect(await screen.findByText(/quita teléfonos y direcciones web/)).toBeTruthy();
    refuse = false;
    type("delivery-notes", "Por la tarde");
    fireEvent.click(screen.getByTestId("delivery-save"));
    await waitFor(() => expect(bodies(calls, "PUT", "/gifts/celebrations/c-1/gift-list/delivery-notes")).toEqual([{ deliveryNotes: "Llama al 70000000" }, { deliveryNotes: "Por la tarde" }]));
  });

  it("«Precios de tu lista» sends to the affordable products of the catalog", async () => {
    const { client } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([gift("a", { price: bob(300_000) })]), "GET /guests/celebrations/c-1/guest-summary": () => ({ confirmed: 20, pending: 20, declined: 0 }) }));
    renderApp(<GiftsScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("balance-see-cheap"));
    expect(navigate).toHaveBeenCalledWith("/regalos/catalogo?c=c-1&precio=b1");
  });
});

describe("B11 · the guest's list in the app", () => {
  const guest = (items: readonly unknown[]) => fakeClient(handlers({ "GET /celebrations/public/ana-luis": () => ({ celebrationId: "c-1", slug: "ana-luis", content: { title: "Ana y Luis" } }), [`GET ${ITEMS}`]: () => listOf(items) }));
  it("several products of one idea, and one with only a name: no «Bs 0», no store button, and it can be reserved", async () => {
    const { client } = guest([gift("Olla grande", { giftIdeaCode: "COOKWARE" }), gift("Olla chica", { giftIdeaCode: "COOKWARE" }), own("Una cena")]);
    renderApp(<GuestGiftsScreen slug="ana-luis" token={"T".repeat(43)} onNavigate={navigate} />, client);
    const row = await screen.findByTestId("gift-Una cena");
    expect(screen.getByTestId("gift-Olla grande")).toBeTruthy();
    expect(screen.getByTestId("gift-Olla chica")).toBeTruthy();
    expect(row.textContent).not.toMatch(/Bs/);
    expect(within(row).queryByTestId("store-Una cena")).toBeNull();
    expect(within(row).getByTestId("reserve-Una cena")).toBeTruthy();
  });
  it("follows the hosts' order even when it mixes partner gifts and others", async () => {
    const { client } = guest([own("Cena"), gift("Olla"), own("Viaje")]);
    renderApp(<GuestGiftsScreen slug="ana-luis" token={"T".repeat(43)} onNavigate={navigate} />, client);
    await screen.findByTestId("gifts-in-order");
    expect(screen.getAllByTestId(/^gift-(Cena|Olla|Viaje)$/).map((node) => node.getAttribute("data-testid"))).toEqual(["gift-Cena", "gift-Olla", "gift-Viaje"]);
    expect(screen.queryByRole("heading", { name: "De nuestros aliados" })).toBeNull();
  });
});

describe("B2 · the guest learns that the host took their gift off the list, whether or not anybody can write to them", () => {
  const cancelledBy = (id: string, reason: string, over: Record<string, unknown> = {}) => ({ id: `r-${id}`, itemId: id, celebrationId: "c-1", status: "CANCELLED", requestedAt: "2026-12-01T00:00:00Z", cancelledAt: "2026-12-02T00:00:00Z", cancelledFromStatus: "COMMITTED", cancellationReason: reason, units: 1, role: "SOLE", showName: false, ...over });
  const open = async (mine: readonly unknown[], over: Record<string, unknown> = {}): Promise<void> => {
    const { client } = fakeClient(handlers({ "GET /celebrations/public/ana-luis": () => ({ celebrationId: "c-1", slug: "ana-luis", content: { title: "Ana y Luis" } }), [`GET ${ITEMS}`]: () => listOf([gift("Olla")], over), "GET /gifts/celebrations/c-1/my-reservations": () => ({ items: mine }) }));
    renderApp(<GuestGiftsScreen slug="ana-luis" token={"T".repeat(43)} onNavigate={navigate} />, client);
    await screen.findByTestId("gift-Olla");
  };
  it("names the gift, several at once, and offers another only while the list is open", async () => {
    await open([cancelledBy("a", "HOST_CANCELLED", { removedGiftTitle: "Hamaca" })]);
    expect((await screen.findByTestId("gift-removed-by-host")).textContent).toBe("Quien organiza quitó «Hamaca» de la lista y tu reserva quedó cancelada. Si quieres, elige otro regalo.");
    cleanup();
    await open([cancelledBy("a", "HOST_CANCELLED", { removedGiftTitle: "Hamaca" }), cancelledBy("b", "HOST_CANCELLED", { removedGiftTitle: "Carpa" })], { closed: true });
    expect((await screen.findByTestId("gift-removed-by-host")).textContent).toBe("Quien organiza quitó estos regalos de la lista y tus reservas quedaron canceladas: «Hamaca», «Carpa».");
  });
  it("removed while the guest is reserving it: the row goes and the answer stays, with other gifts to choose and no «inténtalo de nuevo»", async () => {
    let items = [gift("Hamaca", { quantity: 2, groupGiftEnabled: true }), gift("Olla")];
    const { client } = fakeClient(handlers({ "GET /celebrations/public/ana-luis": () => ({ celebrationId: "c-1", slug: "ana-luis", content: { title: "Ana y Luis" } }), [`GET ${ITEMS}`]: () => listOf(items), "GET /gifts/celebrations/c-1/my-reservations": () => ({ items: [] }), [`POST ${ITEMS}/Hamaca/reservations`]: () => { items = items.slice(1); return new HttpFailure(409, { code: "GIFT_NOT_AVAILABLE" }); } }));
    renderApp(<GuestGiftsScreen slug="ana-luis" token={"T".repeat(43)} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("reserve-Hamaca"));
    fireEvent.click(screen.getByTestId("reserve-confirm"));
    await waitFor(() => expect(screen.queryByTestId("gift-Hamaca")).toBeNull());
    expect(screen.getByTestId("gift-taken").textContent).toMatch(/Ese regalo ya no está en la lista«Hamaca» salió de la lista/);
    expect(screen.getByTestId("alt-Olla")).toBeTruthy();
    expect(screen.queryByText(/Inténtalo de nuevo/)).toBeNull();
  });
  it("says nothing about a reservation the guest withdrew or the host only released", async () => {
    await open([cancelledBy("a", "GUEST_CANCELLED"), cancelledBy("b", "HOST_CANCELLED")]);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(screen.queryByTestId("gift-removed-by-host")).toBeNull();
  });
});

describe("B12 · 200 gifts", () => {
  /** jsdom has no layout: the stretches are placed one screen-and-a-bit apart, as the browser would. */
  it("mounts only the rows near the screen, asks the catalog only for them, and draws the others when they come near", async () => {
    const many = Array.from({ length: 200 }, (_unused, n) => gift(`g${n}`));
    let scrolled = 0;
    const height = vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(780);
    fireEvent(window, new Event("resize"));
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const chunks = [...document.querySelectorAll('[data-testid="rows-drawn"], [data-testid="rows-waiting"]')];
      const at = chunks.indexOf(this);
      const top = at === -1 ? 0 : at * 960 - scrolled;
      return { top, height: 960, bottom: top + 960, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    try {
      const { client, calls } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf(many) }));
      renderApp(<GiftsScreen celebrationId="c-1" onNavigate={navigate} />, client);
      await screen.findByTestId("gift-g0");
      const drawn = (): number => screen.getAllByTestId(/^gift-g\d+$/).length;
      expect(drawn()).toBeLessThanOrEqual(30);
      expect(screen.queryByTestId("gift-g199")).toBeNull();
      expect(calls.filter((call) => call.path.startsWith("/listings/listing-")).length).toBeLessThanOrEqual(30);
      scrolled = 19 * 960;
      fireEvent.scroll(document);
      await screen.findByTestId("gift-g199");
      expect(screen.queryByTestId("gift-g0")).toBeNull();
      expect(drawn()).toBeLessThanOrEqual(40);
    } finally { rect.mockRestore(); height.mockRestore(); fireEvent(window, new Event("resize")); }
  });
});

describe("in English too", () => {
  it("the catalog, the form and the detail have their words", async () => {
    const { client } = fakeClient(handlers({ [`GET ${ITEMS}`]: () => listOf([own("g"), gift("z")]) }));
    renderApp(<CatalogScreen celebrationId="c-1" onNavigate={navigate} />, client, HOST, "en-US");
    expect(await screen.findByText("Add something of mine")).toBeTruthy();
    cleanup();
    renderApp(<GiftDetailScreen celebrationId="c-1" giftId="g" onNavigate={navigate} />, client, HOST, "en-US");
    expect(await screen.findByLabelText("Remove from the list")).toBeTruthy();
    expect(screen.getByTestId("gift-price").textContent).toBe("No price");
  });
});
