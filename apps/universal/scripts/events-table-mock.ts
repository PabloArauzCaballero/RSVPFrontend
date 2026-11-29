import { createContractMock, seedDemo } from "@rsvp/testing/contract-mock";
import { serveContractMock } from "@rsvp/testing/contract-server";
import { withVisualFixtures } from "./visual-fixtures";

/**
 * API simulada para recorrer la tabla de eventos (/celebraciones) en un navegador real: la lista, las archivadas, los totales,
 * duplicar, archivar y desarchivar con el contrato de eventos-tabla (celebration 1.11, guest-rsvp 1.14, gift-list 1.22). Nunca es el backend real.
 *   EVENTS_SCENARIO=many|one|empty|error|slow   (también se cambia en caliente: POST /__events/scenario?name=empty)
 * Sirve solo para la evidencia de docs/progress/tabla-eventos-evidencia.md.
 */
type Reply = { readonly status: number; readonly headers?: Readonly<Record<string, string>>; readonly body?: unknown };
type Request = { readonly method: string; readonly path: string; readonly body?: unknown };
interface Row { id: string; slug: string; eventTypeCode: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; version: number; title: string; eventDate: string; confirmed: number; gifts: number }

const json = (status: number, body: unknown, headers: Record<string, string> = {}): Reply => ({ status, headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json", ...headers }, body });
const problem = (status: number, title: string, code?: string): Reply => json(status, { title, status, ...(code ? { code } : {}) });
const timeZone = "America/La_Paz";
let scenario = process.env["EVENTS_SCENARIO"] ?? "many";
let counter = 0;
const failures: Record<string, number> = {};

const seed = (): Row[] => [
  { id: "c-boda", slug: "ana-y-luis", eventTypeCode: "WEDDING", status: "PUBLISHED", version: 4, title: "Ana y Luis", eventDate: "2026-12-19T23:00:00.000Z", confirmed: 86, gifts: 14 },
  { id: "c-xv", slug: "xv-sofia", eventTypeCode: "QUINCEANERA", status: "DRAFT", version: 2, title: "XV de Sofía", eventDate: "2027-02-06T23:00:00.000Z", confirmed: 0, gifts: 0 },
  { id: "c-bautizo", slug: "bautizo-mateo", eventTypeCode: "BAUTIZO", status: "DRAFT", version: 1, title: "Bautizo de Mateo", eventDate: "2027-03-14T15:00:00.000Z", confirmed: 7, gifts: 2 },
  { id: "c-vieja", slug: "boda-2025", eventTypeCode: "WEDDING", status: "ARCHIVED", version: 9, title: "Boda de Carla y Diego", eventDate: "2025-05-10T23:00:00.000Z", confirmed: 120, gifts: 31 }
];
let rows = seed();
const applyScenario = (name: string): void => { scenario = name; rows = name === "empty" ? [] : name === "one" ? seed().slice(0, 1) : seed(); counter = 0; for (const key of Object.keys(failures)) delete failures[key]; };
applyScenario(scenario);

const types = [
  { code: "WEDDING", locale: "es-BO", name: "Boda", description: "Ceremonia", hostRoles: [], enabledSections: ["story", "schedule", "venues", "rsvp"], requiredFieldsForPublish: ["title"], compatibleTemplateTags: ["wedding"] },
  { code: "QUINCEANERA", locale: "es-BO", name: "Quinceaños", description: null, hostRoles: [], enabledSections: ["story", "schedule", "venues", "rsvp"], requiredFieldsForPublish: ["title"], compatibleTemplateTags: ["quinceanera"] },
  { code: "BAUTIZO", locale: "es-BO", name: "Bautizo", description: null, hostRoles: [], enabledSections: ["story", "schedule", "venues", "rsvp"], requiredFieldsForPublish: ["title"], compatibleTemplateTags: ["baptism"] }
];

const celebration = (row: Row) => ({
  id: row.id, slug: row.slug, ownerId: "u-host", organizationId: null, eventTypeCode: row.eventTypeCode, status: row.status, version: row.version, defaultLocale: "es-BO", supportedLocales: ["es-BO", "en-US"], timeZone, currency: "BOB",
  content: { title: row.title, eventDate: row.eventDate }, translations: {}, settings: { giftReservationMode: "RESTRICTED", unregisteredRsvpMode: "RESTRICTED", extraCompanionMode: "RESTRICTED", externalGiftMode: "RESTRICTED", rsvpDeadline: null, partnerPriorityEnabled: false, settingsVersion: 1, effectiveFrom: "2026-10-17T00:00:00Z" },
  templateId: null, collaborators: [], publishedAt: row.status === "PUBLISHED" ? "2026-10-17T12:00:00.000Z" : null, createdAt: "2026-10-17T00:00:00Z", updatedAt: "2026-10-17T00:00:00Z", access: "MANAGE", searchIndexing: false,
  localTimes: { eventDate: { date: new Date(Date.parse(row.eventDate) - 4 * 3_600_000).toISOString().slice(0, 10), time: new Date(Date.parse(row.eventDate) - 4 * 3_600_000).toISOString().slice(11, 16), timeZone, utcOffset: "-04:00" } }
});

function events(request: Request): Reply | undefined {
  const [path = "", query = ""] = request.path.split("?");
  const params = new URLSearchParams(query);
  if (path === "/__events/scenario" && request.method === "POST") { applyScenario(params.get("name") ?? "many"); return json(200, { scenario }); }
  if (path === "/__events/fail" && request.method === "POST") { failures[params.get("op") ?? ""] = Number(params.get("times") ?? 1); return json(200, failures); }
  const fails = (op: string): boolean => (failures[op] ?? 0) > 0 && (failures[op] = (failures[op] ?? 0) - 1, true);
  if (request.method === "GET" && path === "/celebrations") {
    if (scenario === "error") return problem(500, "Internal error");
    const archived = params.get("archived") === "true";
    return json(200, { items: rows.filter((row) => (row.status === "ARCHIVED") === archived).map(celebration) });
  }
  if (request.method === "GET" && path === "/celebrations/event-types") return json(200, { items: types });
  // guest-rsvp 1.14 and gift-list 1.22: one batch call per service, `celebrationIds` = up to 50 UUIDs; a row left out means none yet.
  if (request.method === "GET" && (path === "/guests/celebrations/summary" || path === "/gifts/celebrations/summary")) {
    if (fails(path.startsWith("/guests") ? "guests" : "gifts")) return problem(503, "Unavailable");
    const ids = (params.get("celebrationIds") ?? "").split(",");
    const mine = rows.filter((row) => ids.includes(row.id));
    return json(200, { items: path.startsWith("/guests")
      ? mine.map((row) => ({ celebrationId: row.id, total: row.confirmed, confirmed: row.confirmed, companions: 0, confirmedPeople: row.confirmed, declined: 0, pending: 0, updatedAt: null }))
      : mine.map((row) => ({ celebrationId: row.id, itemCount: row.gifts, reservedCount: 0 })) });
  }
  const action = /^\/celebrations\/([^/]+)\/(archive|unarchive|duplicate)$/.exec(path);
  if (request.method === "POST" && action) {
    const row = rows.find((candidate) => candidate.id === action[1]);
    if (!row) return problem(404, "Not found");
    const op = action[2] ?? "";
    if (fails(op)) return problem(500, "Internal error");
    if (op === "duplicate") {
      const body = (request.body ?? {}) as { title?: string; eventDate?: string };
      const copy: Row = { id: `c-copia-${++counter}`, slug: `copia-${counter}`, eventTypeCode: row.eventTypeCode, status: "DRAFT", version: 1, title: body.title ?? row.title, eventDate: body.eventDate ?? row.eventDate, confirmed: 0, gifts: 0 };
      rows = [copy, ...rows];
      return json(201, celebration(copy));
    }
    row.status = op === "archive" ? "ARCHIVED" : "DRAFT";
    row.version += 1;
    return json(200, celebration(row));
  }
  const single = /^\/celebrations\/([^/]+)$/.exec(path);
  if (request.method === "GET" && single && rows.some((row) => row.id === single[1])) return json(200, celebration(rows.find((row) => row.id === single[1]) as Row));
  return undefined;
}

const mock = withVisualFixtures(createContractMock({ now: () => new Date("2026-11-29T15:00:00.000Z") }));
seedDemo(mock);
const original = mock.handle.bind(mock) as (request: Request) => Reply;
(mock as { handle: (request: Request) => Reply }).handle = (request) => events(request) ?? original(request);
await serveContractMock(mock, Number(process.env["MOCK_PORT"] ?? 28300));
