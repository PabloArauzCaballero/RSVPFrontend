import { LIBRARY, caseVariables, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createContractMock, MOCK_CELEBRATION_ID, seedDemo } from "@rsvp/testing/contract-mock";
import { serveContractMock } from "@rsvp/testing/contract-server";
import { withVisualFixtures } from "../visual-fixtures";

/**
 * C2b · the contract mock with a big celebration: GUESTS guests (200) with real-looking names in no particular order, as the service lists them, and
 * GIFTS gifts (100), six of every ten from the partners' catalogue. For `medir-dibujos.mjs`, `medir-escalones.mjs` and `e2e/anfitrion-practico-2.spec.ts`; every person is invented.
 */
const GUESTS = Number(process.env["GUESTS"] ?? 200);
const GIFTS = Number(process.env["GIFTS"] ?? 100);
const FIRST = ["María José", "Álvaro", "Óscar", "Ñusta", "Beatriz", "Ximena", "Hernán", "Marta", "Édgar", "Lucía", "Tomás", "Camila", "Íñigo", "Rosario", "Zulma", "Andrés", "Yola", "Germán", "Úrsula", "Pablo"];
const LAST = ["Quispe", "Mamani", "Peñaranda", "Núñez", "Arce", "Zárate", "Ibáñez", "Choque", "Rocabado", "Velásquez", "Gutiérrez"];
const uuid = (n: number): string => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;
const mock = withVisualFixtures(createContractMock({ whatsapp: { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink }, webOrigin: "https://done.example" }));
seedDemo(mock);
// Nothing on its way: with pending changes the app reads again every 2 s and that would be counted too.
mock.state.pendingEvents = 0;
mock.state.stale = false;
const seeded = mock.listGuests().length;
for (let n = seeded; n < GUESTS; n += 1) mock.addGuest({ id: uuid(20_000 + n), name: `${FIRST[(n * 7) % FIRST.length]} ${LAST[(n * 3) % LAST.length]} ${LAST[(n * 5 + 1) % LAST.length]}`, phone: `+5917${String(1_000_000 + n)}`, status: (["PENDING", "CONFIRMED", "DECLINED", "CONFIRMED"] as const)[n % 4] ?? "PENDING" });

// Families whose names only differ at the end: what a narrow picker cuts.
for (const [index, name] of ["Familia Quispe", "Familia Quiroga Peñaranda", "Familia Quisbert"].entries()) {
  const id = uuid(30_000 + index);
  const memberIds = mock.listGuests().slice(80 + index * 3, 83 + index * 3).map((guest) => { guest.groupId = id; return guest.id; });
  mock.state.groups.set(id, { id, name, memberIds } as never);
}

const gifts = Array.from({ length: GIFTS }, (_unused, n) => ({
  id: uuid(n + 1), listId: "l-1", celebrationId: MOCK_CELEBRATION_ID, title: `Regalo ${n + 1}: juego de ${["ollas", "sábanas", "copas", "toallas"][n % 4]}`, price: { amountMinor: 10_000 + n * 750, currency: "BOB" },
  source: n % 10 < 6 ? "CATALOGED" : "EXTERNAL", status: n % 7 === 0 ? "COMMITTED" : "AVAILABLE", version: 0, createdAt: "2026-11-04T15:00:00.000Z", ...(n % 10 < 6 ? { productListingId: uuid(5000 + n), providerId: "p-1" } : {})
}));
const ok = (body: unknown) => ({ status: 200, headers: { "content-type": "application/json" }, body });
const PIXEL = "https://done.example/photo.png";
const big: typeof mock = {
  ...mock,
  handle: (request) => {
    const path = request.path.split("?")[0] ?? "";
    if (request.method === "GET" && /^\/gifts\/celebrations\/[^/]+\/items$/.test(path)) return ok({ items: gifts, partnerPriorityEnabled: true });
    const asked = new URL(request.path, "http://mock").searchParams.get("ids")?.split(",");
    if (request.method === "GET" && path === "/listings/gift-catalog" && asked) return ok({ items: asked.map((listingId) => ({ listingId, title: "Producto", photo: { thumb: PIXEL, card: PIXEL, altText: null }, price: { amountMinor: 10_000, currency: "BOB" }, stock: "AVAILABLE", variants: [], provider: { name: "Foto Altiplano", slug: "foto-altiplano", verified: true }, deliversToCity: true, leadTimeDays: 2, shippingCostMinor: 0, destinations: [], featured: false, category: "TABLEWARE", giftIdeas: [] })), total: asked.length, nextCursor: null });
    const listing = /^\/listings\/(0000[^/]+)$/.exec(path);
    if (request.method === "GET" && listing) return ok({ id: listing[1], providerId: "p-1", type: "PRODUCT", category: "TABLEWARE", city: "La Paz", title: "Producto", published: true, imageUrl: PIXEL });
    return mock.handle(request);
  }
};
await serveContractMock(big, Number(process.env["MOCK_PORT"] ?? 28500));
console.log(`big mock on ${process.env["MOCK_PORT"] ?? 28500}: ${mock.listGuests().length} guests, ${gifts.length} gifts`);
