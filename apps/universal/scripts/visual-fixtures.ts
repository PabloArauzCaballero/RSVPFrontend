import { MOCK_CELEBRATION_ID } from "@rsvp/testing/contract-mock";

/**
 * Sample answers for the endpoints the contract mock does not serve yet (provider portal, admin, gifts, templates),
 * shaped like the published contracts. Only for the visual gate: never the real backend, never shipped.
 */
type Reply = { readonly status: number; readonly headers?: Readonly<Record<string, string>>; readonly body?: unknown };
type Request = { readonly method: string; readonly path: string };
const ok = (body: unknown): Reply => ({ status: 200, headers: { "content-type": "application/json" }, body });
const P = "p-1";
/** Listing ids are UUIDs in the contract (partner links are built from them and reject anything else). */
const L1 = "11111111-1111-4111-8111-111111111111";
const L2 = "22222222-2222-4222-8222-222222222222";
const NOW = "2026-11-04T15:00:00.000Z";

const provider = { id: P, slug: "foto-altiplano", name: "Foto Altiplano", status: "VERIFIED", plan: "FREE", currency: "BOB", timeZone: "America/La_Paz", version: 3, leadConfig: { mode: "REDIRECT" } };
const listings = [
  { id: L1, providerId: P, type: "SERVICE", category: "FOTOGRAFIA", city: "La Paz", title: "Cobertura de boda", published: true, priceFromMinor: 450000 },
  { id: L2, providerId: P, type: "PRODUCT", category: "BOOKS_STATIONERY", city: "La Paz", title: "Álbum de 40 páginas", published: false, priceFromMinor: 90000, version: 4, completeness: "INCOMPLETE", missing: ["PHOTO", "COVERAGE"] }
];
/** R2 · a product sheet (provider-catalog 3.5.0): two versions, one ready photo and one still processing, coverage still missing. */
/**
 * A picture drawn in the mock itself, never fetched from the internet. Base64 on purpose: react-native-web encodes the part after
 * `data:image/svg+xml;utf8,` again, so an already encoded SVG broke and the app drew the provider's initial instead of its cover
 * (the «Destacados» card came out as «F», V100).
 */
const picture = (svg: string): string => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const pastel = (fill: string): string => picture(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="${fill}"/><rect x="150" y="70" width="180" height="180" rx="12" fill="#ffffff"/></svg>`);
/** The featured provider's cover: a drawn landscape (sky, sun, snowy peaks, a field) so the reference shows a card with a photo, not a placeholder. */
const landscape = picture(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FB8DE"/><stop offset="1" stop-color="#E8D8C3"/></linearGradient></defs><rect width="480" height="320" fill="url(#s)"/><circle cx="372" cy="86" r="30" fill="#F6E7B0"/><path d="M0 250 L120 120 L190 190 L280 80 L400 210 L480 160 L480 320 L0 320 Z" fill="#5F6F7A"/><path d="M95 147 L120 120 L146 148 L130 142 L120 152 L108 142 Z M256 108 L280 80 L305 110 L290 104 L280 116 L268 104 Z" fill="#F4F6F8"/><path d="M0 270 Q120 240 240 262 T480 250 L480 320 L0 320 Z" fill="#7C9A6A"/></svg>`);
const readyPhoto = { id: "33333333-3333-4333-8333-333333333333", listingId: L2, variantId: null, status: "READY", rejectReason: null, contentType: "image/jpeg", altText: "Álbum abierto sobre una mesa", position: 0, createdAt: NOW, updatedAt: NOW,
  renditions: { thumb: { url: pastel("#E9E1D3"), width: 160, height: 107 }, card: { url: pastel("#E9E1D3"), width: 480, height: 320 }, full: { url: pastel("#E9E1D3"), width: 1280, height: 853 } } };
const sheet = {
  ...listings[1], titles: { "es-BO": "Álbum de 40 páginas" }, descriptions: { "es-BO": "Álbum de fotos con tapa de cuero, 40 páginas de cartulina, 30 × 30 cm." }, disclaimer: "", featured: false, destinations: ["WHATSAPP"], adminHiddenReason: null,
  priceMinor: 90000, currency: "BOB", stock: "AVAILABLE", giftIdeas: ["BOOK"], details: { dimensions: "30 × 30 cm" }, whatsappTemplate: null,
  variants: [{ id: "44444444-4444-4444-8444-444444444441", label: "Tapa negra", priceMinor: 90000, stock: "AVAILABLE", sku: null, position: 0, isDefault: true }, { id: "44444444-4444-4444-8444-444444444442", label: "Tapa con nombre grabado", priceMinor: 120000, stock: "MADE_TO_ORDER", sku: null, position: 1, isDefault: false }],
  delivery: { coverageCities: [], leadTimeDays: 5, shippingCostMinor: 0, pickupAvailable: true, conditions: {} },
  photos: [readyPhoto, { ...readyPhoto, id: "33333333-3333-4333-8333-333333333334", status: "PROCESSING", altText: null, position: 1, renditions: null }],
  imageUrl: undefined
};
const giftIdeas = [
  { code: "BOOK", name: "Libro o álbum", names: { "es-BO": "Libro o álbum", "en-US": "Book or album" }, categories: ["BOOKS_STATIONERY"], eventTypes: ["BAUTIZO", "ANNIVERSARY", "BIRTHDAY", "CORPORATE"], priceHintMinor: null },
  { code: "CORPORATE_KIT", name: "Kit corporativo de marca", names: { "es-BO": "Kit corporativo de marca", "en-US": "Branded corporate kit" }, categories: ["PERSONALIZED", "BOOKS_STATIONERY"], eventTypes: ["CORPORATE"], priceHintMinor: null }
];
const geo = { country: "BO", source: "visual", items: [
  { slug: "la-paz", name: "La Paz", department: "La Paz", departmentCode: "LP", capital: true },
  { slug: "el-alto", name: "El Alto", department: "La Paz", departmentCode: "LP", capital: false },
  { slug: "cochabamba", name: "Cochabamba", department: "Cochabamba", departmentCode: "CB", capital: true },
  { slug: "santa-cruz", name: "Santa Cruz de la Sierra", department: "Santa Cruz", departmentCode: "SC", capital: true }
] };
/**
 * GET /providers/categories: a sample of the catalog's categories (provider-catalog migration M-1 adds the product ones).
 * `listingType: null` is a category both offer types use. Like the service, `type` keeps that type plus the shared ones.
 */
const categories = [
  { code: "FOTOGRAFIA", slug: "fotografia", names: { "es-BO": "Fotografía", "en-US": "Photography" }, listingType: "SERVICE" },
  { code: "CATERING", slug: "catering", names: { "es-BO": "Catering", "en-US": "Catering" }, listingType: "SERVICE" },
  { code: "DECORATION", slug: "decoration", names: { "es-BO": "Decoración", "en-US": "Decoration" }, listingType: null },
  { code: "TABLEWARE", slug: "tableware", names: { "es-BO": "Vajilla y cristalería", "en-US": "Tableware and glassware" }, listingType: "PRODUCT" },
  { code: "SMALL_APPLIANCES", slug: "small-appliances", names: { "es-BO": "Electrodomésticos", "en-US": "Home appliances" }, listingType: "PRODUCT" },
  { code: "BOOKS_STATIONERY", slug: "books-stationery", names: { "es-BO": "Libros y papelería", "en-US": "Books and stationery" }, listingType: "PRODUCT" }
] as const;
const query = (path: string): URLSearchParams => new URLSearchParams(path.split("?")[1] ?? "");
/**
 * With `view=host` or `view=marketplace` the catalogue answers only the categories that have providers, each with its 1-based `order` for the event
 * type and its `count` (both required there, `HostProviderCategory`): without them Inicio drew the raw key `host.providers.home.count` (V44).
 */
const VIEW_COUNTS: Readonly<Record<string, number>> = { FOTOGRAFIA: 3, CATERING: 2, DECORATION: 1 };
const categoryList = (path: string) => {
  const params = query(path);
  const type = params.get("type");
  const view = params.get("view");
  const locale = params.get("locale") === "en-US" ? "en-US" : "es-BO";
  if (view === "host" || view === "marketplace") {
    return categories
      .filter((category) => VIEW_COUNTS[category.code] !== undefined)
      .map(({ names, ...category }, index) => ({ ...category, name: names[locale], names, order: index + 1, count: VIEW_COUNTS[category.code] }));
  }
  return categories
    .filter((category) => !type || category.listingType === null || category.listingType === type)
    .map(({ names, ...category }) => ({ ...category, name: names[locale], names }));
};
const templates = [
  { id: "t-classic", name: "Clásico marfil", status: "PUBLISHED", version: 1, publishedAt: NOW, eventTypeTags: ["wedding"], layout: "classic", theme: { palette: { canvas: "#FFFBF4", surface: "#FFFFFF", text: "#302C28", accent: "#865E36", muted: "#6F665D" }, typography: { heading: "Georgia, serif", body: "Arial, sans-serif" }, sectionStyle: "bands" }, sectionOrder: ["story", "schedule", "venues", "faq", "rsvp"] },
  { id: "t-minimal", name: "Minimalista", status: "PUBLISHED", version: 1, publishedAt: NOW, eventTypeTags: ["wedding", "quinceanera"], layout: "minimal", theme: { palette: { canvas: "#FFFFFF", surface: "#F7F7F5", text: "#1C1C1A", accent: "#2F5D50", muted: "#5F5F5A" }, typography: { heading: "Arial, sans-serif", body: "Arial, sans-serif" }, sectionStyle: "plain" }, sectionOrder: ["schedule", "story"] },
  { id: "t-draft", name: "Festivo (borrador)", status: "DRAFT", version: 1, publishedAt: null, eventTypeTags: ["quinceanera"], layout: "festive", theme: { palette: { canvas: "#FFF4F8", surface: "#FFFFFF", text: "#3A1730", accent: "#C2185B", muted: "#7A5A6E" }, typography: { heading: "Georgia, serif", body: "Arial, sans-serif" }, sectionStyle: "cards" }, sectionOrder: ["story", "rsvp"] }
];
const gifts = [
  { id: "g-1", listId: "gl-1", celebrationId: MOCK_CELEBRATION_ID, title: "Juego de copas", description: null, price: { amountMinor: 18000, currency: "BOB" }, source: "CATALOGED", status: "AVAILABLE", availability: "AVAILABLE", version: 1, productListingId: L2, providerId: P, externalUrl: null, createdAt: NOW },
  { id: "g-2", listId: "gl-1", celebrationId: MOCK_CELEBRATION_ID, title: "Licuadora", description: "Cualquier marca", price: { amountMinor: 35000, currency: "BOB" }, source: "EXTERNAL", status: "COMMITTED", availability: "AVAILABLE", version: 2, productListingId: null, providerId: null, externalUrl: "https://example.com/licuadora", createdAt: NOW },
  { id: "g-3", listId: "gl-1", celebrationId: MOCK_CELEBRATION_ID, title: "Torta de bodas", description: null, price: { amountMinor: 60000, currency: "BOB" }, source: "CATALOGED", status: "PENDING_REVIEW", availability: "AVAILABLE", version: 1, productListingId: L2, providerId: P, externalUrl: null, createdAt: NOW }
];
const reservations = [
  { id: "r-1", itemId: "g-3", celebrationId: MOCK_CELEBRATION_ID, guestId: "x", guestDisplayName: "Marta Quispe", message: "¡Con cariño!", status: "PENDING_REVIEW", requestedAt: NOW, resolvedAt: null, resolvedBy: null }
];
/** A provider with a paid plan and an uploaded cover (`sponsored`, `imageUrl`): the «Destacados» row of Inicio shows only those (V19, V44). */
const card = { listingId: L1, providerSlug: "foto-altiplano", name: "Cobertura de boda", category: "FOTOGRAFIA", city: "La Paz", department: "La Paz", verified: true, sponsored: true, imageUrl: landscape, providerId: P, providerName: "Foto Altiplano", destinations: [], summary: "Dos fotógrafos, entrega en 15 días.", priceFrom: { amountMinor: 450000, currency: "BOB" } };
/** GET /providers/{id}/leads/report (provider-catalog 3.10.0, `LeadReport`): the month of «Métricas», per product and button. No guest data (PF-1). */
const noInvalid = { dup: 0, bot: 0, PREVIEW: 0, NOT_ELIGIBLE: 0, PROVIDER_SELF: 0, HOST_OR_PLANNER: 0, OTHER: 0 };
const leadReport = (path: string) => ({
  month: query(path).get("month") ?? "2026-11",
  providers: [{ providerId: P, providerName: "Foto Altiplano", billingModel: "CPC", monthlyCap: 0, validLeads: 14, invalidLeads: 2, invalidByReason: { ...noInvalid, dup: 1, bot: 1 }, billableLeads: 14 }],
  rows: [
    { providerId: P, providerName: "Foto Altiplano", listingId: L1, listingTitle: "Cobertura de boda", destination: "WHATSAPP", validLeads: 9, invalidLeads: 1, invalidByReason: { ...noInvalid, dup: 1 }, billableLeads: 9 },
    { providerId: P, providerName: "Foto Altiplano", listingId: L2, listingTitle: "Álbum de 40 páginas", destination: "PRODUCT_PAGE", validLeads: 5, invalidLeads: 1, invalidByReason: { ...noInvalid, bot: 1 }, billableLeads: 5 }
  ]
});
/** GET /providers/admin/moderation/listings (`ModerationInbox`, R8b): the products an administrator reviews, with their price and currency. */
const moderationInbox = (path: string) => {
  const hidden = query(path).get("view") === "HIDDEN";
  const base = { providerId: P, providerName: "Foto Altiplano", providerStatus: "VERIFIED", currency: "BOB", published: true, publishedAt: NOW, featured: false, ownCatalog: false, adminHiddenAt: null, adminHiddenBy: null };
  const items = hidden
    ? [{ ...base, listingId: L2, category: "BOOKS_STATIONERY", title: "Álbum de 40 páginas", priceMinor: 90000, completeness: "HIDDEN_BY_ADMIN", hidden: true, adminHiddenReason: "Foto de otra tienda", adminHiddenAt: NOW }]
    : [{ ...base, listingId: L2, category: "BOOKS_STATIONERY", title: "Álbum de 40 páginas", priceMinor: 90000, completeness: "COMPLETE", featured: true, hidden: false, adminHiddenReason: null },
      { ...base, listingId: "55555555-5555-4555-8555-555555555555", category: "TABLEWARE", title: "Juego de copas de cristal", priceMinor: 18000, completeness: "INCOMPLETE", hidden: false, adminHiddenReason: null }];
  return { view: hidden ? "HIDDEN" : "RECENT", days: Number(query(path).get("days") ?? 7), since: "2026-10-28T15:00:00.000Z", counts: { recent: 2, hidden: 1 }, nextCursor: null, items };
};
/**
 * GET /identity/admin/organizations (`AdminOrganization`): the owner is always a member, with the address the administrator reads. The
 * mock used to answer `members: []`, so the gate approved «Owner not found in the list · Members: 0», a state the contract never gives (V98).
 */
const OWNER = "66666666-6666-4666-8666-666666666661";
const organization = { id: "77777777-7777-4777-8777-777777777771", name: "Bodas La Paz", ownerUserId: OWNER, members: [
  { userId: OWNER, email: "lucia.mamani@example.com", role: "HOST" },
  { userId: "66666666-6666-4666-8666-666666666662", email: "diego.flores@example.com", role: "PLANNER" }
] };
const days = Array.from({ length: 30 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, "0")}`, weekday: (i + 6) % 7, available: i % 7 !== 0, remaining: 2 }));

const routes: readonly (readonly [RegExp, (request: Request) => Reply])[] = [
  // Provider portal
  [/^\/providers\/mine$/, () => ok({ items: [provider] })],
  [new RegExp(`^/providers/${P}$`), () => ok(provider)],
  [new RegExp(`^/providers/${P}/listings/${L2}(\\?.*)?$`), () => ok(sheet)],
  [new RegExp(`^/providers/${P}/listings`), () => ok({ items: listings })],
  [new RegExp(`^/providers/${P}/whatsapp-template`), () => ok({ providerId: P, template: null, defaultTemplate: { "es-BO": "Hola {proveedor}, vengo de DOne. Quiero regalar {producto} ({version}) × {cantidad}, precio {precio}, para {celebracion} el {fecha} en {ciudad}. {entrega}" }, variables: ["producto", "version", "precio", "cantidad", "celebracion", "fecha", "ciudad", "entrega", "proveedor"] })],
  [/^\/providers\/gift-ideas(\?.*)?$/, () => ok({ items: giftIdeas })],
  [/^\/providers\/geo(\?.*)?$/, () => ok(geo)],
  // The report first: the list's pattern used to catch `/leads/report` too and answer the list's shape, so «Métricas» broke (V44).
  [new RegExp(`^/providers/${P}/leads/report(\\?.*)?$`), (request) => ok(leadReport(request.path))],
  [new RegExp(`^/providers/${P}/leads(\\?.*)?$`), () => ok({ total: 2, items: [{ id: "ld-1", listingId: L1, kind: "FORM", valid: true, billable: true, occurredAt: NOW }, { id: "ld-2", listingId: L1, kind: "REDIRECT", destination: "WHATSAPP", valid: false, invalidReason: "dup", occurredAt: NOW }] })],
  [new RegExp(`^/providers/${P}/metrics`), () => ok({ providerId: P, from: "2026-10-07", to: "2026-11-06", totals: { impressions: 1240, clicks: 96, validLeads: 14, invalidLeads: 2, ctr: 0.077 }, rows: [] })],
  [new RegExp(`^/providers/${P}/availability`), () => ok({ providerId: P, timeZone: "America/La_Paz", capacityPerDay: 2, rules: [{ weekdays: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" }], blackouts: [], version: 1 })],
  [new RegExp(`^/providers/${P}/calendar`), () => ok({ providerId: P, timeZone: "America/La_Paz", month: "2026-11", days })],
  [new RegExp(`^/providers/${P}/bookings`), () => ok({ items: [{ id: "b-1", providerId: P, requesterId: "u-9", date: "2026-11-21", status: "REQUESTED", expiresAt: "2026-11-10T00:00:00Z", listingId: L1 }] })],
  [new RegExp(`^/providers/${P}/microsite`), () => ok({ providerId: P, version: 1, descriptions: { "es-BO": "Fotografía de bodas en La Paz." }, gallery: [], hours: { weekly: [{ weekdays: [1, 2, 3, 4, 5], opens: "09:00", closes: "18:00" }] }, social: {}, address: { line: "Av. Arce 2000", city: "La Paz" } })],
  [new RegExp(`^/providers/${P}/documents`), () => ok({ items: [{ id: "d-1", providerId: P, kind: "IDENTITY", fileName: "ci.pdf", contentType: "application/pdf", sizeBytes: 204800, status: "UPLOADED", createdAt: NOW, uploadedAt: NOW }] })],
  [/^\/providers(\?.*)?$/, () => ok({ items: [card], total: 1, page: 1, pageSize: 6 })],
  [/^\/providers\/categories(\?.*)?$/, (request) => ok({ items: categoryList(request.path) })],
  [/^\/listings/, (request) => ok({ items: listings.filter((l) => [null, l.type].includes(query(request.path).get("type"))).map((l) => ({ id: l.id, providerId: P, title: l.title, type: l.type, category: l.category, published: l.published, providerStatus: "VERIFIED", priceFromMinor: l.priceFromMinor, currency: "BOB" })) })],
  // Admin
  [/^\/providers\/admin\/verification-queue/, () => ok({ items: [{ providerId: "p-2", name: "Catering Sol", category: "CATERING", city: "Santa Cruz", submittedAt: "2026-11-02T15:00:00Z", status: "PENDING" }, { providerId: "p-3", name: "DJ Andino", category: "MUSICA", city: "Cochabamba", submittedAt: "2026-11-03T15:00:00Z", status: "PENDING" }] })],
  [/^\/providers\/admin\/moderation\/listings(\?.*)?$/, (request) => ok(moderationInbox(request.path))],
  [/^\/providers\/admin\/moderation/, () => ok({ items: [{ id: "m-1", kind: "MICROSITE", title: "Sitio de Foto Altiplano", url: "https://example.com/foto", submittedBy: "foto@example.com", submittedAt: NOW, status: "PENDING" }, { id: "g-1", kind: "EXTERNAL_GIFT", title: "Licuadora en tienda externa", submittedBy: "ana@example.com", submittedAt: NOW, status: "PENDING" }] })],
  [/^\/providers\/admin\/metrics\/leads/, () => ok({ groupBy: "partner", from: "2026-10-07", to: "2026-11-06", total: 12, items: [{ key: "p-1", label: "Foto Altiplano", leads: 8, quotes: 5, bookings: 2 }, { key: "p-2", label: "Catering Sol", leads: 4, quotes: 1, bookings: 0 }] })],
  [/^\/providers\/admin\/categories/, () => ok({ items: [
    { code: "CATERING", names: { "es-BO": "Catering", "en-US": "Catering" }, active: true, listingType: "SERVICE", use: { products: 0, services: 4, publishedProducts: 0, publishedServices: 3 } },
    { code: "FOTOGRAFIA", names: { "es-BO": "Fotografía", "en-US": "Photography" }, active: true, listingType: null, use: { products: 1, services: 2, publishedProducts: 1, publishedServices: 2 } },
    { code: "BOOKS_STATIONERY", names: { "es-BO": "Libros y papelería", "en-US": "Books and stationery" }, active: true, listingType: "PRODUCT", use: { products: 3, services: 0, publishedProducts: 2, publishedServices: 0 } }] })],
  // Carril D: the gift ideas and what hosts write with «Otro».
  [/^\/providers\/admin\/gift-ideas/, () => ok({ items: [
    ...giftIdeas.map(({ name: _name, ...idea }, index) => ({ ...idea, sortOrder: (index + 1) * 10, active: true, version: 1, products: 3 - index, updatedAt: NOW, updatedBy: null })),
    { code: "JARDINERIA", names: { "es-BO": "Jardinería" }, categories: [], eventTypes: [], priceHintMinor: null, sortOrder: 30, active: false, version: 2, products: 0, updatedAt: NOW, updatedBy: null }] })],
  [/^\/gifts\/admin\/own-categories/, () => ok({ items: [{ key: "mascota", label: "Para la mascota", celebrations: 4, gifts: 5, status: "PENDING", giftIdeaCode: null, decidedAt: null }, { key: "clases de baile", label: "Clases de baile", celebrations: 2, gifts: 2, status: "PENDING", giftIdeaCode: null, decidedAt: null }], total: 2, withheld: 3 })],
  [/^\/providers\/admin\/geography/, () => ok({ items: [{ code: "BO", kind: "COUNTRY", parentCode: null, names: { "es-BO": "Bolivia" }, active: true }, { code: "LAPAZ", kind: "CITY", parentCode: "BO", names: { "es-BO": "La Paz" }, active: true }] })],
  [/^\/providers\/admin\/summary/, () => ok({ providersByStatus: { DRAFT: 2, PENDING_VERIFICATION: 1, VERIFIED: 4, SUSPENDED: 0, REJECTED: 1 }, listingsPublished: 9, leads: { valid: 30, invalid: 3, last30Days: 12 }, quotes: 7, bookingsConfirmed: 5 })],
  [/^\/identity\/admin\/summary/, () => ok({ users: { total: 25, byRole: { ADMIN: 1, HOST: 20, PROVIDER: 4 } }, organizations: { total: 3 } })],
  [/^\/identity\/admin\/users/, () => ok({ items: [{ id: "u-1", email: "ana@example.com", roles: ["HOST"], status: "ACTIVE", createdAt: "2026-10-01T12:00:00Z" }, { id: "u-2", email: "foto@example.com", roles: ["PROVIDER"], status: "ACTIVE", createdAt: "2026-10-05T12:00:00Z" }] })],
  // M3 · Profile: the signed-in account and its trusted devices (sample data only).
  [/^\/identity\/users\/me$/, () => ok({ id: "u-host", email: "ana@example.com", roles: ["HOST"], emailVerified: false, profile: { givenName: "Ana", familyName: "Rojas", phone: "+59171234567", country: "BO", city: "La Paz", locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false }, termsVersion: null, termsAcceptedAt: null, marketingOptInAt: null, createdAt: "2026-10-01T12:00:00Z", updatedAt: "2026-11-01T12:00:00Z" })],
  [/^\/identity\/auth\/devices$/, () => ok({ items: [{ id: "d-1", label: "iPhone de Ana", createdAt: "2026-10-20T12:00:00Z", lastUsedAt: NOW, expiresAt: "2027-01-03T12:00:00Z", current: true }, { id: "d-2", label: null, createdAt: "2026-09-01T12:00:00Z", lastUsedAt: "2026-09-02T12:00:00Z", expiresAt: "2026-11-01T12:00:00Z", current: false }] })],
  [/^\/identity\/admin\/organizations/, () => ok({ items: [organization] })],
  [/^\/celebrations\/admin\/event-types/, () => ok({ items: [{ code: "WEDDING", status: "ACTIVE", defaultLocale: "es-BO", hostRoles: ["BRIDE", "GROOM"], enabledSections: ["story", "schedule", "venues", "rsvp"], requiredFieldsForPublish: ["title"], compatibleTemplateTags: ["wedding"], translations: [{ locale: "es-BO", name: "Boda", hostRoleLabels: { BRIDE: "Novia", GROOM: "Novio" } }] }] })],
  [/^\/celebrations\/health/, () => ok({ status: "ok" })],
  // Templates and gifts for the host
  [/^\/media\/admin\/templates/, () => ok({ items: templates })],
  [/^\/media\/templates/, () => ok({ items: templates.filter((t) => t.status === "PUBLISHED") })],
  [/^\/gifts\/celebrations\/[^/]+\/items/, () => ok({ items: gifts, partnerPriorityEnabled: true })],
  [/^\/gifts\/celebrations\/[^/]+\/reservations/, () => ok({ items: reservations })],
  [/^\/gifts\/celebrations\/[^/]+\/gift-settings/, () => ok({ showRequesterToHost: true, showRequesterToGuests: false, version: 0 })]
];

/** Wraps `mock.handle`: what the mock already serves stays untouched; only its 404s fall through to these samples. */
/** Identity's answer to a refresh with no cookie (Problem Details, 401). */
const SESSION_MISSING: Reply = { status: 401, headers: { "content-type": "application/problem+json" }, body: { title: "Missing refresh token", status: 401 } };

export function withVisualFixtures<TMock extends { handle: (request: never) => Reply }>(mock: TMock): TMock {
  const original = mock.handle.bind(mock) as (request: Request) => Reply;
  (mock as { handle: (request: Request) => Reply }).handle = (request) => {
    const reply = original(request);
    // Web reload without a session: the app asks Identity to refresh from the httpOnly cookie. With no cookie the real
    // Identity answers 401 (seen on TEST, 2026-11-21), which means "anonymous". Without this the gate showed
    // "We couldn't restore your session" on the login and sign-up screens instead of the forms (catalog L13).
    if (reply.status === 404 && request.method === "POST" && request.path.split("?")[0] === "/identity/auth/refresh") return SESSION_MISSING;
    if (reply.status !== 404 || request.method !== "GET") return reply;
    const found = routes.find(([pattern]) => pattern.test(request.path));
    return found ? found[1](request) : reply;
  };
  return mock;
}
