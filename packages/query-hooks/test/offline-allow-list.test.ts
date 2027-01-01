import { describe, expect, it } from "vitest";
import { hasStoreLink, offlineRule, queryKeys, redact, type GiftItem } from "../src/index";

/** Synthetic data. Every field an answer can carry is filled with something that must not reach the phone. */
const PHONE = "+59170012345";
const EMAIL = "ana@example.invalid";
const TOKEN = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1In0.c2lnbmF0dXJlLXNpZ25hdHVyZQ";
const LINK = `https://invita.example.invalid/c/boda/rsvp/${TOKEN}`;
const FRESH = { updatedAt: "2026-12-25T10:00:00Z", lastEventAt: null, pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 };
const DIRTY = { email: EMAIL, phone: PHONE, token: TOKEN, link: LINK };

const CELEBRATION = {
  ...DIRTY, id: "c-1", slug: "ana-y-luis", ownerId: "u-1", organizationId: null, eventTypeCode: "WEDDING", status: "PUBLISHED", version: 3, defaultLocale: "es-BO", supportedLocales: ["es-BO"], timeZone: "America/La_Paz", currency: "BOB",
  content: { ...DIRTY, title: `Ana y Luis ${PHONE}`, eventDate: "2026-12-30T23:00:00.000Z", venueName: `Salón, escribe a ${EMAIL}`, story: LINK, hosts: { BRIDE: EMAIL } }, translations: { "en-US": DIRTY },
  settings: { giftReservationMode: "RESTRICTED", unregisteredRsvpMode: "RESTRICTED", extraCompanionMode: "RESTRICTED", externalGiftMode: "RESTRICTED", rsvpDeadline: null, partnerPriorityEnabled: false, settingsVersion: 1, effectiveFrom: "2026-10-17T00:00:00Z", ...DIRTY },
  templateId: null, collaborators: [{ userId: EMAIL, role: "VIEWER" }], publishedAt: null, createdAt: "2026-10-17T00:00:00Z", updatedAt: "2026-10-17T00:00:00Z", access: "MANAGE", localTimes: { eventDate: { date: "2026-12-30", time: "19:00", timeZone: "America/La_Paz", utcOffset: "-04:00" } }
};
const GUEST = { ...DIRTY, guestId: "g-1", celebrationId: "c-1", name: `Tía Rosa 700 12-345 ${EMAIL}`, locale: "es-BO", groupId: "gr-1", status: "CONFIRMED", allowedCompanions: 2, requestedCompanions: 0, approvedCompanions: 0, whatsappStatus: DIRTY };
const GIFT = { ...DIRTY, id: "i-1", listId: "l-1", celebrationId: "c-1", title: `Licuadora ${LINK}`, description: PHONE, price: { amountMinor: 1000, currency: "BOB" }, source: "EXTERNAL", status: "COMMITTED", version: 1, externalUrl: LINK, createdAt: "2026-10-17T00:00:00Z", reservedByName: "Tío Secreto", coordinatorName: "Tío Secreto", contributorNames: ["Tío Secreto"], viewer: DIRTY };

const KEPT: readonly (readonly [string, readonly unknown[], unknown])[] = [
  ["celebrations", queryKeys.celebration.all, { items: [CELEBRATION] }],
  ["celebration", queryKeys.celebration.detail("c-1"), CELEBRATION],
  ["guestCounts", queryKeys.celebration.guestCounts(["c-1"]), [{ celebrationId: "c-1", total: 4, ...DIRTY }]],
  ["giftCounts", queryKeys.celebration.giftCounts(["c-1"]), [{ celebrationId: "c-1", itemCount: 4, ...DIRTY }]],
  ["eventTypes", queryKeys.eventType.list("es-BO"), { items: [{ code: "WEDDING", locale: "es-BO", name: "Boda", description: null, hostRoles: [], enabledSections: [], requiredFieldsForPublish: [], compatibleTemplateTags: [], ...DIRTY }] }],
  ["guestSummary", queryKeys.guest.summary("c-1"), { celebrationId: "c-1", total: 4, confirmed: 1, declined: 1, pending: 2, companions: 0, openCompanionRequests: 0, freshness: FRESH, ...DIRTY }],
  ["guestList", queryKeys.guest.list("c-1", { limit: 50, offset: 0 }), { items: [GUEST], total: 1, limit: 50, offset: 0, freshness: FRESH, ...DIRTY }],
  ["guestGroups", queryKeys.guest.groups("c-1"), { items: [{ ...DIRTY, id: "gr-1", celebrationId: "c-1", name: `Familia Rojas ${PHONE}`, memberCount: 3 }] }],
  ["giftList", [...queryKeys.gift.list("c-1"), "host"], { items: [GIFT], partnerPriorityEnabled: true, leadContext: TOKEN, deliveryNotes: PHONE, ...DIRTY }],
  ["giftSettings", [...queryKeys.gift.list("c-1"), "settings"], { showRequesterToHost: true, showRequesterToGuests: false, version: 1, ...DIRTY }]
];

describe("carril A · what the phone may keep", () => {
  it.each(KEPT)("%s: is kept, without any phone, e-mail, link or token wherever the answer carried it", (name, key, data) => {
    const rule = offlineRule(key);
    expect(rule?.name).toBe(name);
    const text = JSON.stringify(rule?.sanitize(data));
    expect(text).not.toBe("null");
    for (const secret of [PHONE, PHONE.slice(4), "700 12-345", EMAIL, TOKEN, "example.invalid", "Tío Secreto"]) expect(text).not.toContain(secret);
    expect(text).not.toMatch(/eyJ|@|https?:/);
  });

  it("of a guest: only the name, the group and the answer have a value", () => {
    const rule = offlineRule(queryKeys.guest.list("c-1", { limit: 50, offset: 0 }));
    const { items } = rule?.sanitize({ items: [{ ...GUEST, name: "Tía Rosa" }], total: 1, limit: 50, offset: 0, freshness: FRESH }) as { items: Record<string, unknown>[] };
    expect(items[0]).toEqual({ guestId: "g-1", celebrationId: "c-1", name: "Tía Rosa", groupId: "gr-1", status: "CONFIRMED", email: null, phone: null, locale: null, allowedCompanions: 0, requestedCompanions: 0, approvedCompanions: 0 });
  });

  it.each([
    ["a search", queryKeys.guest.list("c-1", { limit: 50, offset: 0, search: PHONE })],
    ["a filter", queryKeys.guest.list("c-1", { limit: 50, offset: 0, status: "PENDING" })],
    ["a guest's detail", queryKeys.guest.detail("c-1", "g-1")],
    ["a guest's link", queryKeys.guest.linkStatus("c-1", "g-1")],
    ["who reserved", [...queryKeys.gift.list("c-1"), "reservations", "COMMITTED"]],
    ["a guest's own view of the gifts", [...queryKeys.gift.list("c-1"), "guest"]],
    ["the e-mail status", queryKeys.guest.emailStatus("c-1")],
    ["the archived list", queryKeys.celebration.archived],
    ["a public page", queryKeys.celebration.public("ana")],
    ["the account", queryKeys.identity.me],
    ["a query nobody listed", ["something-new"]]
  ])("does not keep %s", (_name, key) => { expect(offlineRule(key as readonly unknown[])).toBeNull(); });

  it("a group keeps its name, and a gift without a price does not become one of 0", () => {
    expect(offlineRule(queryKeys.guest.groups("c-1"))?.sanitize({ items: [{ id: "gr-1", celebrationId: "c-1", name: "Familia Rojas", memberCount: 3 }] })).toEqual({ items: [{ id: "gr-1", celebrationId: "c-1", name: "Familia Rojas", memberCount: 3 }] });
    const { items } = offlineRule([...queryKeys.gift.list("c-1"), "host"])?.sanitize({ items: [{ ...GIFT, priceKnown: false }, GIFT] }) as { items: Record<string, unknown>[] };
    expect(items.map((item) => item["priceKnown"])).toEqual([false, undefined]);
  });

  it("a gift keeps that it came from a shop, never the link", () => {
    const sanitized = offlineRule([...queryKeys.gift.list("c-1"), "host"])?.sanitize({ items: [GIFT, { ...GIFT, externalUrl: null }] }) as { items: GiftItem[] };
    expect(sanitized.items.map(hasStoreLink)).toEqual([true, false]);
    // The copy is cleaned again when the app opens: nothing is lost the second time.
    expect(offlineRule([...queryKeys.gift.list("c-1"), "host"])?.sanitize(sanitized)).toEqual(sanitized);
    expect(JSON.stringify(sanitized)).not.toMatch(/https?:|externalUrl/);
  });

  it("a gift keeps the price of today that the list was showing", () => {
    const { items } = offlineRule([...queryKeys.gift.list("c-1"), "host"])?.sanitize({ items: [{ ...GIFT, currentPrice: { amountMinor: 900, currency: "BOB", note: PHONE } }, { ...GIFT, currentPrice: null }] }) as { items: Record<string, unknown>[] };
    expect(items.map((item) => item["currentPrice"])).toEqual([{ amountMinor: 900, currency: "BOB" }, undefined]);
  });

  it("a phone in a field for codes is not copied", () => {
    const { items } = offlineRule(queryKeys.guest.list("c-1", { limit: 1, offset: 0 }))?.sanitize({ items: [{ ...GUEST, groupId: PHONE }], total: 1, limit: 1, offset: 0, freshness: FRESH }) as { items: { groupId: unknown }[] };
    expect(items[0]?.groupId).toBeNull();
  });

  it("an answer with another shape is not kept", () => {
    expect(offlineRule(queryKeys.guest.list("c-1", { limit: 50 }))?.sanitize({ items: [{ nombre: "x" }], total: 1 })).toBeNull();
    expect(offlineRule(queryKeys.celebration.all)?.sanitize("roto")).toBeNull();
  });

  it("redact leaves ordinary names and titles as they are", () => {
    for (const value of ["María-José O'Connor", "Juego de 24 vasos", "Boda 2026", "Mesa 12", "Olla de 5,5 L", "Fiesta @ Casa"]) expect(redact(value)).toBe(value);
  });

  it.each(["7001/2345", "700,12345", "7001_2345", "7001|2345", "7001:2345", "7 0 0 1 2 3 4 5", "700 - 12 - 345", "70:01:23:45", "+591 12-12-2026", "591 700/12/345", "70-01-2345", "12-13-2026", "012-12-2026", "12-12-20261", "ana @ gmail.com", "ana@ gmail.com", "ana @gmail.com"])("redact hides «%s» written inside a name", (contact) => {
    expect(redact(`Ana ${contact}`)).toBe("Ana •••");
  });

  it("redact keeps a short number before a phone that starts with «+», and hides a number split by it", () => {
    expect(redact("Mesa 12 +591 70012345")).toBe("Mesa 12 •••");
    expect(redact("Ana 7001 + 2345")).toBe("Ana •••");
    expect(redact("Ana 70012345 +591 70054321")).toBe("Ana •••");
  });

  it.each(["Boda 12-12-2026", "Boda 12.12.2026", "Boda 4/1/2027", "Boda 2026-12-12", "Boda 12/12/2026 19:30", "Del 12/12/2026 - 13/12/2026", "Brindis 19:00 - 23:00", "boda-ana-12-12-2026"])("redact keeps the date or the hour of «%s»", (title) => { expect(redact(title)).toBe(title); });
});
