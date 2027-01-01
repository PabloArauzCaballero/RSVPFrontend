/**
 * In-memory stand-in for the gateway + guest-rsvp (v1.8.0) + notification (v1.2.0) services, written from the
 * OpenAPI contracts and the service's observable rules (Bearer opaque token, 401/403/404/409/422/429, Idempotency-Key,
 * RsvpWindowClosed problem, unregistered AUTO_ACCEPT/RESTRICTED, read models with freshness). It proves the FRONTEND
 * layer against contract-shaped answers; it is NOT evidence that the real services behave this way.
 */

export interface MockRequest { readonly method: string; readonly path: string; readonly headers: Readonly<Record<string, string | undefined>>; readonly body?: unknown }
export interface MockResponse { readonly status: number; readonly headers?: Readonly<Record<string, string>>; readonly body?: unknown }

export interface MockOptions {
  readonly now?: () => Date;
  /** Instant after which RSVP writes answer 409 RsvpWindowClosed; null = no deadline. */
  readonly deadline?: string | null;
  readonly unregisteredMode?: "AUTO_ACCEPT" | "RESTRICTED";
  readonly timeZone?: string;
  readonly slug?: string;
  readonly celebrationId?: string;
  /** Start answering 429 after this many guest calls (rate limit simulation). */
  readonly rateLimitAfter?: number;
  /** Web origin the backend would put in the canonical invitation `url` when issuing a token. */
  readonly webOrigin?: string;
  /**
   * W6-7 · guest-rsvp 1.16.0 (WhatsApp from the host): the shared core the real service uses (`@rsvp/platform-whatsapp`, ported as
   * `@rsvp/forms/whatsapp`). Passed in rather than copied, so the simulator renders and links with the very code the parity test pins.
   * Without it the WhatsApp routes answer 503, like a backend without the feature.
   */
  readonly whatsapp?: WhatsappMockEngine;
  /**
   * W4-7: DOne's provider templates the catalog serves (provider-catalog 3.19.0 `LibraryMessageTemplate`). The caller passes the shared
   * core's library (`@rsvp/forms/whatsapp` LIBRARY), so this package needs no new dependency and cannot hold a drifting copy of the texts.
   */
  readonly providerLibrary?: readonly MockLibraryTemplate[];
}

/** The parts of `@rsvp/forms/whatsapp` the WhatsApp routes need (LIBRARY, caseVariables, renderMessage and whatsappLink). */
export interface WhatsappMockEngine {
  readonly library: readonly { readonly id: string; readonly version: number; readonly case: string; readonly default: boolean; readonly name: Readonly<Record<string, string>>; readonly text: Readonly<Record<string, string>> }[];
  readonly variables: (messageCase: never) => readonly string[];
  readonly render: (template: string, values: Readonly<Record<string, string>>, messageCase: never) => string;
  readonly link: (input: { readonly phone: string | null; readonly text?: string | null }) => string;
}

export interface MockHostTemplate { id: string; case: string; name: string; texts: Record<string, string>; version: number; createdAt: string; updatedAt: string }

export interface MockGuest { id: string; name: string; email: string | null; phone: string | null; respondedAt: string | null; locale: string; allowedCompanions: number; groupId: string | null; status: "PENDING" | "CONFIRMED" | "DECLINED"; requestedCompanions: number; approvedCompanions: number; dietaryNotes: string | null; message: string | null; version: number; updatedAt: string | null; token: string | null; tokenExpiresAt: string | null; whatsappStatus?: { status: "OPENED_IN_WHATSAPP"; lastCase: string; openedAt: string } }

/** W4-7 · provider-catalog 3.19.0 shapes the provider routes answer (generated `OwnMessageTemplate` / `LibraryMessageTemplate`). */
export type MockProviderCase = "PROVIDER_INBOUND_PRODUCT" | "PROVIDER_INBOUND_SERVICE" | "PROVIDER_INBOUND_GENERAL" | "PROVIDER_REPLY_QUOTE" | "PROVIDER_REPLY_AVAILABILITY" | "PROVIDER_REPLY_THANKS";
export interface MockLibraryTemplate { readonly id: string; readonly version: number; readonly case: string; readonly default: boolean; readonly name: Readonly<Record<string, string>>; readonly text: Readonly<Record<string, string>> }
export interface MockOwnTemplate { id: string; templateRef: string; case: MockProviderCase; name: string; texts: Record<string, string>; offerToClients: boolean; version: number; createdAt: string; updatedAt: string }
export interface MockQuote { id: string; providerId: string; status: "REQUESTED"; eventDate: string; guestCount: number; budget: { amountMinor: number; currency: string } | null; eventCity: string | null; listingIds: string[]; locale: string; contactName: string | null; hasMessage: boolean; createdAt: string; contact: { name: string; email: string; phone: string | null; whatsapp: string | null }; message: string | null; leadId: string | null }
/** §2.2: the variables of each provider case (the shared core's `MESSAGE_CASES`; a test keeps both equal). */
export const PROVIDER_CASE_VARIABLES: Readonly<Record<MockProviderCase, readonly string[]>> = {
  PROVIDER_INBOUND_PRODUCT: ["producto", "version", "precio", "cantidad", "celebracion", "fecha", "ciudad", "entrega", "proveedor"],
  PROVIDER_INBOUND_SERVICE: ["proveedor", "servicio", "precio", "celebracion", "fecha", "ciudad"],
  PROVIDER_INBOUND_GENERAL: ["proveedor", "celebracion", "fecha", "ciudad"],
  PROVIDER_REPLY_QUOTE: ["cliente", "proveedor", "oferta", "fecha", "ciudad", "invitados"],
  PROVIDER_REPLY_AVAILABILITY: ["cliente", "proveedor", "oferta", "fecha"],
  PROVIDER_REPLY_THANKS: ["cliente", "proveedor"]
};
export const MOCK_PROVIDER_ID = "4f0f2d3d-0000-4000-8000-0000000000bb";
export const MOCK_PROVIDER_SLUG = "dulce-sol";

export interface MockGuest { id: string; name: string; email: string | null; phone: string | null; respondedAt: string | null; locale: string; allowedCompanions: number; groupId: string | null; status: "PENDING" | "CONFIRMED" | "DECLINED"; requestedCompanions: number; approvedCompanions: number; dietaryNotes: string | null; message: string | null; version: number; updatedAt: string | null; token: string | null; tokenExpiresAt: string | null }
export interface MockCompanionRequest { id: string; guestId: string; requestedCompanions: number; allowedCompanions: number; status: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "CANCELLED"; createdAt: string; resolvedAt: string | null }

export const MOCK_CELEBRATION_ID = "5f1c2d3e-4a5b-4c6d-8e7f-a1b2c3d4e5f6";
export const MOCK_SLUG = "ana-y-luis";
export const MOCK_VALID_TOKEN = "Zk3p9Qw1Lm7Xv2Rt5Yb8Nc4Hd6Jf0Gs-_AaBbCcDdEe";
export const MOCK_CONFIRMED_TOKEN = "Cn4o8Rx2Mk6Wy1Qt9Zb3Hd7Jf5Gs0Lp-_VvBbAaTtuU";
export const MOCK_HOST_JWT = "host-jwt";
/** Host calls accept the fixed test JWT or any JWT-shaped bearer (an unsigned dev token injected into the Expo web build). */
const isHostBearer = (header: string | undefined): boolean => header === `Bearer ${MOCK_HOST_JWT}` || /^Bearer [\w-]+\.[\w-]+\.[\w-]*$/.test(header ?? "");

const problem = (status: number, title: string, extra: Record<string, unknown> = {}): MockResponse => ({ status, headers: { "content-type": "application/problem+json" }, body: { type: `https://rsvp.example/problems/${status}`, title, status, ...extra } });
const json = (status: number, body: unknown, headers: Record<string, string> = {}): MockResponse => ({ status, headers: { "content-type": "application/json", ...headers }, body });
const base64Url = (): string => Array.from({ length: 43 }, () => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[Math.floor(Math.random() * 64)]).join("");
const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export function createContractMock(options: MockOptions = {}) {
  const now = options.now ?? (() => new Date());
  const celebrationId = options.celebrationId ?? MOCK_CELEBRATION_ID;
  const slug = options.slug ?? MOCK_SLUG;
  const timeZone = options.timeZone ?? "America/La_Paz";
  const state = {
    deadline: options.deadline === undefined ? new Date(now().getTime() + 5 * 86_400_000 + 3 * 3_600_000).toISOString() : options.deadline,
    unregisteredMode: options.unregisteredMode ?? "AUTO_ACCEPT",
    guestCalls: 0,
    pendingEvents: 0,
    stale: false,
    guests: new Map<string, MockGuest>(),
    groups: new Map<string, { id: string; name: string; memberIds: string[] }>(),
    requests: new Map<string, MockCompanionRequest>(),
    idempotent: new Map<string, { fingerprint: string; response: MockResponse }>(),
    /** guest-rsvp 1.18.0 (V4-d): guest imports by Idempotency-Key. */
    imports: new Map<string, { csv: string; answer: MockResponse }>(),
    preferences: { EMAIL: true, SMS: false, WHATSAPP: false, PUSH: true } as Record<string, boolean>,
    eventTypes: {} as Record<string, boolean>,
    quietHours: null as { start: number; end: number } | null,
    recipientSyncs: 0,
    notifications: [] as unknown[],
    devices: [] as unknown[],
    failNext: [] as MockResponse[],
    log: [] as MockRequest[],
    /** W4-7: the provider's own WhatsApp templates and defaults (provider-catalog 3.19.0), and its quotes with `contact.whatsapp`. */
    provider: { templates: new Map<string, MockOwnTemplate>(), defaults: {} as Partial<Record<MockProviderCase, string>>, library: options.providerLibrary ?? [], quotes: new Map<string, MockQuote>(), created: 0 },
    /**
     * Invitation by e-mail (decisions 14/15), written from the AGREED contract (backend OpenAPI not published yet): preview/send/status under
     * `/guests/celebrations/{id}/invitations/email` (guest-rsvp 1.14.0). Its shapes are checked against the real OpenAPI operations
     * (`fixtures/invitation-email.openapi.json`) by the contract test. Only SEND answers 403 EMAIL_VERIFICATION_REQUIRED (the token's `email_verified`).
     */
    email: {
      /** Used for bearers that are not a JWT; a JWT bearer is judged by its own `email_verified` claim, like the real service. */
      verified: true, published: true,
      /** The feature is OFF on this deployment: guest-rsvp answers 503 (problem code DependencyUnavailable, how it fails closed without its link key) or, on an older backend, 404. */
      off: null as null | "503" | "404",
      /** REQUIRE_VERIFIED_EMAIL_FOR_PUBLISH: when false the server never asks for the verified claim (the default in TEST). */
      claimRequired: true,
      perCelebrationRemaining: 500, perDayRemaining: 100, resendCooldownSeconds: 600,
      status: new Map<string, { status: string; lastSentAt: string | null; sendCount: number }>(),
      unsubscribed: new Set<string>(), bounced: new Set<string>(),
      sends: new Map<string, { fingerprint: string; answer: { queued: number; batchId: string } }>(), batches: 0
    },
    /** W6-7 · guest-rsvp 1.16.0: the host's own templates (per account, P-4), defaults, link batches by Idempotency-Key and sends. */
    whatsapp: {
      published: true,
      templates: new Map<string, MockHostTemplate>(),
      defaults: {} as Record<string, string>,
      batches: new Map<string, { fingerprint: string; answer: unknown }>(),
      sends: new Map<string, { guestId: string; case: string; expiresAt: string; openedAt: string | null }>(),
      optedOut: new Set<string>(),
      /** Guests the per-guest cap (or the pause after an opened chat) leaves out: answered LIMIT. */
      limited: new Set<string>(),
      linkTtlMs: 7 * 86_400_000,
      counter: 0
    }
  };

  const addGuest = (partial: Partial<MockGuest> & { name: string }): MockGuest => {
    const id = partial.id ?? uuid(state.guests.size + 1);
    const guest: MockGuest = { email: `${partial.name.toLowerCase().replace(/\W+/g, ".")}@example.com`, phone: null, respondedAt: null, locale: "es-BO", allowedCompanions: 1, groupId: null, status: "PENDING", requestedCompanions: 0, approvedCompanions: 0, dietaryNotes: null, message: null, version: 0, updatedAt: null, token: null, tokenExpiresAt: null, ...partial, id };
    state.guests.set(id, guest);
    return guest;
  };
  const guestByToken = (token: string | undefined): MockGuest | undefined => (token ? [...state.guests.values()].find((guest) => guest.token === token) : undefined);
  const dueClosed = (): boolean => state.deadline !== null && now().getTime() > Date.parse(state.deadline);
  const closedProblem = (): MockResponse => problem(409, "El plazo para responder cerró", {
    code: "RsvpWindowClosed", deadline: state.deadline, deadlineLocal: new Intl.DateTimeFormat("es-BO", { dateStyle: "long", timeStyle: "short", timeZone }).format(new Date(state.deadline ?? 0)), timeZone, locale: "es-BO"
  });
  const rsvpState = (guest: MockGuest) => ({
    guestId: guest.id, celebrationId, status: guest.status, dietaryNotes: guest.dietaryNotes, message: guest.message, version: guest.version, updatedAt: guest.updatedAt, deadline: state.deadline, timeZone,
    editable: !dueClosed(), requestedCompanions: guest.requestedCompanions, approvedCompanions: guest.approvedCompanions, respondedAt: guest.respondedAt
  });
  const freshness = () => ({ updatedAt: now().toISOString(), lastEventAt: now().toISOString(), pendingEvents: state.pendingEvents, oldestPendingAt: state.pendingEvents ? new Date(now().getTime() - (state.stale ? 12_000 : 1_000)).toISOString() : null, stale: state.stale, consistencyWindowSeconds: 5 });
  const listItem = (guest: MockGuest) => ({ guestId: guest.id, celebrationId, name: guest.name, email: guest.email, phone: guest.phone, locale: guest.locale, groupId: guest.groupId, status: guest.status, allowedCompanions: guest.allowedCompanions, requestedCompanions: guest.requestedCompanions, approvedCompanions: guest.approvedCompanions, ...(guest.whatsappStatus ? { whatsappStatus: guest.whatsappStatus } : {}) });
  const guestBody = (guest: MockGuest) => ({
    id: guest.id, celebrationId, name: guest.name, email: guest.email, phone: guest.phone, locale: guest.locale, allowedCompanions: guest.allowedCompanions, groupId: guest.groupId, consentGivenAt: "2026-10-20T12:00:00.000Z", preferredLocale: null,
    consent: { source: "HOST_RECORDED", channel: "HOST_FORM", recordedBy: "host-1", givenAt: "2026-10-20T12:00:00.000Z" }
  });
  const wellFormedToken = (value: string | undefined): string | undefined => { const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(value ?? ""); return match?.[1]; };

  /** Applies RsvpResponse validation exactly like the contract: status enum, text limits, integer companions. */
  function parseRsvpBody(body: unknown): { ok: true; value: { status: "CONFIRMED" | "DECLINED"; dietaryNotes?: string | null; message?: string | null; requestedCompanions?: number } } | { ok: false; field: string } {
    const input = (body ?? {}) as Record<string, unknown>;
    if (input["status"] !== "CONFIRMED" && input["status"] !== "DECLINED") return { ok: false, field: "status" };
    for (const [field, max] of [["dietaryNotes", 1000], ["message", 2000]] as const) { const v = input[field]; if (v !== undefined && v !== null && (typeof v !== "string" || v.length > max)) return { ok: false, field }; }
    const c = input["requestedCompanions"];
    if (c !== undefined && (!Number.isInteger(c) || (c as number) < 0)) return { ok: false, field: "requestedCompanions" };
    return { ok: true, value: input as never };
  }

  function applyRsvp(guest: MockGuest, value: { status: "CONFIRMED" | "DECLINED"; dietaryNotes?: string | null; message?: string | null; requestedCompanions?: number }): void {
    guest.status = value.status;
    guest.dietaryNotes = value.dietaryNotes ?? null;
    guest.message = value.message ?? null;
    guest.requestedCompanions = value.status === "DECLINED" ? 0 : (value.requestedCompanions ?? 0);
    guest.approvedCompanions = Math.min(guest.requestedCompanions, guest.allowedCompanions);
    guest.version += 1;
    guest.updatedAt = now().toISOString();
    guest.respondedAt ??= guest.updatedAt;
    const over = guest.requestedCompanions > guest.allowedCompanions;
    const open = [...state.requests.values()].find((r) => r.guestId === guest.id && r.status === "PENDING_REVIEW");
    if (open) open.status = "CANCELLED";
    if (over) { const id = uuid(900 + state.requests.size); state.requests.set(id, { id, guestId: guest.id, requestedCompanions: guest.requestedCompanions, allowedCompanions: guest.allowedCompanions, status: "PENDING_REVIEW", createdAt: now().toISOString(), resolvedAt: null }); }
  }

  function csvImport(csv: string): MockResponse {
    const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line, index, all) => line.trim() || index < all.length - 1);
    const header = (lines.shift() ?? "").split(",").map((cell) => cell.trim().toLowerCase());
    const required = ["name", "locale", "allowedcompanions"];
    if (required.some((column) => !header.includes(column)) || !(header.includes("email") || header.includes("phone"))) return json(200, { mode: "partial", totalRows: 0, importedCount: 0, failedCount: 0, imported: [], errors: [{ line: 1, field: "csv", reason: "Header must contain name, locale, allowedCompanions and at least one of email or phone, and optionally groupId" }] });
    const imported: { line: number; guestId: string }[] = [];
    const errors: { line: number; field: string; reason: string }[] = [];
    lines.forEach((row, index) => {
      const line = index + 2;
      const cells = row.split(",").map((cell) => cell.trim());
      const get = (column: string): string => cells[header.indexOf(column)] ?? "";
      if (cells.length !== header.length) { errors.push({ line, field: "csv", reason: `Expected ${header.length} columns` }); return; }
      if (!get("name")) { errors.push({ line, field: "name", reason: "Name is required" }); return; }
      if (!get("email") && !get("phone")) { errors.push({ line, field: "email", reason: "Email or phone is required" }); return; }
      if (get("email") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(get("email"))) { errors.push({ line, field: "email", reason: "Email is invalid" }); return; }
      if (get("phone") && !/^\+[1-9][0-9]{7,14}$/.test(get("phone"))) { errors.push({ line, field: "phone", reason: "Phone must be E.164" }); return; }
      if (get("allowedcompanions") !== "" && !/^\d+$/.test(get("allowedcompanions"))) { errors.push({ line, field: "allowedCompanions", reason: "Must be a non-negative integer" }); return; }
      const guest = addGuest({ name: get("name"), email: get("email") || null, phone: get("phone") || null, locale: get("locale") || "es-BO", allowedCompanions: Number(get("allowedcompanions") || 0) });
      imported.push({ line, guestId: guest.id });
    });
    return json(200, { mode: "partial", totalRows: lines.length, importedCount: imported.length, failedCount: errors.length, imported, errors });
  }

  // ---- W6-7 · guest-rsvp 1.16.0: WhatsApp from the host (plan WhatsApp 04-12 §2.5) ----
  const HOST_CASES = ["HOST_INVITATION", "HOST_REMINDER", "HOST_THANKS"];
  const MESSAGE_LOCALES = ["es-BO", "en-US", "pt-BR"];
  const NO_STORE = { "cache-control": "no-store" };
  const featureOff = (): MockResponse => ({ status: 503, headers: { "content-type": "application/problem+json" }, body: { type: "https://rsvp.example/problems/DependencyUnavailable", title: "Service temporarily unavailable", status: 503, code: "DependencyUnavailable" } });
  const hostLibrary = (engine: WhatsappMockEngine, messageCase?: string | null, locale?: string | null) => engine.library
    .filter((entry) => HOST_CASES.includes(entry.case) && (!messageCase || entry.case === messageCase))
    .sort((a, b) => Number(b.default) - Number(a.default))
    .map((entry) => ({ templateRef: `done:${entry.id}`, id: entry.id, version: entry.version, case: entry.case, default: entry.default, name: entry.name, text: locale ? { [locale]: entry.text[locale] } : entry.text }));
  const templateView = (template: MockHostTemplate) => ({ id: template.id, templateRef: `own:${template.id}`, case: template.case, name: template.name, texts: template.texts, version: template.version, createdAt: template.createdAt, updatedAt: template.updatedAt });
  /** Name and texts like the service: 1-60 characters, at least one language, each 1-600 with only the case's variables. */
  const checkTemplate = (engine: WhatsappMockEngine, messageCase: string, body: Record<string, unknown>): MockResponse | { name: string; texts: Record<string, string> } => {
    const name = body["name"];
    if (typeof name !== "string" || name.trim().length < 1 || name.length > 60) return problem(422, "name: 1 to 60 characters", { code: "VALIDATION_FAILED", field: "name" });
    const texts = body["texts"];
    if (!texts || typeof texts !== "object" || Array.isArray(texts) || Object.keys(texts).length === 0) return problem(422, "texts: at least one language", { code: "VALIDATION_FAILED", field: "texts" });
    for (const [locale, text] of Object.entries(texts as Record<string, unknown>)) {
      const problemText = checkText(engine, messageCase, text, `texts.${locale}`);
      if (!MESSAGE_LOCALES.includes(locale)) return problem(422, `unknown language ${locale}`, { code: "VALIDATION_FAILED", field: `texts.${locale}` });
      if (problemText) return problemText;
    }
    return { name: name.trim(), texts: texts as Record<string, string> };
  };
  const checkText = (engine: WhatsappMockEngine, messageCase: string, text: unknown, field: string): MockResponse | undefined => {
    if (typeof text !== "string" || !text.trim() || text.length > 600) return problem(422, `${field}: 1 to 600 characters`, { code: "VALIDATION_FAILED", field });
    const allowed = engine.variables(messageCase as never);
    for (const match of text.matchAll(/\{([^{}]*)\}/gu)) if (!allowed.includes(match[1] ?? "")) return problem(422, `unknown variable {${match[1]}}`, { code: "UNKNOWN_TEMPLATE_VARIABLE", field, variable: `{${match[1]}}`, allowed: allowed.map((v) => `{${v}}`) });
    return undefined;
  };
  /** The template a send uses: the ref asked, else the account's default of the case, else DOne's default. */
  const resolveHostTemplate = (engine: WhatsappMockEngine, messageCase: string, ref: unknown): { ref: string; version: number; texts: Record<string, string> } | undefined => {
    const wanted = typeof ref === "string" ? ref : state.whatsapp.defaults[messageCase] ?? `done:${engine.library.find((entry) => entry.case === messageCase && entry.default)?.id ?? ""}`;
    if (wanted.startsWith("done:")) { const entry = engine.library.find((item) => item.id === wanted.slice(5) && item.case === messageCase); return entry ? { ref: wanted, version: entry.version, texts: { ...entry.text } } : undefined; }
    if (wanted.startsWith("own:")) { const own = state.whatsapp.templates.get(wanted.slice(4)); return own && own.case === messageCase ? { ref: wanted, version: own.version, texts: own.texts } : undefined; }
    return undefined;
  };
  const guestLocale = (guest: MockGuest): string => (MESSAGE_LOCALES.includes(guest.locale) ? guest.locale : "es-BO");
  const messageValues = (guest: MockGuest | undefined, locale: string, link: string): Record<string, string> => {
    const date = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(new Date("2026-12-19T23:00:00.000Z"));
    return {
      nombre: guest?.name ?? "", anfitrion: "Ana y Luis", celebracion: "Ana y Luis", fecha: date({ day: "numeric", month: "long", year: "numeric" }), hora: date({ hour: "2-digit", minute: "2-digit", hour12: false }), lugar: "Hacienda El Prado",
      fechaLimite: state.deadline ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone }).format(new Date(state.deadline)) : "", enlace: link
    };
  };
  const textFor = (engine: WhatsappMockEngine, messageCase: string, template: { texts: Record<string, string> } | undefined, edited: string | undefined, locale: string, values: Record<string, string>): string => {
    const source = edited ?? template?.texts[locale] ?? MESSAGE_LOCALES.map((other) => template?.texts[other]).find(Boolean) ?? "";
    return engine.render(source, values, messageCase as never);
  };

  function whatsappAccountRoutes(request: MockRequest, path: string, query: URLSearchParams, method: string, body: Record<string, unknown>): MockResponse | undefined {
    if (path !== "/guests/message-library" && !path.startsWith("/guests/me/message-templates")) return undefined;
    const engine = options.whatsapp;
    if (!engine) return featureOff();
    if (path === "/guests/message-library") {
      if (method !== "GET") return problem(405, "Method not allowed");
      const messageCase = query.get("case"); const locale = query.get("locale");
      if (messageCase && !HOST_CASES.includes(messageCase)) return problem(422, "case must be a HOST_* case", { code: "VALIDATION_FAILED", field: "case" });
      if (locale && !MESSAGE_LOCALES.includes(locale)) return problem(422, "locale must be es-BO, en-US or pt-BR", { code: "VALIDATION_FAILED", field: "locale" });
      return json(200, { items: hostLibrary(engine, messageCase, locale) }, { "cache-control": "public, max-age=300" });
    }
    if (!isHostBearer(request.headers["authorization"])) return problem(401, "Unauthorized");
    const rest = path.slice("/guests/me/message-templates".length);
    const all = [...state.whatsapp.templates.values()];
    if (rest === "" && method === "GET") {
      const messageCase = query.get("case");
      if (messageCase && !HOST_CASES.includes(messageCase)) return problem(422, "case must be a HOST_* case", { code: "VALIDATION_FAILED", field: "case" });
      return json(200, { items: all.filter((t) => !messageCase || t.case === messageCase).map(templateView), defaults: { ...state.whatsapp.defaults }, library: hostLibrary(engine, messageCase) });
    }
    if (rest === "" && method === "POST") {
      const messageCase = body["case"];
      if (typeof messageCase !== "string" || !HOST_CASES.includes(messageCase)) return problem(422, "case must be a HOST_* case", { code: "VALIDATION_FAILED", field: "case" });
      const checked = checkTemplate(engine, messageCase, body);
      if ("status" in checked) return checked;
      if (all.filter((t) => t.case === messageCase).length >= 10) return problem(422, "At most 10 templates per case", { code: "TEMPLATE_LIMIT", max: 10 });
      state.whatsapp.counter += 1;
      const at = now().toISOString();
      const template: MockHostTemplate = { id: uuid(3000 + state.whatsapp.counter), case: messageCase, name: checked.name, texts: checked.texts, version: 1, createdAt: at, updatedAt: at };
      state.whatsapp.templates.set(template.id, template);
      return json(201, templateView(template));
    }
    const defaults = /^\/defaults\/([A-Z_]+)$/.exec(rest);
    if (defaults && method === "PUT") {
      const messageCase = defaults[1] ?? "";
      if (!HOST_CASES.includes(messageCase)) return problem(422, "case must be a HOST_* case", { code: "VALIDATION_FAILED", field: "case" });
      const ref = body["templateRef"];
      if (ref === null) { delete state.whatsapp.defaults[messageCase]; return json(200, { case: messageCase, templateRef: null }); }
      if (!resolveHostTemplate(engine, messageCase, ref)) return problem(422, "Unknown template for this case", { code: "UNKNOWN_TEMPLATE", field: "templateRef" });
      state.whatsapp.defaults[messageCase] = ref as string;
      return json(200, { case: messageCase, templateRef: ref });
    }
    const one = /^\/([^/]+)$/.exec(rest);
    const template = one ? state.whatsapp.templates.get(one[1] ?? "") : undefined;
    if (!one) return problem(404, "Not found");
    if (!template) return problem(404, "Not found");
    if (method === "DELETE") {
      state.whatsapp.templates.delete(template.id);
      for (const [messageCase, ref] of Object.entries(state.whatsapp.defaults)) if (ref === `own:${template.id}`) delete state.whatsapp.defaults[messageCase];
      return { status: 204 };
    }
    if (method === "PUT") {
      const ifMatch = request.headers["if-match"];
      if (!ifMatch) return problem(428, "If-Match is required", { code: "IF_MATCH_REQUIRED" });
      if (Number(ifMatch.replace(/^W\//, "").replace(/"/g, "")) !== template.version) return problem(412, "The template changed since it was read", { code: "TEMPLATE_VERSION_MISMATCH", currentVersion: template.version });
      const checked = checkTemplate(engine, template.case, body);
      if ("status" in checked) return checked;
      Object.assign(template, { name: checked.name, texts: checked.texts, version: template.version + 1, updatedAt: now().toISOString() });
      return json(200, templateView(template));
    }
    return problem(405, "Method not allowed");
  }

  /**
   * W6-8 · PUT /guests/celebrations/{id}/guests/{guestId}/phone (guest-rsvp 1.17.0, `changeGuestPhone`) with the server's rules: E.164 after
   * stripping spaces, dots, dashes and parentheses (422 `field: "phone"`), a blank string or an extra field is 422, null removes the phone
   * unless it is the only contact (422 `CONTACT_REQUIRED`), the same number again changes nothing. A real change closes the chats built on
   * the previous number: the list loses its `whatsappStatus`, and unopened sends are no longer reused.
   */
  function changePhone(guest: MockGuest, method: string, body: Record<string, unknown>): MockResponse {
    if (method !== "PUT") return problem(405, "Method not allowed");
    if (Object.keys(body).some((key) => key !== "phone") || !("phone" in body)) return problem(422, "Only phone is accepted", { code: "VALIDATION_FAILED", field: "phone" });
    const raw = body["phone"];
    if (raw !== null && typeof raw !== "string") return problem(422, "phone must be E.164 or null", { code: "VALIDATION_FAILED", field: "phone" });
    const phone = raw === null ? null : raw.replace(/[\s.()-]/g, "");
    if (phone !== null && !/^\+[1-9][0-9]{7,14}$/.test(phone)) return problem(422, "phone must be E.164", { code: "VALIDATION_FAILED", field: "phone" });
    if (phone === null && !guest.email) return problem(422, "A guest without e-mail keeps a phone: provide another phone instead", { code: "CONTACT_REQUIRED", field: "phone" });
    if (guest.phone !== phone) {
      guest.phone = phone;
      delete (guest as { whatsappStatus?: unknown }).whatsappStatus;
      for (const [sendId, send] of state.whatsapp.sends) if (send.guestId === guest.id) state.whatsapp.sends.delete(sendId);
    }
    return json(200, guestBody(guest), NO_STORE);
  }

  function whatsappCelebrationRoutes(request: MockRequest, rest: string, method: string, body: Record<string, unknown>): MockResponse | undefined {
    const route = /^invitations\/whatsapp\/(preview|links|sends\/([^/]+)\/opened)$/.exec(rest);
    if (!route) return undefined;
    const engine = options.whatsapp;
    if (!engine) return featureOff();
    if (method !== "POST") return problem(405, "Method not allowed");
    const wa = state.whatsapp;
    if (route[2]) {
      const send = wa.sends.get(route[2]);
      if (!send) return problem(404, "Not found");
      const guest = state.guests.get(send.guestId);
      if (!send.openedAt) { send.openedAt = now().toISOString(); if (guest) guest.whatsappStatus = { status: "OPENED_IN_WHATSAPP", lastCase: send.case, openedAt: send.openedAt }; }
      return { status: 204, headers: NO_STORE };
    }
    const messageCase = body["case"];
    if (typeof messageCase !== "string" || !HOST_CASES.includes(messageCase)) return problem(422, "case must be a HOST_* case", { code: "VALIDATION_FAILED", field: "case" });
    const ref = body["templateRef"]; const edited = body["text"];
    if (ref !== undefined && ref !== null && edited !== undefined && edited !== null) return problem(422, "templateRef or text, not both", { code: "VALIDATION_FAILED", field: "text" });
    if (typeof edited === "string") { const bad = checkText(engine, messageCase, edited, "text"); if (bad) return bad; }
    const template = typeof edited === "string" ? undefined : resolveHostTemplate(engine, messageCase, ref ?? undefined);
    if (typeof edited !== "string" && !template) return problem(422, "Unknown template for this case", { code: "UNKNOWN_TEMPLATE", field: "templateRef" });
    const origin = options.webOrigin ?? "http://localhost:3000";
    if (route[1] === "preview") {
      const guestId = body["guestId"];
      const guest = typeof guestId === "string" ? state.guests.get(guestId) : undefined;
      if (typeof guestId === "string" && !guest) return problem(404, "Not found");
      const locale = guest ? guestLocale(guest) : "es-BO";
      const text = textFor(engine, messageCase, template, typeof edited === "string" ? edited : undefined, locale, messageValues(guest, locale, `${origin}/c/${slug}/rsvp/•••`));
      return json(200, { case: messageCase, text, locale, templateRef: template?.ref ?? null, templateVersion: template?.version ?? null }, NO_STORE);
    }
    const key = request.headers["idempotency-key"];
    if (!key || !/^[!-~]{1,128}$/.test(key)) return problem(422, "Idempotency-Key is required", { code: "VALIDATION_FAILED", field: "Idempotency-Key" });
    const audience = body["audience"]; const ids = body["guestIds"];
    if (audience !== "ALL" && audience !== "PENDING" && audience !== "SELECTED") return problem(422, "audience must be ALL, PENDING or SELECTED", { code: "VALIDATION_FAILED", field: "audience" });
    if (audience === "SELECTED" && (!Array.isArray(ids) || ids.length < 1 || ids.length > 500)) return problem(422, "guestIds: 1 to 500, required with SELECTED", { code: "VALIDATION_FAILED", field: "guestIds" });
    if (audience !== "SELECTED" && ids !== undefined) return problem(422, "guestIds is only for SELECTED", { code: "VALIDATION_FAILED", field: "guestIds" });
    if (audience === "SELECTED" && (ids as string[]).some((id) => !state.guests.has(id))) return problem(404, "Not found");
    const fingerprint = JSON.stringify([messageCase, ref ?? null, edited ?? null, audience, [...((ids as string[] | undefined) ?? [])].sort()]);
    const replay = wa.batches.get(key);
    if (replay) return replay.fingerprint === fingerprint ? json(200, replay.answer, NO_STORE) : problem(409, "The Idempotency-Key was used for another request", { code: "IDEMPOTENCY_KEY_REUSED" });
    if (!wa.published) return problem(409, "The invitation is not published", { code: "CELEBRATION_NOT_PUBLISHED" });
    const candidates = [...state.guests.values()].filter((g) => audience === "ALL" || (audience === "PENDING" ? g.status === "PENDING" : (ids as string[]).includes(g.id)));
    const expiresAt = new Date(now().getTime() + wa.linkTtlMs).toISOString();
    const items = candidates.map((guest) => {
      const locale = guestLocale(guest);
      const reason = !guest.phone ? "NO_PHONE" : wa.optedOut.has(guest.id) ? "OPTED_OUT" : wa.limited.has(guest.id) ? "LIMIT" : undefined;
      if (reason) return { guestId: guest.id, sendId: null, displayName: guest.name, locale, whatsappUrl: null, expiresAt: null, reason };
      // A guest with an unopened link of the case gets the same send again (the server's rule); otherwise a new send and credential.
      const reuse = [...wa.sends.entries()].find(([, send]) => send.guestId === guest.id && send.case === messageCase && !send.openedAt && Date.parse(send.expiresAt) > now().getTime());
      wa.counter += 1;
      const sendId = reuse?.[0] ?? uuid(4000 + wa.counter);
      if (!reuse) wa.sends.set(sendId, { guestId: guest.id, case: messageCase, expiresAt, openedAt: null });
      const credential = `w6c${String(wa.counter).padStart(40, "0")}`;
      const text = textFor(engine, messageCase, template, typeof edited === "string" ? edited : undefined, locale, messageValues(guest, locale, `${origin}/c/${slug}/rsvp/${credential}`));
      return { guestId: guest.id, sendId, displayName: guest.name, locale, whatsappUrl: engine.link({ phone: guest.phone, text }), expiresAt: reuse?.[1].expiresAt ?? expiresAt };
    });
    if (items.length > 0 && items.every((item) => item.reason === "LIMIT")) return problem(429, "Invitation limit reached", { code: "INVITATION_LIMIT_REACHED" });
    const expiries = items.flatMap((item) => (item.expiresAt ? [item.expiresAt] : [])).sort();
    wa.counter += 1;
    const answer = { batchId: uuid(5000 + wa.counter), case: messageCase, templateRef: template?.ref ?? null, templateVersion: template?.version ?? null, items, expiresAt: expiries[0] ?? null };
    wa.batches.set(key, { fingerprint, answer });
    return json(200, answer, NO_STORE);
  }

  /**
   * W4-7 · provider-catalog 3.19.0 routes of the provider portal, from the contract and the service's observable rules: owner only (a host
   * JWT here; no bearer is 401), If-Match on PUT (428 without it, 412 TEMPLATE_VERSION_CONFLICT with a stale one), 422 UNKNOWN_TEMPLATE_VARIABLE
   * with `allowed`, CONTACT_IN_TEXT, TEMPLATE_LIMIT (10 per case) and TEMPLATE_OFFER_LIMIT (3 offered per case), and DELETE of the default
   * going back to DOne's. Answers never carry a phone or a link; the quote detail carries `contact.whatsapp` in E.164 or null.
   */
  function providerRoutes(request: MockRequest, method: string, path: string, query: URLSearchParams, bodyOf: () => Record<string, unknown>): MockResponse | undefined {
    const provider = state.provider;
    const cases = Object.keys(PROVIDER_CASE_VARIABLES) as MockProviderCase[];
    const isCase = (value: unknown): value is MockProviderCase => typeof value === "string" && (cases as string[]).includes(value);
    const libraryView = (item: MockLibraryTemplate, locale?: string) => ({
      templateRef: `done:${item.id}`, id: item.id, version: item.version, case: item.case, default: item.default,
      name: locale ? { [locale]: item.name[locale] ?? "" } : item.name, text: locale ? { [locale]: item.text[locale] ?? "" } : item.text
    });
    if (method === "GET" && path === "/providers/message-library") {
      const messageCase = query.get("case"); const locale = query.get("locale") ?? undefined;
      if ((messageCase !== null && !isCase(messageCase)) || (locale !== undefined && !["es-BO", "en-US", "pt-BR"].includes(locale))) return problem(422, "Validation failed", { code: "VALIDATION_FAILED" });
      return json(200, { items: provider.library.filter((item) => isCase(item.case) && (messageCase === null || item.case === messageCase)).map((item) => libraryView(item, locale)) }, { "cache-control": "public, max-age=300" });
    }
    if (method === "GET" && path === `/providers/${MOCK_PROVIDER_SLUG}/contact-templates`) {
      const messageCase = query.get("messageCase") ?? "PROVIDER_INBOUND_PRODUCT"; const locale = query.get("locale") ?? "es-BO";
      if (!messageCase.startsWith("PROVIDER_INBOUND_") || !isCase(messageCase)) return problem(422, "Validation failed", { code: "VALIDATION_FAILED" });
      const done = provider.library.find((item) => item.case === messageCase && item.default);
      const offered = [...provider.templates.values()].filter((item) => item.case === messageCase && item.offerToClients);
      const pick = (texts: Readonly<Record<string, string>>): string => texts[locale] ?? Object.values(texts)[0] ?? "";
      const items = [...offered.map((item) => ({ templateRef: item.templateRef, source: "own", name: item.name, text: pick(item.texts) })), ...(done ? [{ templateRef: `done:${done.id}`, source: "done", name: pick(done.name), text: pick(done.text) }] : [])];
      const chosen = provider.defaults[messageCase];
      const defaultText = items.find((item) => item.templateRef === chosen)?.text ?? (done ? pick(done.text) : "");
      return json(200, { messageCase, locale, default: { templateRef: chosen ?? (done ? `done:${done.id}` : null), text: defaultText }, items });
    }
    const base = `/providers/${MOCK_PROVIDER_ID}`;
    if (!path.startsWith(`${base}/message-templates`) && !path.startsWith(`${base}/quotes`)) return undefined;
    if (!isHostBearer(request.headers["authorization"])) return problem(401, "Unauthorized", { code: "UNAUTHENTICATED" });
    const list = () => ({ items: [...provider.templates.values()], defaults: { ...provider.defaults }, library: provider.library.filter((item) => isCase(item.case)).map((item) => libraryView(item)) });
    if (method === "GET" && path === `${base}/quotes`) return json(200, { items: [...provider.quotes.values()].map(({ contact: _contact, message: _message, leadId: _leadId, ...summary }) => summary), nextCursor: null });
    const quote = /^\/providers\/[^/]+\/quotes\/([^/]+)$/.exec(path)?.[1];
    if (method === "GET" && quote) { const found = provider.quotes.get(quote); return found ? json(200, found, { "cache-control": "no-store" }) : problem(404, "Not found", { code: "QUOTE_NOT_FOUND" }); }
    if (method === "GET" && path === `${base}/message-templates`) return json(200, list());
    const validate = (body: Record<string, unknown>, messageCase: MockProviderCase, ownId?: string): MockResponse | undefined => {
      const name = body["name"]; const texts = body["texts"]; const offer = body["offerToClients"] ?? false;
      if (typeof name !== "string" || name.trim() === "" || name.length > 60) return problem(422, "Validation failed", { code: "VALIDATION_FAILED", details: { field: "name" } });
      if (!texts || typeof texts !== "object" || Object.keys(texts).length === 0) return problem(422, "Validation failed", { code: "VALIDATION_FAILED", details: { field: "texts" } });
      for (const [locale, text] of Object.entries(texts as Record<string, unknown>)) {
        const field = `texts.${locale}`;
        if (!["es-BO", "en-US", "pt-BR"].includes(locale) || typeof text !== "string" || text.trim() === "" || text.length > 600) return problem(422, "Validation failed", { code: "VALIDATION_FAILED", details: { field } });
        const allowed = PROVIDER_CASE_VARIABLES[messageCase];
        const unknown = [...text.matchAll(/\{([^{}]*)\}/gu)].map((match) => match[1] ?? "").find((variable) => !allowed.includes(variable));
        if (unknown !== undefined) return problem(422, "Unknown template variable", { code: "UNKNOWN_TEMPLATE_VARIABLE", details: { field, variable: `{${unknown}}`, allowed: allowed.map((variable) => `{${variable}}`) } });
        const contact = /(?:\+?\d[\d\s-]{6,}\d)|(?:https?:\/\/|www\.)\S+/u.exec(text.replace(/\{[^{}]*\}/gu, " "))?.[0];
        if (contact) return problem(422, "Contact in text", { code: "CONTACT_IN_TEXT", details: { field, fragment: contact } });
      }
      if (typeof offer !== "boolean" || (offer && !messageCase.startsWith("PROVIDER_INBOUND_"))) return problem(422, "Validation failed", { code: "VALIDATION_FAILED", details: { field: "offerToClients" } });
      if (offer && [...provider.templates.values()].filter((item) => item.case === messageCase && item.offerToClients && item.id !== ownId).length >= 3) return problem(422, "Offer limit", { code: "TEMPLATE_OFFER_LIMIT" });
      return undefined;
    };
    if (method === "POST" && path === `${base}/message-templates`) {
      const body = bodyOf(); const messageCase = body["case"];
      if (!isCase(messageCase)) return problem(422, "Validation failed", { code: "VALIDATION_FAILED", details: { field: "case" } });
      const refused = validate(body, messageCase); if (refused) return refused;
      if ([...provider.templates.values()].filter((item) => item.case === messageCase).length >= 10) return problem(422, "Template limit", { code: "TEMPLATE_LIMIT" });
      provider.created += 1;
      const id = `00000000-0000-4000-8000-${String(700 + provider.created).padStart(12, "0")}`; const at = now().toISOString();
      const created: MockOwnTemplate = { id, templateRef: `own:${id}`, case: messageCase, name: String(body["name"]).trim(), texts: Object.fromEntries(Object.entries(body["texts"] as Record<string, string>).map(([key, value]) => [key, value.trim()])), offerToClients: body["offerToClients"] === true, version: 1, createdAt: at, updatedAt: at };
      provider.templates.set(id, created);
      return json(201, created);
    }
    const defaultCase = /^\/providers\/[^/]+\/message-templates\/defaults\/([^/]+)$/.exec(path)?.[1];
    if (method === "PUT" && defaultCase) {
      if (!isCase(defaultCase)) return problem(422, "Validation failed", { code: "VALIDATION_FAILED" });
      const ref = bodyOf()["templateRef"];
      if (ref === null) { delete provider.defaults[defaultCase]; return json(200, { case: defaultCase, templateRef: null }); }
      const own = typeof ref === "string" && ref.startsWith("own:") ? provider.templates.get(ref.slice(4)) : undefined;
      const done = typeof ref === "string" && ref.startsWith("done:") ? provider.library.find((item) => `done:${item.id}` === ref) : undefined;
      if ((own?.case ?? done?.case) !== defaultCase) return problem(422, "Validation failed", { code: "VALIDATION_FAILED", details: { field: "templateRef" } });
      provider.defaults[defaultCase] = ref as string;
      return json(200, { case: defaultCase, templateRef: ref });
    }
    const templateId = /^\/providers\/[^/]+\/message-templates\/([^/]+)$/.exec(path)?.[1];
    if (templateId && (method === "PUT" || method === "DELETE")) {
      const found = provider.templates.get(templateId);
      if (!found) return problem(404, "Not found", { code: "TEMPLATE_NOT_FOUND" });
      if (method === "DELETE") {
        provider.templates.delete(templateId);
        if (provider.defaults[found.case] === found.templateRef) delete provider.defaults[found.case];
        return { status: 204 };
      }
      const match = request.headers["if-match"];
      if (!match) return problem(428, "If-Match required", { code: "IF_MATCH_REQUIRED" });
      if (match.replace(/"/gu, "") !== String(found.version)) return problem(412, "Version conflict", { code: "TEMPLATE_VERSION_CONFLICT", details: { currentVersion: found.version } });
      const body = bodyOf();
      if (body["case"] !== undefined && body["case"] !== found.case) return problem(422, "Validation failed", { code: "VALIDATION_FAILED", details: { field: "case" } });
      const refused = validate(body, found.case, found.id); if (refused) return refused;
      const next: MockOwnTemplate = { ...found, name: String(body["name"]).trim(), texts: { ...(body["texts"] as Record<string, string>) }, offerToClients: body["offerToClients"] === true, version: found.version + 1, updatedAt: now().toISOString() };
      provider.templates.set(found.id, next);
      return json(200, next);
    }
    return problem(404, "Not found");
  }

  function handle(request: MockRequest): MockResponse {
    state.log.push(request);
    const url = new URL(request.path, "http://gateway.test");
    const path = url.pathname;
    const query = url.searchParams;
    const method = request.method.toUpperCase();
    const forced = state.failNext.shift();
    if (forced) return forced;
    const bodyOf = (): Record<string, unknown> => (request.body && typeof request.body === "object" ? request.body as Record<string, unknown> : {});

    // ---- provider-catalog 3.19.0 (W4-7): the provider's WhatsApp templates, DOne's library, contact-templates and contact.whatsapp ----
    const providerReply = providerRoutes(request, method, path, query, bodyOf);
    if (providerReply) return providerReply;

    // ---- public celebration read (celebration-site-service) ----
    if (method === "GET" && path === `/celebrations/public/${slug}`) {
      return json(200, {
        celebrationId, slug, locale: "es-BO", availableLocales: ["es-BO", "en-US"],
        eventType: { code: "WEDDING", name: "Boda", hostRoles: [{ role: "BRIDE", label: "Novia" }, { role: "GROOM", label: "Novio" }] },
        enabledSections: ["story", "schedule", "rsvp"], timeZone, currency: "BOB", templateId: null,
        content: { title: "Ana y Luis", eventDate: "2026-12-19T23:00:00.000Z", venueName: "Hacienda El Prado", hosts: { BRIDE: "Ana", GROOM: "Luis" }, hostContact: { email: "anayluis@example.com", phone: "+59171234567", consentPublic: true } }, localTimes: {}, rsvpDeadline: state.deadline, publishedAt: "2026-10-17T12:00:00.000Z", version: 5
      });
    }
    if (method === "GET" && path === "/celebrations/public") return json(200, { items: [{ slug, updatedAt: "2026-10-17T12:00:00.000Z", supportedLocales: ["es-BO", "en-US"] }] });
    if (method === "GET" && path.startsWith("/celebrations/public/")) return problem(404, "Not found");
    if (method === "GET" && path === "/celebrations/event-types") return json(200, { items: [{ code: "WEDDING", locale: "es-BO", name: "Boda", description: "Ceremonia", hostRoles: [{ role: "BRIDE", label: "Novia" }, { role: "GROOM", label: "Novio" }], enabledSections: ["story", "schedule", "rsvp"], requiredFieldsForPublish: ["title"], compatibleTemplateTags: ["wedding"] }] });
    if (method === "GET" && (path === `/celebrations/${celebrationId}` || path === "/celebrations")) {
      const celebration = {
        id: celebrationId, slug, ownerId: "u-host", organizationId: null, eventTypeCode: "WEDDING", status: "PUBLISHED", version: 3, defaultLocale: "es-BO", supportedLocales: ["es-BO", "en-US"], timeZone, currency: "BOB",
        content: { title: "Ana y Luis", eventDate: "2026-12-19T23:00:00.000Z", venueName: "Hacienda El Prado", hosts: { BRIDE: "Ana", GROOM: "Luis" } }, translations: {},
        settings: { giftReservationMode: "RESTRICTED", unregisteredRsvpMode: state.unregisteredMode, extraCompanionMode: "RESTRICTED", externalGiftMode: "RESTRICTED", rsvpDeadline: state.deadline, partnerPriorityEnabled: false, settingsVersion: 1, effectiveFrom: "2026-10-17T00:00:00Z" },
        templateId: null, collaborators: [], publishedAt: "2026-10-17T12:00:00.000Z", createdAt: "2026-10-17T00:00:00Z", updatedAt: "2026-10-17T00:00:00Z", access: "MANAGE", localTimes: {},
        // Contract 1.4.0 (M10 / D-1): required; the demo celebration keeps the default (not offered to search engines).
        searchIndexing: false
      };
      return json(200, path === "/celebrations" ? { items: [celebration] } : celebration);
    }

    // provider-catalog 3.6.0 (R3, §5.5): what the host assistant of «Agregar regalo» reads. No photo (null) so a visual run never leaves the machine.
    if (method === "GET" && path === "/providers/geo") return json(200, { country: "BO", items: [{ slug: "santa-cruz", name: "Santa Cruz de la Sierra", department: "Santa Cruz", departmentCode: "SC", capital: true }, { slug: "la-paz", name: "La Paz", department: "La Paz", departmentCode: "LP", capital: true }] });
    if (method === "GET" && path === "/providers/gift-ideas") {
      const idea = (code: string, es: string, en: string) => ({ code, name: es, names: { "es-BO": es, "en-US": en }, categories: [], eventTypes: [], priceHintMinor: null, active: true });
      return json(200, { items: [idea("DINNERWARE_SET", "Juego de vajilla", "Dinnerware set"), idea("CAKE", "Torta o repostería", "Cake or pastries")] }, { "cache-control": "public, max-age=300" });
    }
    // provider-catalog 3.22.0 (D-11): the products a gift can be, and the ideas that are shortcuts to them. The same three products in both.
    const giftCard = (listingId: string, title: string, amountMinor: number) => ({ listingId, title, photo: null, price: { amountMinor, currency: "BOB" }, stock: "AVAILABLE", variants: [], provider: { name: "Dulce Sol", slug: "dulce-sol", verified: true }, deliversToCity: true, leadTimeDays: 3, shippingCostMinor: 0, destinations: ["PRODUCT_PAGE", "WHATSAPP"], featured: false });
    const plates = [giftCard("00000000-0000-4000-8000-0000000000a1", "Juego de platos dorados", 30_000), giftCard("00000000-0000-4000-8000-0000000000a2", "Vajilla de porcelana", 90_000)];
    const cakes = [giftCard("00000000-0000-4000-8000-0000000000a3", "Torta de bodas", 45_000)];
    if (method === "GET" && path === "/listings/gift-catalog") {
      const items = [...plates.map((card) => ({ ...card, category: "TABLEWARE", giftIdeas: ["DINNERWARE_SET"] })), ...cakes.map((card) => ({ ...card, category: "PASTRY", giftIdeas: ["CAKE"] }))];
      return json(200, { items, total: items.length, nextCursor: null }, { "cache-control": "public, max-age=30" });
    }
    if (method === "GET" && path === "/providers/gift-ideas/recommendations") {
      const idea = (code: string, name: string, products: typeof plates) => ({ idea: { code, name }, productCount: products.length, priceRange: { minMinor: Math.min(...products.map((item) => item.price.amountMinor)), maxMinor: Math.max(...products.map((item) => item.price.amountMinor)), currency: "BOB" }, products, nextOffset: null });
      return json(200, { eventType: "WEDDING", city: null, scope: "EVENT_TYPE", items: [idea("DINNERWARE_SET", "Juego de vajilla", plates), idea("CAKE", "Torta o repostería", cakes)] }, { "cache-control": "public, max-age=60" });
    }

    // Contract 1.3.0 (A18): the demo celebration is PUBLISHED and its public page (/celebrations/public/{slug}, above) exists, so it is LIVE (and not hidden by moderation: `moderation` is null, contract 1.6.0).
    if (method === "GET" && path === `/celebrations/${celebrationId}/public-page`) {
      return json(200, { celebrationId, status: "PUBLISHED", state: "LIVE", version: 3, publicVersion: 3, moderation: null }, { "cache-control": "no-store" });
    }

    // ---- guest surface: opaque token as Bearer ----
    if (path === "/rsvp/resolve" && method === "POST") {
      const found = guestByToken(wellFormedToken(request.headers["authorization"]));
      return found ? json(200, { celebrationId, slug }, { "cache-control": "no-store" }) : problem(401, "Unauthorized");
    }
    const settings = /^\/rsvp\/celebrations\/([^/]+)\/public-settings$/.exec(path);
    if (settings && method === "GET") {
      const open = settings[1] === celebrationId && state.unregisteredMode === "AUTO_ACCEPT";
      return json(200, { unregisteredRsvpMode: open ? "AUTO_ACCEPT" : "RESTRICTED", publicRegistrationEnabled: open }, { "cache-control": "no-store" });
    }
    const guestRoute = /^\/rsvp\/celebrations\/([^/]+)\/(guest|rsvp|unregistered)$/.exec(path);
    if (guestRoute) {
      const [, id, kind] = guestRoute;
      state.guestCalls += 1;
      if (options.rateLimitAfter !== undefined && state.guestCalls > options.rateLimitAfter) return { ...problem(429, "Too many requests"), headers: { "content-type": "application/problem+json", "retry-after": "17" } };
      if (kind === "unregistered") {
        if (method !== "POST") return problem(404, "Not found");
        if (state.unregisteredMode !== "AUTO_ACCEPT" || id !== celebrationId) return problem(403, "Public registration is not available");
        const key = request.headers["idempotency-key"];
        if (!key) return problem(422, "Idempotency-Key is required", { field: "Idempotency-Key" });
        const body = bodyOf();
        if (body["consent"] !== true) return problem(422, "Consent is required", { field: "consent" });
        if (typeof body["name"] !== "string" || !body["name"].trim()) return problem(422, "name is required", { field: "name" });
        if (typeof body["email"] !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body["email"])) return problem(422, "email is invalid", { field: "email" });
        const fingerprint = JSON.stringify(body);
        const seen = state.idempotent.get(`reg:${key}`);
        if (seen) return seen.fingerprint === fingerprint ? json(201, { receipt: "ACCEPTED", replayed: true, accessToken: null }) : problem(409, "Idempotency-Key reused with a different body", { code: "IdempotencyConflict" });
        const guest = addGuest({ name: String(body["name"]), email: String(body["email"]), allowedCompanions: 0, token: base64Url(), tokenExpiresAt: new Date(now().getTime() + 7 * 86_400_000).toISOString() });
        applyRsvp(guest, { status: "CONFIRMED", requestedCompanions: Number(body["requestedCompanions"] ?? 0), dietaryNotes: (body["dietaryNotes"] as string | null | undefined) ?? null, message: (body["message"] as string | null | undefined) ?? null });
        const response = json(201, { receipt: "ACCEPTED", replayed: false, accessToken: { token: guest.token, expiresAt: guest.tokenExpiresAt } }, { "cache-control": "no-store", "referrer-policy": "no-referrer" });
        state.idempotent.set(`reg:${key}`, { fingerprint, response });
        return response;
      }
      const token = wellFormedToken(request.headers["authorization"]);
      const guest = guestByToken(token);
      if (!guest) return problem(401, "Unauthorized");
      if (id !== celebrationId) return problem(404, "Not found");
      const noStore = { "cache-control": "no-store", "referrer-policy": "no-referrer" };
      if (kind === "guest") return method === "GET" ? json(200, { guestId: guest.id, celebrationId, name: guest.name, allowedCompanions: guest.allowedCompanions, preferredLocale: null }, noStore) : problem(404, "Not found");
      if (method === "GET") return json(200, rsvpState(guest), noStore);
      if (method !== "POST" && method !== "PATCH") return problem(404, "Not found");
      const parsed = parseRsvpBody(request.body);
      if (!parsed.ok) return problem(422, `Invalid ${parsed.field}`, { field: parsed.field });
      if (dueClosed()) return closedProblem();
      if (method === "POST" && guest.status !== "PENDING") {
        const key = request.headers["idempotency-key"];
        const seen = key ? state.idempotent.get(`rsvp:${guest.id}:${key}`) : undefined;
        if (seen && seen.fingerprint === JSON.stringify(request.body)) return json(201, rsvpState(guest), noStore);
        return problem(409, "RSVP already exists", { code: "RsvpAlreadyExists" });
      }
      const before = JSON.stringify([guest.status, guest.dietaryNotes, guest.message, guest.requestedCompanions]);
      applyRsvp(guest, parsed.value);
      if (before === JSON.stringify([guest.status, guest.dietaryNotes, guest.message, guest.requestedCompanions])) guest.version -= 1;
      const key = request.headers["idempotency-key"];
      if (key) state.idempotent.set(`rsvp:${guest.id}:${key}`, { fingerprint: JSON.stringify(request.body), response: json(200, null) });
      state.pendingEvents += 1;
      return json(method === "POST" ? 201 : 200, rsvpState(guest), noStore);
    }

    // ---- host surface (JWT) ----
    const account = whatsappAccountRoutes(request, path, query, method, bodyOf());
    if (account) return account;
    const hostMatch = /^\/guests\/celebrations\/([^/]+)\/(.+)$/.exec(path);
    const notifMatch = /^\/notifications\/celebrations\/([^/]+)\/(.+)$/.exec(path);
    if (hostMatch || notifMatch) {
      if (!isHostBearer(request.headers["authorization"])) return problem(401, "Unauthorized");
      const [, id, rest = ""] = (hostMatch ?? notifMatch)!;
      if (id !== celebrationId) return problem(404, "Not found");
      if (notifMatch) {
        const prefsView = () => ({ channels: { ...state.preferences }, eventTypes: { ...state.eventTypes }, quietHours: state.quietHours ? { ...state.quietHours, source: "RECIPIENT" } : { start: 22, end: 8, source: "DEFAULT" } });
        if (rest === "preferences") {
          if (method === "GET") return json(200, prefsView());
          if (method === "PATCH") {
            const body = bodyOf();
            Object.assign(state.preferences, (body["channels"] as Record<string, boolean> | undefined) ?? {});
            Object.assign(state.eventTypes, (body["eventTypes"] as Record<string, boolean> | undefined) ?? {});
            if ("quietHours" in body) state.quietHours = body["quietHours"] as { start: number; end: number } | null;
            return json(200, prefsView());
          }
        }
        if (rest === "notifications" && method === "GET") return json(200, { items: state.notifications });
        const readMatch = /^notifications\/([^/]+)\/read$/.exec(rest);
        if (readMatch && method === "POST") {
          const item = (state.notifications as { id: string; readAt: string | null }[]).find((entry) => entry.id === readMatch[1]);
          if (!item) return problem(404, "Not found");
          item.readAt ??= now().toISOString();
          return json(200, { id: item.id, readAt: item.readAt });
        }
        if (rest === "recipients" && method === "PUT") { state.recipientSyncs += 1; return json(200, { total: state.guests.size, synced: state.guests.size, skipped: 0, rejected: 0 }); }
        if (rest === "devices" && method === "GET") return json(200, { items: state.devices });
        if (rest === "devices" && method === "POST") { const device = { id: uuid(700 + state.devices.length), installationId: bodyOf()["installationId"], projectId: uuid(1), platform: bodyOf()["platform"], version: 1, status: "ACTIVE", createdAt: now().toISOString(), updatedAt: now().toISOString() }; state.devices.push(device); return json(201, device); }
        return problem(404, "Not found");
      }
      const whatsappRoute = hostMatch ? whatsappCelebrationRoutes(request, rest, method, bodyOf()) : undefined;
      if (whatsappRoute) return whatsappRoute;
      const emailRoute = /^invitations\/email\/(preview|send|status)$/.exec(rest);
      if (hostMatch && emailRoute) {
        const mail = state.email;
        const op = emailRoute[1];
        if (mail.off === "404") return problem(404, "Not found");
        // Same body the service builds for a 5xx: generic title, the domain error code.
        if (mail.off === "503") return { status: 503, headers: { "content-type": "application/problem+json" }, body: { type: "https://rsvp.example/problems/DependencyUnavailable", title: "Service temporarily unavailable", status: 503, code: "DependencyUnavailable" } };
        if (op === "status") {
          if (method !== "GET") return problem(405, "Method not allowed");
          const limit = Number(query.get("limit") ?? 1000); const offset = Number(query.get("offset") ?? 0);
          if (!Number.isInteger(limit) || limit < 1 || limit > 5000 || !Number.isInteger(offset) || offset < 0) return problem(422, "limit 1-5000, offset >= 0", { field: "limit" });
          // One entry per live guest ordered by guestId, NONE included.
          const rows = [...state.guests.values()].sort((x, y) => x.id.localeCompare(y.id)).map((g) => ({ guestId: g.id, ...(mail.status.get(g.id) ?? { status: "NONE", lastSentAt: null, sendCount: 0 }) }));
          return json(200, rows.slice(offset, offset + limit));
        }
        if (method !== "POST") return problem(405, "Method not allowed");
        const body = bodyOf();
        const extra = Object.keys(body).filter((key) => !["audience", "guestIds", ...(op === "send" ? ["idempotencyKey"] : [])].includes(key));
        const audience = body["audience"];
        if (extra.length > 0) return problem(422, `unknown field ${extra[0]}`, { field: extra[0] });
        if (audience !== "ALL" && audience !== "PENDING" && audience !== "SELECTED") return problem(422, "audience must be ALL, PENDING or SELECTED", { field: "audience" });
        const ids = body["guestIds"];
        const uuidV = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (audience === "SELECTED" && (!Array.isArray(ids) || ids.length < 1 || ids.length > 500 || new Set(ids).size !== ids.length || ids.some((id) => typeof id !== "string" || !uuidV.test(id)))) return problem(422, "guestIds: 1 to 500 unique uuids, required with SELECTED", { field: "guestIds" });
        if (audience !== "SELECTED" && ids !== undefined) return problem(422, "guestIds is only for SELECTED", { field: "guestIds" });
        if (audience === "SELECTED" && (ids as string[]).some((id) => !state.guests.has(id))) return problem(404, "Not found");
        // The plan is computed like the service: audience, then address, unsubscribed, bounced, cooldown, and the quota cut.
        const candidates = [...state.guests.values()].filter((g) => audience === "ALL" || (audience === "PENDING" ? g.status === "PENDING" : (ids as string[]).includes(g.id)));
        const skipped = { noEmail: 0, unsubscribed: 0, bounced: 0, limitReached: 0, alreadySentRecently: 0 };
        const eligible: MockGuest[] = [];
        const room = Math.max(0, Math.min(mail.perDayRemaining, mail.perCelebrationRemaining));
        for (const guest of candidates) {
          const row = mail.status.get(guest.id);
          const recently = row?.lastSentAt && now().getTime() - Date.parse(row.lastSentAt) < mail.resendCooldownSeconds * 1000 && ["QUEUED", "SENT", "DELIVERED"].includes(row.status);
          if (!guest.email) skipped.noEmail += 1;
          else if (mail.unsubscribed.has(guest.id)) skipped.unsubscribed += 1;
          else if (mail.bounced.has(guest.id) || row?.status === "BOUNCED") skipped.bounced += 1;
          else if (recently) skipped.alreadySentRecently += 1;
          else if (eligible.length >= room) skipped.limitReached += 1;
          else eligible.push(guest);
        }
        if (op === "preview") {
          const masked = (email: string): string => { const [local = "", host = ""] = email.split("@"); const dot = host.indexOf("."); return `${local.slice(0, 1)}\u2022\u2022\u2022@${host.slice(0, 1)}\u2022\u2022\u2022${dot >= 0 ? host.slice(dot) : ""}`; };
          return json(200, { total: candidates.length, eligible: eligible.length, skipped, recipients: eligible.slice(0, 500).map((g) => ({ guestId: g.id, displayName: g.name, emailMasked: masked(g.email ?? "") })), limits: { perCelebrationRemaining: mail.perCelebrationRemaining, perDayRemaining: mail.perDayRemaining, resendCooldownSeconds: Math.max(60, mail.resendCooldownSeconds) } });
        }
        // Send: the claim of the access token decides, so a token issued before verifying stays refused until it is refreshed.
        const claim = (() => { const raw = (request.headers["authorization"] ?? "").replace(/^Bearer /, "").split("."); if (raw.length !== 3) return mail.verified; try { return JSON.parse(Buffer.from(raw[1] ?? "", "base64url").toString("utf8"))["email_verified"] === true; } catch { return false; } })();
        if (mail.claimRequired && !claim) return problem(403, "Verify your email before sending invitations", { code: "EMAIL_VERIFICATION_REQUIRED" });
        if (!mail.published) return problem(409, "The invitation is not published", { code: "CELEBRATION_NOT_PUBLISHED" });
        const key = body["idempotencyKey"];
        if (typeof key !== "string" || !/^[!-~]{8,128}$/.test(key)) return problem(422, "idempotencyKey: 8-128 printable characters", { field: "idempotencyKey" });
        const fingerprint = JSON.stringify([audience, [...((ids as string[] | undefined) ?? [])].sort()]);
        const replay = mail.sends.get(key);
        if (replay) return replay.fingerprint === fingerprint ? json(202, replay.answer) : problem(409, "The idempotencyKey was used for another request", { code: "IDEMPOTENCY_KEY_REUSED" });
        if (eligible.length === 0 && skipped.limitReached > 0) return problem(429, "Invitation limit reached", { code: "INVITATION_LIMIT_REACHED" });
        mail.batches += 1;
        const accepted = { batchId: uuid(800 + mail.batches), queued: eligible.length };
        for (const guest of eligible) { const row = mail.status.get(guest.id); mail.status.set(guest.id, { status: "QUEUED", lastSentAt: now().toISOString(), sendCount: (row?.sendCount ?? 0) + 1 }); }
        mail.perDayRemaining -= eligible.length; mail.perCelebrationRemaining -= eligible.length;
        mail.sends.set(key, { fingerprint, answer: accepted });
        return json(202, accepted);
      }
      if (rest === "guest-summary" && method === "GET") {
        const all = [...state.guests.values()];
        return json(200, { celebrationId, total: all.length, confirmed: all.filter((g) => g.status === "CONFIRMED").length, declined: all.filter((g) => g.status === "DECLINED").length, pending: all.filter((g) => g.status === "PENDING").length, companions: all.reduce((sum, g) => sum + g.approvedCompanions, 0), freshness: freshness(), openCompanionRequests: [...state.requests.values()].filter((r) => r.status === "PENDING_REVIEW").length });
      }
      if (rest === "guest-list" && method === "GET") {
        const status = query.get("status"); const search = (query.get("search") ?? "").toLowerCase(); const group = query.get("groupId");
        const limit = Number(query.get("limit") ?? 50); const offset = Number(query.get("offset") ?? 0);
        if (status && !["PENDING", "CONFIRMED", "DECLINED"].includes(status)) return problem(422, "Invalid status", { field: "status" });
        const all = [...state.guests.values()].filter((g) => (!status || g.status === status) && (!group || g.groupId === group) && (!search || g.name.toLowerCase().includes(search) || (g.email ?? "").toLowerCase().includes(search)));
        return json(200, { items: all.slice(offset, offset + limit).map(listItem), total: all.length, limit, offset, freshness: freshness() });
      }
      if (rest === "rsvps" && method === "GET") {
        const limit = Number(query.get("limit") ?? 50); const offset = Number(query.get("offset") ?? 0);
        const answered = [...state.guests.values()].filter((g) => g.status !== "PENDING");
        return json(200, { items: answered.slice(offset, offset + limit).map((g) => ({ guestId: g.id, celebrationId, status: g.status, dietaryNotes: g.dietaryNotes, message: g.message, version: Math.max(1, g.version), updatedAt: g.updatedAt, requestedCompanions: g.requestedCompanions, approvedCompanions: g.approvedCompanions, respondedAt: g.respondedAt })), limit, offset });
      }
      if (rest === "guests" && method === "POST") {
        const body = bodyOf();
        if (typeof body["name"] !== "string" || !body["name"].trim()) return problem(422, "name is required", { field: "name" });
        const email = typeof body["email"] === "string" && body["email"] ? body["email"] : null;
        const phone = typeof body["phone"] === "string" && body["phone"] ? body["phone"].replace(/[\s.()-]/g, "") : null;
        if (!email && !phone) return problem(422, "email or phone is required", { field: "email" });
        if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return problem(422, "email is invalid", { field: "email" });
        if (phone && !/^\+[1-9][0-9]{7,14}$/.test(phone)) return problem(422, "phone must be E.164", { field: "phone" });
        const guest = addGuest({ name: body["name"], email, phone, allowedCompanions: Number(body["allowedCompanions"] ?? 0), groupId: (body["groupId"] as string | undefined) ?? null });
        if (guest.groupId) state.groups.get(guest.groupId)?.memberIds.push(guest.id);
        return json(201, guestBody(guest));
      }
      if (rest === "guests/import" && method === "POST") {
        // guest-rsvp 1.18.0 (V4-d): with a key, the same list answers the first report; another list is a 409.
        const csv = String(bodyOf()["csv"] ?? "");
        const key = request.headers["idempotency-key"];
        const first = key === undefined ? undefined : state.imports.get(key);
        if (first) return first.csv === csv ? first.answer : problem(409, "Idempotency-Key was used for another request", { code: "IdempotencyConflict" });
        const answer = csvImport(csv);
        if (key !== undefined) state.imports.set(key, { csv, answer });
        return answer;
      }
      const guestRouteMatch = /^guests\/([^/]+)(?:\/(access-token|phone))?$/.exec(rest);
      if (guestRouteMatch) {
        const guest = state.guests.get(guestRouteMatch[1]!);
        if (!guest) return problem(404, "Not found");
        if (guestRouteMatch[2] === "phone") return changePhone(guest, method, bodyOf());
        if (guestRouteMatch[2]) {
          // Guest/RSVP 1.12.0 (A11): a working link is replaced only with rotate: true; GET tells whether one works.
          const working = guest.token !== null && (!guest.tokenExpiresAt || new Date(guest.tokenExpiresAt) > now());
          if (method === "GET") return json(200, working ? { active: true, issuedAt: null, expiresAt: guest.tokenExpiresAt ?? new Date(now().getTime() + 7 * 86_400_000).toISOString() } : { active: false, issuedAt: null, expiresAt: null }, { "cache-control": "no-store" });
          if (method === "POST" && working && bodyOf()["rotate"] !== true) return problem(409, "This guest already has a working personal link", { code: "ACCESS_LINK_ACTIVE", expiresAt: guest.tokenExpiresAt });
          if (method === "POST") { guest.token = base64Url(); guest.tokenExpiresAt = new Date(now().getTime() + 7 * 86_400_000).toISOString(); return json(201, { token: guest.token, expiresAt: guest.tokenExpiresAt, url: `${options.webOrigin ?? "http://localhost:3000"}/c/${slug}/rsvp/${guest.token}` }, { "cache-control": "no-store" }); }
          if (method === "DELETE") { guest.token = null; guest.tokenExpiresAt = null; return { status: 204 }; }
        }
        if (method === "GET") return json(200, guestBody(guest));
        if (method === "PATCH") {
          const target = bodyOf()["groupId"] as string | null | undefined;
          if (target !== null && (typeof target !== "string" || !state.groups.has(target))) return problem(404, "Not found");
          if (guest.groupId) { const old = state.groups.get(guest.groupId); if (old) old.memberIds = old.memberIds.filter((m) => m !== guest.id); }
          guest.groupId = target ?? null;
          if (target) state.groups.get(target)?.memberIds.push(guest.id);
          return json(200, guestBody(guest));
        }
      }
      if (rest === "groups" && method === "GET") {
        const items = [...state.groups.values()].sort((a, b) => a.name.localeCompare(b.name)).map((g) => ({ id: g.id, celebrationId, name: g.name, memberCount: g.memberIds.length }));
        return json(200, { items, limit: Number(query.get("limit") ?? 50), offset: Number(query.get("offset") ?? 0) });
      }
      if (rest === "catering-report" && method === "GET") {
        const status = query.get("status") ?? "CONFIRMED"; const notesOnly = query.get("withNotesOnly") !== "false"; const withMessage = query.get("includeMessage") === "true";
        const limit = Number(query.get("limit") ?? 100); const cursor = query.get("cursor");
        const all = [...state.guests.values()].filter((g) => g.status === status && (!notesOnly || g.dietaryNotes || (withMessage && g.message))).sort((a, b) => a.id.localeCompare(b.id));
        const from = cursor ? all.findIndex((g) => g.id > cursor) : 0;
        const page = from < 0 ? [] : all.slice(from, from + limit);
        const more = from >= 0 && from + limit < all.length;
        return json(200, { items: page.map((g) => ({ guestId: g.id, groupId: g.groupId, status: g.status, partySize: g.status === "CONFIRMED" ? 1 + g.approvedCompanions : 0, dietaryNotes: g.dietaryNotes, ...(withMessage ? { message: g.message } : {}) })), limit, nextCursor: more ? page.at(-1)!.id : null });
      }
      if (rest === "groups" && method === "POST") {
        const name = bodyOf()["name"];
        if (typeof name !== "string" || !name.trim()) return problem(422, "name is required", { field: "name" });
        const group = { id: uuid(500 + state.groups.size), name, memberIds: [] as string[] };
        state.groups.set(group.id, group);
        return json(201, { ...group, celebrationId });
      }
      const groupMatch = /^groups\/([^/]+)$/.exec(rest);
      if (groupMatch && method === "GET") { const group = state.groups.get(groupMatch[1]!); return group ? json(200, { ...group, celebrationId }) : problem(404, "Not found"); }
      if (rest === "companion-requests" && method === "GET") {
        const items = [...state.requests.values()].filter((r) => r.status === "PENDING_REVIEW").map((r) => ({ ...r, celebrationId, settingsVersion: 1 }));
        return json(200, { items, limit: Number(query.get("limit") ?? 50), offset: 0 });
      }
      const decision = /^companion-requests\/([^/]+)\/decision$/.exec(rest);
      if (decision && method === "POST") {
        const found = state.requests.get(decision[1]!);
        if (!found) return problem(404, "Not found");
        const wanted = bodyOf()["decision"] === "APPROVED" ? "APPROVED" : bodyOf()["decision"] === "REJECTED" ? "REJECTED" : null;
        if (!wanted) return problem(400, "decision must be APPROVED or REJECTED");
        if (found.status !== "PENDING_REVIEW" && found.status !== wanted) return problem(409, "Request already resolved", { code: "CompanionRequestResolved" });
        found.status = wanted; found.resolvedAt = now().toISOString();
        const guest = state.guests.get(found.guestId);
        if (guest && wanted === "APPROVED") guest.approvedCompanions = found.requestedCompanions;
        return json(200, { ...found, celebrationId, settingsVersion: 1 });
      }
    }
    return problem(404, "Not found");
  }

  const dispatch = (input: RequestInfo | URL, init?: RequestInit): Response => {
    const url = new URL(String(input), "http://gateway.test");
    const headers: Record<string, string | undefined> = {};
    new Headers(init?.headers).forEach((value, key) => { headers[key.toLowerCase()] = value; });
    const raw = typeof init?.body === "string" && init.body ? JSON.parse(init.body) : undefined;
    const reply = handle({ method: init?.method ?? "GET", path: `${url.pathname}${url.search}`, headers, body: raw });
    return new Response(reply.status === 204 || reply.body === undefined || reply.body === null ? null : JSON.stringify(reply.body), { status: reply.status, headers: reply.headers });
  };

  return {
    state, handle, addGuest, listGuests: () => [...state.guests.values()],
    /** What the delivery provider would report later: QUEUED → SENT → DELIVERED (or BOUNCED for the given guests). */
    advanceEmails: (to: "SENT" | "DELIVERED", bounce: readonly string[] = []): void => {
      for (const [guestId, row] of state.email.status) {
        if (bounce.includes(guestId)) { state.email.status.set(guestId, { ...row, status: "BOUNCED" }); state.email.bounced.add(guestId); }
        else if (row.status === "QUEUED" || (to === "DELIVERED" && row.status === "SENT")) state.email.status.set(guestId, { ...row, status: to });
      }
    },
    /** A `fetch` that answers from the mock; plug it into createApiClient({ fetchFn }). */
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => dispatch(input, init)) as typeof fetch,
    /** Same, but after a delay and with an optional network cut (`offline`) to exercise retries. */
    slowFetch: (offline: () => boolean, delayMs = 0): typeof fetch => (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      if (offline()) throw new TypeError("Failed to fetch");
      return dispatch(input, init);
    }) as typeof fetch,
    celebrationId, slug, timeZone
  };
}

export type ContractMock = ReturnType<typeof createContractMock>;

/** A believable celebration for screenshots and browser runs: 60 guests, answers, a group, open companion requests and notices. */
export function seedDemo(mock: ContractMock): void {
  const names = ["Marta Quispe", "Luis Mamani", "Carla Vega", "Beto Ramos", "Ana Choque", "Pedro Flores", "Rosa Condori", "Juan Apaza", "Elena Rojas", "Diego Villca"];
  const group = (() => { const id = uuid(500); mock.state.groups.set(id, { id, name: "Familia Quispe", memberIds: [] }); return id; })();
  names.forEach((name, index) => {
    const answered = index % 3 !== 0;
    const guest = mock.addGuest({ name, id: uuid(10 + index), allowedCompanions: 1 + (index % 3), groupId: index < 3 ? group : null, ...(index === 0 ? { token: MOCK_VALID_TOKEN } : {}), ...(index === 1 ? { token: MOCK_CONFIRMED_TOKEN } : {}) });
    if (answered || index === 1) {
      guest.status = index % 4 === 2 ? "DECLINED" : "CONFIRMED";
      guest.version = 1; guest.updatedAt = "2026-11-03T15:00:00.000Z"; guest.respondedAt = guest.updatedAt;
      if (guest.status === "CONFIRMED") { guest.requestedCompanions = Math.min(2, guest.allowedCompanions); guest.approvedCompanions = guest.requestedCompanions; }
      if (index === 1) guest.dietaryNotes = "Vegetariano";
      if (index === 4) guest.message = "¡Felicidades a los dos!";
    }
    if (group && index < 3) mock.state.groups.get(group)?.memberIds.push(guest.id);
  });
  for (let n = 20; n <= 70; n += 1) mock.addGuest({ name: `Invitado ${String(n).padStart(2, "0")}`, id: uuid(n) });
  mock.state.guests.get(uuid(10))!.status = "PENDING";
  mock.state.guests.get(uuid(10))!.version = 0; mock.state.guests.get(uuid(10))!.respondedAt = null; mock.state.guests.get(uuid(10))!.requestedCompanions = 0; mock.state.guests.get(uuid(10))!.approvedCompanions = 0; mock.state.guests.get(uuid(10))!.updatedAt = null;
  mock.state.requests.set(uuid(901), { id: uuid(901), guestId: uuid(12), requestedCompanions: 4, allowedCompanions: 3, status: "PENDING_REVIEW", createdAt: "2026-11-03T16:00:00.000Z", resolvedAt: null });
  mock.state.requests.set(uuid(902), { id: uuid(902), guestId: uuid(15), requestedCompanions: 3, allowedCompanions: 1, status: "PENDING_REVIEW", createdAt: "2026-11-04T09:00:00.000Z", resolvedAt: null });
  const notice = (n: number, template: string, subject: string, text: string, createdAt: string, channel = "EMAIL") => ({ id: uuid(100 + n), eventId: uuid(200 + n), channel, template, locale: "es-BO", status: "SENT", attempts: 1, availableAt: createdAt, createdAt, subject, text, readAt: null as string | null });
  mock.state.notifications.push(
    notice(1, "rsvp.companion.requested", "Carla Vega pidió más acompañantes", "Pidió 4 y su invitación permite 3. Decide si lo apruebas.", "2026-11-04T09:00:00.000Z"),
    notice(2, "rsvp.confirmed", "Luis Mamani confirmó su asistencia", "Asistirá con 1 acompañante.", "2026-11-03T15:00:00.000Z", "PUSH"),
    notice(3, "digest.weekly", "Resumen semanal de tu celebración", "Esta semana confirmaron 5 invitados.", "2026-11-01T08:00:00.000Z")
  );
  mock.state.pendingEvents = 2;
}
