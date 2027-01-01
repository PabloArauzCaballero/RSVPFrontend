import type { ReactNode } from "react";
import { fireEvent, render, screen, type RenderResult } from "@testing-library/react";
import { vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createApiClient, toApiError, type ApiClient, type RequestOptions } from "@rsvp/api-client";
import { MOCK_HOST_JWT, type ContractMock } from "@rsvp/testing/contract-mock";
import type { Celebration, Template, TranslatedEventType } from "@rsvp/query-hooks";
import { AppProviders } from "../src/platform/providers";
import type { SessionClaims } from "../src/platform/session";

/** A fake gateway: handlers by "METHOD path" (path without query), every call recorded. */
export interface Call { readonly method: string; readonly path: string; /** The path with its query string. */ readonly url: string; readonly body: unknown; readonly headers: Headers }
export type Handler = (call: Call) => unknown;

export class HttpFailure {
  constructor(readonly status: number, readonly problem: Record<string, unknown> = {}) {}
}

export function fakeClient(handlers: Readonly<Record<string, Handler>>): { readonly client: ApiClient; readonly calls: Call[] } {
  const calls: Call[] = [];
  const client: ApiClient = {
    request: async <TResponse,>(path: string, options: RequestOptions<unknown> = {}): Promise<TResponse> => {
      const call = { method: options.method ?? "GET", path: path.split("?")[0] ?? path, url: path, body: options.body, headers: new Headers(options.headers) };
      calls.push(call);
      const handler = handlers[`${call.method} ${call.path}`];
      if (!handler) throw toApiError(404, "test", { title: "Not found", status: 404 });
      const result = handler(call);
      if (result instanceof HttpFailure) throw toApiError(result.status, "test", { title: "Failure", status: result.status, ...result.problem });
      // Handlers return the JSON the real endpoint would.
      return result as TResponse;
    }
  };
  return { client, calls };
}

/** A guest row of the host's lists by its accessible name, which is its visible text and starts with the guest's name (W6-10). */
export const guestRowName = (name: string): RegExp => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`);
export const HOST: SessionClaims = { userId: "u-host", roles: ["HOST"], organizationIds: [] };
export const ADMIN: SessionClaims = { userId: "u-admin", roles: ["ADMIN"], organizationIds: [] };
export const GUEST: SessionClaims = { userId: "u-guest", roles: ["GUEST"], organizationIds: [] };

export function renderApp(ui: ReactNode, client: ApiClient, claims: SessionClaims = HOST, locale: "es-BO" | "en-US" = "es-BO", queryClient: QueryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })): RenderResult {
  return render(<AppProviders client={client} claims={claims} locale={locale} queryClient={queryClient}>{ui}</AppProviders>);
}

export const WEDDING: TranslatedEventType = {
  code: "WEDDING", locale: "es-BO", name: "Boda", description: "Ceremonia", hostRoles: [{ role: "BRIDE", label: "Novia" }, { role: "GROOM", label: "Novio" }],
  enabledSections: ["story", "schedule", "venues", "gallery", "dressCode", "faq", "recommendations", "rsvp"], requiredFieldsForPublish: ["title", "eventDate", "venueName", "hosts.BRIDE", "hosts.GROOM"], compatibleTemplateTags: ["wedding"]
};
export const QUINCE: TranslatedEventType = { ...WEDDING, code: "QUINCEANERA", name: "Quinceaños", description: "XV", hostRoles: [{ role: "CELEBRANT", label: "Quinceañera" }], requiredFieldsForPublish: ["title", "eventDate", "hosts.CELEBRANT"], compatibleTemplateTags: ["quinceanera"] };
export const BAUTIZO: TranslatedEventType = { ...WEDDING, code: "BAUTIZO", name: "Bautizo", description: null, hostRoles: [{ role: "PARENT", label: "Madre o padre" }], requiredFieldsForPublish: ["title", "eventDate", "childName", "hosts.PARENT"], compatibleTemplateTags: ["baptism"] };

export const CELEBRATION: Celebration = {
  id: "c-1", slug: "ana-y-luis", ownerId: "u-host", organizationId: null, eventTypeCode: "WEDDING", status: "DRAFT", version: 3, defaultLocale: "es-BO", supportedLocales: ["es-BO", "en-US"],
  timeZone: "America/La_Paz", currency: "BOB", content: { title: "Ana y Luis", eventDate: "2026-12-19T23:00:00.000Z", venueName: "Salón Las Palmas", hosts: { BRIDE: "Ana", GROOM: "Luis" }, schedule: [{ id: "s1", title: "Ceremonia", startsAt: "2026-12-19T23:00:00.000Z" }] },
  translations: {}, settings: { giftReservationMode: "RESTRICTED", unregisteredRsvpMode: "RESTRICTED", extraCompanionMode: "RESTRICTED", externalGiftMode: "RESTRICTED", rsvpDeadline: null, partnerPriorityEnabled: false, settingsVersion: 1, effectiveFrom: "2026-10-17T00:00:00Z" },
  templateId: "t-classic", collaborators: [], publishedAt: null, createdAt: "2026-10-17T00:00:00Z", updatedAt: "2026-10-17T00:00:00Z", access: "MANAGE",
  localTimes: { eventDate: { date: "2026-12-19", time: "19:00", timeZone: "America/La_Paz", utcOffset: "-04:00" }, "schedule.0.startsAt": { date: "2026-12-19", time: "19:00", timeZone: "America/La_Paz", utcOffset: "-04:00" } }
};

export const TEMPLATES: readonly Template[] = [
  { id: "t-classic", name: "Clásico marfil", status: "PUBLISHED", version: 1, publishedAt: null, eventTypeTags: ["wedding"], layout: "classic", theme: { palette: { canvas: "#FFFBF4", surface: "#FFFFFF", text: "#302C28", accent: "#865E36", muted: "#6F665D" }, typography: { heading: "Georgia, serif", body: "Arial, sans-serif" }, sectionStyle: "bands" }, sectionOrder: ["story", "schedule", "venues", "faq", "rsvp"] },
  { id: "t-minimal", name: "Minimalista", status: "PUBLISHED", version: 1, publishedAt: null, eventTypeTags: ["wedding", "quinceanera"], layout: "minimal", theme: { palette: { canvas: "#FFFFFF", surface: "#F7F7F5", text: "#1C1C1A", accent: "#2F5D50", muted: "#5F5F5A" }, typography: { heading: "Arial, sans-serif", body: "Arial, sans-serif" }, sectionStyle: "plain" }, sectionOrder: ["schedule", "story"] }
];

/** Handlers every host screen needs: the celebration and the event types. */
/** GET /providers/geo as provider-catalog serves it (a subset): slugs are stored, names are shown. */
export const GEO = { country: "BO", source: "test", items: [
  { slug: "la-paz", name: "La Paz", department: "La Paz", departmentCode: "LP", capital: true },
  { slug: "el-alto", name: "El Alto", department: "La Paz", departmentCode: "LP", capital: false },
  { slug: "santa-cruz", name: "Santa Cruz de la Sierra", department: "Santa Cruz", departmentCode: "SC", capital: true }
] };

export function baseHandlers(celebration: Celebration = CELEBRATION): Record<string, Handler> {
  return {
    [`GET /celebrations/${celebration.id}`]: () => celebration,
    "GET /celebrations/event-types": () => ({ items: [WEDDING, QUINCE] })
  };
}

/**
 * Host screens against the contract-shaped mock of guest-rsvp/notification (packages/testing): the celebration
 * itself (another service) comes from the fixture, everything under /guests, /notifications and /rsvp from the mock,
 * through the real api-client (Bearer, errors, Retry-After, Idempotency-Key).
 */
export function contractClient(mock: ContractMock, celebration: Celebration = { ...CELEBRATION, id: mock.celebrationId, settings: { ...CELEBRATION.settings, rsvpDeadline: "2026-12-10T03:59:00.000Z" } }): { readonly client: ApiClient; readonly celebration: Celebration } {
  const real = createApiClient({
    baseUrl: "http://gw.test", fetchFn: mock.fetch,
    tokenStore: { getAccessToken: async () => MOCK_HOST_JWT, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined },
    refreshSession: { refresh: async () => { throw new Error("no refresh"); } }
  });
  const client: ApiClient = {
    request: async <TResponse,>(path: string, options?: RequestOptions<unknown>): Promise<TResponse> => {
      if (path === `/celebrations/${celebration.id}`) return celebration as TResponse;
      if (path.startsWith("/celebrations/event-types")) return { items: [WEDDING] } as TResponse;
      return real.request<TResponse>(path, options as RequestOptions<never>);
    }
  };
  return { client, celebration };
}

const two = (n: number): string => String(n).padStart(2, "0");
export function pickOnboardingDate(value: string, testId = "onboarding-date"): void {
  fireEvent.click(screen.getByTestId(testId));
  const shown = screen.getByRole("grid").querySelector("button[tabindex='0']")?.getAttribute("data-testid");
  if (!shown) throw new Error("No active day in the invitation calendar");
  const [year, month] = value.split("-").map(Number) as [number, number, number];
  const [currentYear, currentMonth] = shown.slice(-10).split("-").map(Number) as [number, number, number];
  const distance = (year - currentYear) * 12 + month - currentMonth;
  const step = distance > 0 ? "calendar-next-month" : "calendar-previous-month";
  for (let index = 0; index < Math.abs(distance); index++) fireEvent.click(screen.getByTestId(step));
  fireEvent.click(screen.getByTestId(`calendar-day-${value}`));
}

/** The product's own time field: a button named "<label>: <shown time>" that opens the clock panel. */
export const timeField = (label: string, index = 0): HTMLElement => screen.getAllByRole("button", { name: new RegExp(`^${label}: `) })[index] as HTMLElement;
/** Chooses a 24-hour `HH:MM` in the clock panel as a person would (hour, minutes, morning or afternoon); an empty value clears it. */
export function pickTime(label: string, value: string, index = 0): void {
  fireEvent.click(timeField(label, index));
  if (!value) {
    const clear = screen.getByTestId("time-clear");
    fireEvent.click(clear.getAttribute("aria-disabled") === "true" ? screen.getByTestId("time-done") : clear);
    return;
  }
  const [hours = 0, minutes = 0] = value.split(":").map(Number);
  fireEvent.click(screen.getByTestId(`time-hour-${hours % 12 || 12}`));
  fireEvent.click(screen.getByTestId(`time-minute-${two(minutes)}`));
  fireEvent.click(screen.getByTestId(hours >= 12 ? "time-pm" : "time-am"));
  fireEvent.click(screen.getByTestId("time-done"));
}

/**
 * Picks `value` in a FilterSelect: a native `<select>` (up to 8 options) takes a change; a searchable one (more than 8)
 * opens its sheet and presses the option, found by its test id (`<testID>-option-<value>`) or, failing that, by its name.
 */
export function choose(target: HTMLElement | string, value: string, name: string = value): void {
  const element = typeof target === "string" ? screen.getByTestId(target) : target;
  if (element instanceof HTMLSelectElement) { fireEvent.change(element, { target: { value } }); return; }
  fireEvent.click(element);
  const id = element.getAttribute("data-testid");
  fireEvent.click((id ? screen.queryByTestId(`${id}-option-${value}`) : null) ?? screen.getByRole("radio", { name }));
}

/** The value a FilterSelect shows, whichever kind it is (a searchable one is opened and closed again to read it). */
export function chosenValue(target: HTMLElement | string): string {
  const element = typeof target === "string" ? screen.getByTestId(target) : target;
  if (element instanceof HTMLSelectElement) return element.value;
  fireEvent.click(element);
  const prefix = `${element.getAttribute("data-testid") ?? ""}-option-`;
  const checked = screen.getAllByRole("radio").find((radio) => radio.getAttribute("aria-checked") === "true" && (radio.getAttribute("data-testid") ?? "").startsWith(prefix));
  const value = (checked?.getAttribute("data-testid") ?? prefix).slice(prefix.length);
  fireEvent.click(screen.getAllByRole("button", { name: "Cerrar" }).at(-1) as HTMLElement);
  return value;
}

/** AN-1 · every way to invite is behind «Invitar»: opens it and chooses one (`send-email`, `whatsapp-queue-invite`…). */
export async function pickInvite(testID: string): Promise<void> {
  fireEvent.click(await screen.findByTestId("invite"));
  fireEvent.click(await screen.findByTestId(testID));
}

/** jsdom gives every element a box of 0 at 0, so a windowed list draws all its rows. This lays the stretches of rows one under the other, `height` px each. */
export function layOutRows(height = 1000): void {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function box(this: HTMLElement) {
    const place = [...document.querySelectorAll("[data-testid='rows-drawn'], [data-testid='rows-waiting']")].indexOf(this);
    return (place < 0 ? { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 } : { top: place * height, bottom: (place + 1) * height, left: 0, right: 390, width: 390, height }) as DOMRect;
  });
}
