import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import type { AdminGiftIdea, OwnCategory, ProviderCategory } from "@rsvp/query-hooks/admin";
import { CategoriesScreen, strandedOffers } from "../src/admin/catalog";
import { GiftIdeasScreen } from "../src/admin/gift-ideas";
import { EMPTY_IDEA, ideaBody, ideaDraftOf, ideaPatch, ideaProblems } from "../src/admin/gift-idea-form";
import { ADMIN, fakeClient, HOST, HttpFailure, renderApp, WEDDING, QUINCE, type Handler } from "./support";

/** Carril D (D-11): gift ideas, the type of a category and the «Otro» queue, against the shapes of provider-catalog 3.30.0 and gift-list 1.30.0. */
const navigate = vi.fn();
const idea = (over: Partial<AdminGiftIdea> = {}): AdminGiftIdea => ({ code: "CAKE", names: { "es-BO": "Torta", "en-US": "Cake" }, categories: ["PASTRY"], eventTypes: ["WEDDING"], priceHintMinor: null, sortOrder: 10, active: true, version: 3, products: 2, updatedAt: "2026-12-25T10:00:00Z", updatedBy: null, ...over });
const category = (code: string, name: string, listingType: ProviderCategory["listingType"], over: Partial<ProviderCategory> = {}): ProviderCategory => ({ code, names: { "es-BO": name }, active: true, listingType: listingType ?? null, use: { products: 0, services: 0, publishedProducts: 0, publishedServices: 0 }, ...over });
const own = (over: Partial<OwnCategory> = {}): OwnCategory => ({ key: "jardineria", label: "Jardinería", celebrations: 3, gifts: 4, status: "PENDING", giftIdeaCode: null, decidedAt: null, ...over });
const base = (extra: Record<string, Handler> = {}): Record<string, Handler> => ({
  "GET /providers/admin/gift-ideas": () => ({ items: [idea(), idea({ code: "BOOK", names: { "es-BO": "Libro" }, eventTypes: [], active: false, products: 0, version: 1 })] }),
  "GET /gifts/admin/own-categories": () => ({ items: [own(), own({ key: "mascota", label: "Mascota", celebrations: 2, gifts: 2 })], total: 2, withheld: 1 }),
  "GET /providers/admin/categories": () => ({ items: [category("PASTRY", "Pastelería", "PRODUCT"), category("CRAFTS", "Artesanías", null), category("CATERING", "Catering", "SERVICE")] }),
  "GET /celebrations/event-types": () => ({ items: [WEDDING, QUINCE] }), ...extra
});
const show = (extra: Record<string, Handler> = {}, claims = ADMIN) => { const fake = fakeClient(base(extra)); renderApp(<GiftIdeasScreen onNavigate={navigate} />, fake.client, claims); return fake; };
const type = (label: string | RegExp, value: string): void => { fireEvent.change(screen.getByLabelText(label), { target: { value } }); };
const text = (testID: string): string => screen.getByTestId(testID).textContent ?? "";

describe("carril D · gift ideas", () => {
  it("only an administrator sees them, and nobody else asks the server", async () => {
    const { calls } = show({}, HOST);
    expect(await screen.findByText(/Acceso denegado/)).toBeTruthy();
    expect(calls.filter((call) => call.path.includes("admin"))).toEqual([]);
  });

  it("lists every idea in the server's order, with where it is suggested, who uses it and what it lacks", async () => {
    show();
    const cake = await screen.findByRole("button", { name: "Editar Torta" });
    expect(cake.textContent).toContain("2 productos · 1 evento");
    const book = screen.getByRole("button", { name: "Editar Libro" });
    expect(book.textContent).toContain("0 productos · Todos los eventos · Sin nombre en inglés");
    expect(book.textContent).toContain("Inactivo");
  });

  it("creates one with only the Spanish name; a category of services is not offered", async () => {
    const { calls } = show({ "POST /providers/admin/gift-ideas": () => idea({ code: "VIAJE" }) });
    await screen.findByRole("button", { name: "Editar Torta" });
    fireEvent.click(screen.getByTestId("new-idea"));
    fireEvent.click(await screen.findByTestId("save-idea"));
    expect(await screen.findByText("Escribe el nombre en español.")).toBeTruthy();
    expect(text("idea-check")).toContain("Revisa los campos marcados");
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    type("Nombre en español", " Viaje ");
    expect(await screen.findByTestId("idea-categories-CRAFTS")).toBeTruthy();
    expect(screen.queryByTestId("idea-categories-CATERING")).toBeNull();
    fireEvent.click(screen.getByTestId("idea-events-WEDDING"));
    fireEvent.click(screen.getByTestId("save-idea")); fireEvent.click(screen.getByTestId("save-idea"));
    expect(await screen.findByText("Guardado.")).toBeTruthy();
    const posts = calls.filter((call) => call.method === "POST");
    expect(posts.map((call) => call.body)).toEqual([{ names: { "es-BO": "Viaje" }, categories: [], eventTypes: ["WEDDING"], priceHintMinor: null, active: true }]);
  });

  it("edits only what changed, with the version read; deactivating says that nobody loses it", async () => {
    const { calls } = show({ "PATCH /providers/admin/gift-ideas/CAKE": () => idea({ version: 4, active: false }) });
    fireEvent.click(await screen.findByRole("button", { name: "Editar Torta" }));
    expect(screen.queryByTestId("idea-inactive-note")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Inactivo" }));
    expect(text("idea-inactive-note")).toContain("la conservan");
    type(/Precio de referencia/, "99,50");
    fireEvent.click(screen.getByTestId("save-idea"));
    expect(await screen.findByText("Guardado.")).toBeTruthy();
    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch?.body).toEqual({ priceHintMinor: 9950, active: false });
    expect(patch?.headers.get("if-match")).toBe('"3"');
  });

  it("says which idea has the name and which category cannot go, and keeps what was written", async () => {
    let answer = new HttpFailure(409, { code: "GIFT_IDEA_NAME_TAKEN", details: { code: "BOOK" } });
    show({ "PATCH /providers/admin/gift-ideas/CAKE": () => answer });
    fireEvent.click(await screen.findByRole("button", { name: "Editar Torta" }));
    await screen.findByTestId("idea-categories-PASTRY");
    type("Nombre en español", "Libro");
    fireEvent.click(screen.getByTestId("save-idea"));
    expect((await screen.findByTestId("idea-name-taken")).textContent).toContain("«Libro», pero está inactiva");
    answer = new HttpFailure(409, { code: "GIFT_IDEA_CATEGORY_IN_USE", details: { categories: [{ category: "PASTRY", products: 2, published: 1 }] } });
    fireEvent.click(screen.getByTestId("idea-categories-PASTRY"));
    fireEvent.click(screen.getByTestId("save-idea"));
    expect((await screen.findByTestId("idea-category-in-use")).textContent).toContain("«Pastelería»: 2 productos usan esta idea");
    expect((screen.getByLabelText("Nombre en español") as HTMLInputElement).value).toBe("Libro");
  });

  it("somebody else saved first: their change arrives, mine stays, and the next save carries the new version", async () => {
    let stored = idea();
    const { calls } = show({
      "GET /providers/admin/gift-ideas": () => ({ items: [stored] }),
      "PATCH /providers/admin/gift-ideas/CAKE": (call) => { if (call.headers.get("if-match") === '"3"') { stored = idea({ version: 4, sortOrder: 70 }); return new HttpFailure(409, { code: "VERSION_CONFLICT" }); } return stored; }
    });
    fireEvent.click(await screen.findByRole("button", { name: "Editar Torta" }));
    type("Nombre en inglés", "Party cake");
    fireEvent.click(screen.getByTestId("save-idea"));
    expect((await screen.findByTestId("idea-conflict")).textContent).toContain("conservamos lo que escribiste");
    await waitFor(() => expect((screen.getByTestId("idea-order") as HTMLInputElement).value).toBe("70"));
    expect((screen.getByLabelText("Nombre en inglés") as HTMLInputElement).value).toBe("Party cake");
    fireEvent.click(screen.getByTestId("save-idea"));
    expect(await screen.findByText("Guardado.")).toBeTruthy();
    const last = calls.filter((call) => call.method === "PATCH").at(-1);
    expect([last?.headers.get("if-match"), last?.body]).toEqual(['"4"', { names: { "es-BO": "Torta", "en-US": "Party cake" } }]);
  });

  it("form rules: names, price above zero, order; a patch with nothing to say is null", () => {
    expect(ideaProblems(EMPTY_IDEA)).toEqual({ names: "nameRequired" });
    expect(ideaProblems({ ...EMPTY_IDEA, names: { "es-BO": "¿¡" } })).toEqual({ names: "nameRequired" });
    expect(ideaProblems({ ...EMPTY_IDEA, names: { "es-BO": "x".repeat(81) }, price: "0", order: "0" })).toEqual({ names: "nameTooLong", price: true, order: true });
    const draft = ideaDraftOf(idea({ categories: ["A1", "B1"] }));
    expect(ideaPatch(draft, { ...draft, categories: ["B1", "A1"] })).toBeNull();
    expect(ideaBody({ ...EMPTY_IDEA, names: { "es-BO": "A" }, order: "" })).not.toHaveProperty("sortOrder");
  });
});

describe("carril D · what hosts write with «Otro»", () => {
  const openQueue = async (): Promise<void> => { fireEvent.click(await screen.findByRole("radio", { name: "Escritas por anfitriones (2)" })); await screen.findByTestId("own-jardineria"); };

  it("one touch turns a text into an idea and links it; the next step is to complete it", async () => {
    const ideas = [idea()];
    const { calls } = show({
      "GET /providers/admin/gift-ideas": () => ({ items: [...ideas] }),
      "POST /providers/admin/gift-ideas": () => { const made = idea({ code: "JARDINERIA", names: { "es-BO": "Jardinería" }, categories: [], eventTypes: [], version: 1, products: 0 }); ideas.push(made); return made; },
      "POST /gifts/admin/own-categories/decisions": () => own({ status: "CONVERTED", giftIdeaCode: "JARDINERIA" })
    });
    await openQueue();
    expect(text("own-jardineria")).toContain("En 3 celebraciones");
    expect(text("queue-withheld")).toContain("1 texto no se muestra");
    fireEvent.click(screen.getByTestId("convert-jardineria")); fireEvent.click(screen.getByTestId("convert-jardineria"));
    expect((await screen.findByTestId("queue-outcome")).textContent).toContain("«Jardinería» ya es una idea");
    expect(calls.filter((call) => call.method === "POST").map((call) => call.body)).toEqual([{ names: { "es-BO": "Jardinería" } }, { key: "jardineria", decision: "CONVERTED", giftIdeaCode: "JARDINERIA" }]);
    fireEvent.click(screen.getByTestId("queue-complete"));
    expect(((await screen.findByLabelText("Nombre en español")) as HTMLInputElement).value).toBe("Jardinería");
    // After saving, the next touch in the queue shows its own answer, not the «Guardado» of before.
    fireEvent.click(screen.getByTestId("save-idea"));
    expect(await screen.findByTestId("idea-saved")).toBeTruthy();
    fireEvent.click(screen.getByTestId("dismiss-mascota"));
    expect((await screen.findByTestId("queue-outcome")).textContent).toContain("Descartaste «Mascota»");
    expect(screen.queryByTestId("idea-saved")).toBeNull();
  });

  it("if only the second step failed, trying again links the idea that is already there instead of making another", async () => {
    let made = false; let down = true;
    const { calls } = show({
      "POST /providers/admin/gift-ideas": () => { if (made) return new HttpFailure(409, { code: "GIFT_IDEA_NAME_TAKEN", details: { code: "JARDINERIA" } }); made = true; return idea({ code: "JARDINERIA" }); },
      "POST /gifts/admin/own-categories/decisions": () => (down ? new HttpFailure(503) : own({ status: "CONVERTED" }))
    });
    await openQueue();
    fireEvent.click(screen.getByTestId("convert-jardineria"));
    expect(await screen.findByText(/no está disponible por ahora/)).toBeTruthy();
    inBar("queue-error");
    expect(screen.queryByTestId("queue-outcome")).toBeNull();
    down = false;
    await waitFor(() => expect(screen.getByTestId("convert-jardineria").getAttribute("aria-disabled")).not.toBe("true"));
    fireEvent.click(screen.getByTestId("convert-jardineria"));
    expect((await screen.findByTestId("queue-outcome")).textContent).toContain("Ya había una idea llamada");
    expect(calls.filter((call) => call.path.endsWith("/decisions")).at(-1)?.body).toEqual({ key: "jardineria", decision: "CONVERTED", giftIdeaCode: "JARDINERIA" });
  });

  /** The part of the frame that never scrolls away: the fixed bar of a phone (the width of these tests). */
  const inBar = (testID: string): void => { expect(screen.getByTestId("screen-sticky-actions").contains(screen.getByTestId(testID))).toBe(true); };

  it("an idea with that name that somebody deactivated: nothing is converted behind anybody's back, it says so and one touch turns it on and uses it", async () => {
    let active = false; let waiting = [own({ key: "bicicletas", label: "Bicicletas" })];
    const { calls } = show({
      "GET /providers/admin/gift-ideas": () => ({ items: [idea({ code: "BICICLETAS", names: { "es-BO": "Bicicletas" }, active, version: 7 })] }),
      "GET /gifts/admin/own-categories": () => ({ items: waiting, total: waiting.length, withheld: 0 }),
      "POST /providers/admin/gift-ideas": () => new HttpFailure(409, { code: "GIFT_IDEA_NAME_TAKEN", details: { code: "BICICLETAS" } }),
      "PATCH /providers/admin/gift-ideas/BICICLETAS": () => { active = true; return idea({ code: "BICICLETAS", version: 8 }); },
      "POST /gifts/admin/own-categories/decisions": () => { if (!active) return new HttpFailure(409, { code: "GIFT_IDEA_INACTIVE" }); waiting = []; return own({ status: "CONVERTED" }); }
    });
    fireEvent.click(await screen.findByRole("radio", { name: "Escritas por anfitriones (1)" }));
    fireEvent.click(await screen.findByTestId("convert-bicicletas"));
    expect((await screen.findByTestId("queue-outcome")).textContent).toContain("está inactiva y nadie la ve");
    inBar("queue-outcome");
    expect(screen.getByTestId("own-bicicletas")).toBeTruthy();
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
    await waitFor(() => expect(screen.getByTestId("queue-activate").getAttribute("aria-disabled")).not.toBe("true"));
    fireEvent.click(screen.getByTestId("queue-activate"));
    await waitFor(() => expect(text("queue-outcome")).toContain("«Bicicletas» está activa otra vez"));
    const patch = calls.find((call) => call.method === "PATCH");
    expect([patch?.body, patch?.headers.get("if-match")]).toEqual([{ active: true }, '"7"']);
    await waitFor(() => expect(screen.queryByTestId("own-bicicletas")).toBeNull());
  });

  it("dismiss and undo", async () => {
    const { calls } = show({ "POST /gifts/admin/own-categories/decisions": () => own() });
    await openQueue();
    fireEvent.click(screen.getByTestId("dismiss-mascota"));
    await screen.findByTestId("queue-undo"); inBar("queue-undo");
    fireEvent.click(screen.getByTestId("queue-undo"));
    await waitFor(() => expect(screen.queryByTestId("queue-outcome")).toBeNull());
    expect(calls.filter((call) => call.method === "POST").map((call) => call.body)).toEqual([{ key: "mascota", decision: "DISMISSED" }, { key: "mascota", decision: "REOPENED" }]);
  });

  it("nothing to review, and a queue that cannot be read, leave the ideas usable", async () => {
    show({ "GET /gifts/admin/own-categories": () => new HttpFailure(503) });
    expect(await screen.findByRole("button", { name: "Editar Torta" })).toBeTruthy();
    fireEvent.click(screen.getByTestId("view-queue"));
    expect(await screen.findByTestId("admin-retry")).toBeTruthy();
  });

  it("no serious accessibility problem in the list, the queue or the editor", async () => {
    show();
    const check = async (): Promise<void> => { const { violations } = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } }); expect(violations.filter((v) => v.impact === "critical" || v.impact === "serious").map((v) => v.id)).toEqual([]); };
    await screen.findByRole("button", { name: "Editar Torta" }); await check();
    await openQueue(); await check();
    fireEvent.click(screen.getByTestId("new-idea")); await screen.findByTestId("save-idea"); await check();
  });
});

describe("carril D · what a category takes", () => {
  const crafts = category("CRAFTS", "Artesanías", null, { use: { products: 3, services: 1, publishedProducts: 2, publishedServices: 0 } });

  it("says how many offers a change would strand and does not let it be saved; the other choices are", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/categories": () => ({ items: [crafts] }), "PUT /providers/admin/categories/CRAFTS": () => crafts });
    renderApp(<CategoriesScreen onNavigate={navigate} />, client, ADMIN);
    const row = await screen.findByRole("button", { name: "Editar Artesanías" });
    expect(row.textContent).toContain("Productos y servicios · CRAFTS");
    fireEvent.click(row);
    fireEvent.click(screen.getByTestId("category-type-SERVICE"));
    expect(text("category-type-blocked")).toBe("No puede quedar solo para servicios: tiene 3 productos. Muévelos a otra categoría primero. 2 están publicados.");
    fireEvent.click(screen.getByTestId("save-category"));
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    fireEvent.click(screen.getByTestId("category-type-PRODUCT"));
    expect(text("category-type-blocked")).toContain("tiene 1 servicio. Muévelo a otra categoría primero. Ninguno está publicado.");
    fireEvent.click(screen.getByTestId("category-type-BOTH"));
    expect(screen.queryByTestId("category-type-blocked")).toBeNull();
    fireEvent.click(screen.getByTestId("save-category"));
    expect(await screen.findByText("Guardado.")).toBeTruthy();
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ names: { "es-BO": "Artesanías" }, active: true, listingType: null });
  });

  it("an offer that arrived meanwhile: the server's refusal is explained", async () => {
    const { client } = fakeClient({ "GET /providers/admin/categories": () => ({ items: [category("X1", "Nueva", null)] }), "PUT /providers/admin/categories/X1": () => new HttpFailure(409, { code: "CATEGORY_TYPE_IN_USE" }) });
    renderApp(<CategoriesScreen onNavigate={navigate} />, client, ADMIN);
    fireEvent.click(await screen.findByRole("button", { name: "Editar Nueva" }));
    fireEvent.click(screen.getByTestId("category-type-SERVICE"));
    fireEvent.click(screen.getByTestId("save-category"));
    expect(await within(screen.getByRole("dialog")).findByText(/tiene ofertas del otro tipo/)).toBeTruthy();
  });

  it("a backend from before 3.30.0 does not say the type: it is neither shown nor sent", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/categories": () => ({ items: [{ code: "OLD", names: { "es-BO": "Vieja" }, active: true }] }), "PUT /providers/admin/categories/OLD": (call) => call.body });
    renderApp(<CategoriesScreen onNavigate={navigate} />, client, ADMIN);
    fireEvent.click(await screen.findByRole("button", { name: "Editar Vieja" }));
    expect(screen.queryByTestId("category-type-BOTH")).toBeNull();
    fireEvent.click(screen.getByTestId("save-category"));
    await screen.findByText("Guardado.");
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ names: { "es-BO": "Vieja" }, active: true });
  });

  it("strandedOffers", () => { expect(strandedOffers(null, crafts.use)).toBeNull(); expect(strandedOffers("PRODUCT", undefined)).toBeNull(); expect(strandedOffers("SERVICE", crafts.use)).toEqual({ kind: "products", count: 3, published: 2 }); });
});
