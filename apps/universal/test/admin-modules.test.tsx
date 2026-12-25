import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoriesScreen, GeographyScreen, inRange, parseCoordinate } from "../src/admin/catalog";
import { MetricsScreen, OrganizationsScreen, UsersScreen } from "../src/admin/insight";
import { ModerationScreen, VerificationScreen } from "../src/admin/queues";
import { DashboardScreen } from "../src/admin/other-screens";
import { ADMIN, fakeClient, GUEST, HOST, HttpFailure, renderApp, type Handler } from "./support";

const navigate = vi.fn();
const type = (label: string, value: string): void => { fireEvent.change(screen.getByLabelText(label), { target: { value } }); };
const DENIED = "Acceso denegado: esta área es solo para administradores de la plataforma.";

const PROVIDERS = [
  { providerId: "p-1", name: "Foto Altiplano", category: "FOTOGRAFIA", city: "La Paz", submittedAt: "2026-11-01T15:00:00Z", status: "PENDING" },
  { providerId: "p-2", name: "Catering Sol", category: "CATERING", city: "Santa Cruz", submittedAt: "2026-11-02T15:00:00Z", status: "PENDING" }
];

describe("REQ-F14-06 · only ADMIN reaches the new modules", () => {
  it.each([["HOST", HOST], ["GUEST", GUEST]] as const)("%s sees access denied and no request leaves", (_role, claims) => {
    const { client, calls } = fakeClient({});
    renderApp(<><CategoriesScreen onNavigate={navigate} /><GeographyScreen onNavigate={navigate} /><VerificationScreen onNavigate={navigate} /><ModerationScreen onNavigate={navigate} /><MetricsScreen onNavigate={navigate} /><UsersScreen onNavigate={navigate} /><OrganizationsScreen onNavigate={navigate} /></>, client, claims);
    expect(screen.getAllByText(DENIED)).toHaveLength(7);
    expect(calls).toHaveLength(0);
  });
});

describe("REQ-F14-03 · verification queue", () => {
  const queue = (items: readonly object[]): Record<string, Handler> => ({ "GET /providers/admin/verification-queue": () => ({ items }) });

  it("lists the real queue, verifies one provider and the list refreshes", async () => {
    let pending = [...PROVIDERS];
    const { client, calls } = fakeClient({ ...queue([]), "GET /providers/admin/verification-queue": () => ({ items: pending }), "POST /providers/p-1/verify": () => { pending = pending.filter((item) => item.providerId !== "p-1"); return {}; } });
    renderApp(<VerificationScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText("Foto Altiplano")).toBeTruthy();
    expect(screen.getByText("Catering Sol")).toBeTruthy();
    expect(screen.getAllByText(/Enviado el .*2026/)).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Verificar a Foto Altiplano" }));
    expect(await screen.findByText("Proveedor actualizado.")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Foto Altiplano")).toBeNull());
    expect(calls.some((call) => call.method === "POST" && call.path === "/providers/p-1/verify")).toBe(true);
  });

  it("names each row's category as the catalogue publishes it, never the bare code", async () => {
    const { client } = fakeClient({ ...queue([{ ...PROVIDERS[0], category: "TABLEWARE" }]), "GET /providers/categories": () => ({ items: [{ code: "TABLEWARE", name: "Loza del catálogo" }] }) });
    renderApp(<VerificationScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText(/^Loza del catálogo · La Paz · /)).toBeTruthy();
    expect(screen.queryByText(/TABLEWARE/)).toBeNull();
  });

  it("names each row's city as the catalog's geography does, never its code (V90); an unknown code stays as it comes", async () => {
    const { client } = fakeClient({ ...queue([{ ...PROVIDERS[0], city: "santa-cruz" }, { ...PROVIDERS[1], city: "pueblo-nuevo" }]), "GET /providers/geo": () => ({ country: "BO", items: [{ slug: "santa-cruz", name: "Santa Cruz de la Sierra", department: "Santa Cruz", departmentCode: "SC" }] }) });
    renderApp(<VerificationScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText(/ · Santa Cruz de la Sierra · /)).toBeTruthy();
    expect(screen.queryByText(/ · santa-cruz · /)).toBeNull();
    expect(screen.getByText(/ · pueblo-nuevo · /)).toBeTruthy();
  });

  it("rejecting needs a reason: empty is refused in place, then the reason is sent", async () => {
    const { client, calls } = fakeClient({ ...queue(PROVIDERS), "POST /providers/p-2/reject": () => ({}) });
    renderApp(<VerificationScreen onNavigate={navigate} />, client, ADMIN);
    fireEvent.click((await screen.findAllByRole("button", { name: "Otras acciones" }))[1]!);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Rechazar a Catering Sol" }));
    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    expect(await screen.findByText(/Escribe el motivo: queda/)).toBeTruthy();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    type("Motivo", "Falta documento de identidad");
    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    await waitFor(() => expect(calls.find((call) => call.path === "/providers/p-2/reject")?.body).toEqual({ reason: "Falta documento de identidad" }));
  });

  it("suspends a verified provider with a reason", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/verification-queue": () => ({ items: [{ ...PROVIDERS[0], status: "VERIFIED" }] }), "POST /providers/p-1/suspend": () => ({}) });
    renderApp(<VerificationScreen onNavigate={navigate} />, client, ADMIN);
    fireEvent.click(await screen.findByRole("button", { name: "Suspender a Foto Altiplano" }));
    type("Motivo", "Quejas repetidas");
    fireEvent.click(screen.getByRole("button", { name: "Suspender" }));
    await waitFor(() => expect(calls.find((call) => call.path === "/providers/p-1/suspend")?.body).toEqual({ reason: "Quejas repetidas" }));
  });

  it("409 means someone decided first: says so and offers to reload", async () => {
    const { client } = fakeClient({ ...queue(PROVIDERS), "POST /providers/p-1/verify": () => new HttpFailure(409) });
    renderApp(<VerificationScreen onNavigate={navigate} />, client, ADMIN);
    fireEvent.click(await screen.findByRole("button", { name: "Verificar a Foto Altiplano" }));
    expect(await screen.findByText(/Otra persona ya resolvió/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ver la versión nueva" })).toBeTruthy();
  });

  it("empty, 403 and server error states", async () => {
    const empty = fakeClient(queue([]));
    const first = renderApp(<VerificationScreen onNavigate={navigate} />, empty.client, ADMIN);
    expect(await screen.findByText("No hay proveedores en estado «Pendientes».")).toBeTruthy();
    first.unmount();
    const forbidden = fakeClient({ "GET /providers/admin/verification-queue": () => new HttpFailure(403) });
    const second = renderApp(<VerificationScreen onNavigate={navigate} />, forbidden.client, ADMIN);
    expect(await screen.findByText(/no tiene permiso para esta operación/)).toBeTruthy();
    second.unmount();
    const down = fakeClient({ "GET /providers/admin/verification-queue": () => new HttpFailure(503) });
    renderApp(<VerificationScreen onNavigate={navigate} />, down.client, ADMIN);
    expect(await screen.findByText(/El servicio no está disponible por ahora/)).toBeTruthy();
    expect(screen.getByTestId("admin-retry")).toBeTruthy();
  });

  it("shows a loading indicator while the queue is pending", () => {
    const { client } = fakeClient({ "GET /providers/admin/verification-queue": () => new Promise(() => undefined) });
    renderApp(<VerificationScreen onNavigate={navigate} />, client, ADMIN);
    // The skeleton has the shape of the rows and announces the loading as a busy status region.
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-busy")).toBe("true");
    expect(within(status).getByText("Cargando…")).toBeTruthy();
  });
});

describe("REQ-F14-04 · moderation of microsites and external gifts", () => {
  const ITEMS = [
    { id: "m-1", kind: "MICROSITE", title: "Sitio de Foto Altiplano", url: "https://example.com/foto", submittedBy: "foto@example.com", submittedAt: "2026-11-02T10:00:00Z", status: "PENDING" },
    { id: "g-1", kind: "EXTERNAL_GIFT", title: "Licuadora en tienda externa", submittedBy: "ana@example.com", submittedAt: "2026-11-02T11:00:00Z", status: "PENDING" }
  ];

  it("approves one item and rejects another with a reason", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/moderation": () => ({ items: ITEMS }), "POST /providers/admin/moderation/m-1/approve": () => ({}), "POST /providers/admin/moderation/g-1/reject": () => ({}) });
    renderApp(<ModerationScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText("Sitio de Foto Altiplano")).toBeTruthy();
    expect(screen.getByText(/Regalo externo/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Aprobar Sitio de Foto Altiplano" }));
    expect(await screen.findByText("Decisión registrada.")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Otras acciones" }).at(-1)!);
    fireEvent.click(screen.getByRole("menuitem", { name: "Rechazar Licuadora en tienda externa" }));
    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    expect(await screen.findByText(/Escribe el motivo: queda/)).toBeTruthy();
    type("Motivo", "El enlace no es una tienda");
    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    await waitFor(() => expect(calls.find((call) => call.path === "/providers/admin/moderation/g-1/reject")?.body).toEqual({ reason: "El enlace no es una tienda" }));
    expect(calls.find((call) => call.path.endsWith("/m-1/approve"))?.method).toBe("POST");
  });

  it("empty and error states", async () => {
    const empty = fakeClient({ "GET /providers/admin/moderation": () => ({ items: [] }) });
    const first = renderApp(<ModerationScreen onNavigate={navigate} />, empty.client, ADMIN);
    expect(await screen.findByText("No hay propuestas en estado «Pendientes».")).toBeTruthy();
    first.unmount();
    const missing = fakeClient({});
    renderApp(<ModerationScreen onNavigate={navigate} />, missing.client, ADMIN);
    // V86 · a 404 says the item may no longer exist, never that a «module is not available on the server».
    expect(await screen.findByText("No encontramos lo que buscas: puede que ya no exista. Recarga la lista.")).toBeTruthy();
    expect(screen.queryByText(/módulo|servidor/)).toBeNull();
  });
});

describe("REQ-F14-05 · lead metrics by partner, category and period", () => {
  it("queries the chosen grouping and period and renders the table", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/metrics/leads": () => ({ groupBy: "partner", from: "2026-10-01", to: "2026-10-31", total: 12, items: [{ key: "p-1", label: "Foto Altiplano", leads: 8, quotes: 5, bookings: 2 }, { key: "p-2", label: "Catering Sol", leads: 4, quotes: 1, bookings: 0 }] }) });
    renderApp(<MetricsScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText("Leads en el periodo: 12")).toBeTruthy();
    const row = screen.getByText("Foto Altiplano").closest("[role=row]") as HTMLElement;
    expect(within(row).getByText("8")).toBeTruthy();
    type("Desde", "2026-10-01"); type("Hasta", "2026-10-31");
    fireEvent.click(screen.getByRole("radio", { name: "Categoría" }));
    await waitFor(() => expect(calls.some((call) => call.method === "GET" && call.path.endsWith("/leads"))).toBe(true));
    expect(calls.length).toBeGreaterThan(1);
  });

  it("an inverted range is refused before any request; empty and failed states are explicit", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/metrics/leads": () => ({ groupBy: "partner", from: "", to: "", total: 0, items: [] }) });
    renderApp(<MetricsScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText("No hay leads en este periodo.")).toBeTruthy();
    const before = calls.length;
    type("Desde", "2030-01-01");
    expect(await screen.findByText(/Revisa las fechas/)).toBeTruthy();
    expect(calls.length).toBe(before);
  });

  it("shows the error state when the API is not there", async () => {
    const { client } = fakeClient({});
    renderApp(<MetricsScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByTestId("admin-retry")).toBeTruthy();
  });
});

describe("REQ-F14-01 · categories, geography, users, organizations", () => {
  it("categories: lists, validates the code, then saves with PUT", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/categories": () => ({ items: [{ code: "CATERING", names: { "es-BO": "Catering" }, active: true }] }), "PUT /providers/admin/categories/FOTOGRAFIA": (call) => call.body });
    renderApp(<CategoriesScreen onNavigate={navigate} />, client, ADMIN);
    // one row per category: its name, its code and its state; the form only exists while creating or editing
    const row = await screen.findByRole("button", { name: "Editar Catering" });
    expect(row.textContent).toContain("CATERING");
    expect(row.textContent).toContain("Activo");
    expect(screen.getByText("1 categoría")).toBeTruthy();
    expect(screen.queryByTestId("save-category")).toBeNull();
    fireEvent.click(screen.getByTestId("new-category"));
    fireEvent.click(screen.getByTestId("save-category"));
    expect(await screen.findByText(/Usa de 2 a 40 caracteres/)).toBeTruthy();
    expect(screen.getByText("Escribe al menos un nombre.")).toBeTruthy();
    type("Código", "fotografia"); type("Nombre en Español", "Fotografía"); type("Nombre en English", "Photography");
    fireEvent.click(screen.getByTestId("save-category"));
    expect(await screen.findByText("Guardado.")).toBeTruthy();
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ names: { "es-BO": "Fotografía", "en-US": "Photography" }, active: true, listingType: null });
    // saving closes the form and leaves the list
    await waitFor(() => expect(screen.queryByTestId("save-category")).toBeNull());
    // an existing category opens with its code fixed
    fireEvent.click(screen.getByRole("button", { name: "Editar Catering" }));
    expect((screen.getByLabelText("Código") as HTMLInputElement).disabled || (screen.getByLabelText("Código") as HTMLInputElement).readOnly).toBe(true);
  });

  it("categories: empty state invites the first one", async () => {
    const { client } = fakeClient({ "GET /providers/admin/categories": () => ({ items: [] }) });
    renderApp(<CategoriesScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText(/Todavía no hay categorías/)).toBeTruthy();
  });

  it("geography: a city is a lowercase slug with a parent and coordinates; the country is read-only", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/geography": () => ({ items: [{ code: "BO", kind: "COUNTRY", parentCode: null, names: { "es-BO": "Bolivia" }, active: true }, { code: "SC", kind: "REGION", parentCode: "BO", names: { "es-BO": "Santa Cruz (departamento)" }, active: true }] }), "PUT /providers/admin/geography/santa-cruz": (call) => call.body });
    renderApp(<GeographyScreen onNavigate={navigate} />, client, ADMIN);
    expect((await screen.findByRole("button", { name: "Editar Bolivia" })).textContent).toContain("País");
    expect(screen.getByRole("button", { name: "Editar Santa Cruz (departamento)" }).textContent).toContain("Región · en Bolivia");
    fireEvent.click(screen.getByTestId("new-geo"));
    type("Código", "Santa-Cruz"); type("Nombre en Español", "Santa Cruz");
    fireEvent.click(screen.getByTestId("save-geo"));
    expect(await screen.findByText("Indica a qué ubicación pertenece.")).toBeTruthy();
    // the parent is chosen among the existing countries and regions, never typed
    fireEvent.change(screen.getByTestId("geo-parent"), { target: { value: "SC" } });
    fireEvent.click(screen.getByTestId("save-geo"));
    expect(await screen.findByText("Una ciudad nueva necesita latitud y longitud válidas.")).toBeTruthy();
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    type("Latitud", "-17.78"); type("Longitud", "-63.18");
    fireEvent.click(screen.getByTestId("save-geo"));
    expect(await screen.findByText("Guardado.")).toBeTruthy();
    expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({ kind: "CITY", parentCode: "SC", names: { "es-BO": "Santa Cruz" }, latitude: -17.78, longitude: -63.18 });
  });

  it("V84 · a coordinate reads as a phone types it: decimal comma, typographic minus; garbage is not a number", () => {
    expect(parseCoordinate("-17,7833")).toBe(-17.7833);
    expect(parseCoordinate(" \u221263.1821 ")).toBe(-63.1821);
    expect(parseCoordinate("-16.5")).toBe(-16.5);
    for (const wrong of ["", "abc", "1,2,3", "-", "1e2", "--1"]) expect(Number.isNaN(parseCoordinate(wrong))).toBe(true);
    expect(inRange("-17,78", 90)).toBe(true);
    expect(inRange("200", 90)).toBe(false);
  });

  it("V84 · on the web the coordinate fields are plain text (the iPhone's decimal pad has no minus); a comma is saved as a point", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/geography": () => ({ items: [{ code: "BO", kind: "COUNTRY", parentCode: null, names: { "es-BO": "Bolivia" }, active: true }, { code: "SC", kind: "REGION", parentCode: "BO", names: { "es-BO": "Santa Cruz (departamento)" }, active: true }] }), "PUT /providers/admin/geography/santa-cruz": (call) => call.body });
    renderApp(<GeographyScreen onNavigate={navigate} />, client, ADMIN);
    await screen.findByRole("button", { name: "Editar Bolivia" });
    fireEvent.click(screen.getByTestId("new-geo"));
    for (const id of ["geo-latitude", "geo-longitude"]) expect(screen.getByTestId(id).getAttribute("inputmode")).toBeNull();
    expect(screen.getByText(/punto o coma para los decimales/)).toBeTruthy();
    type("Nombre en Español", "Santa Cruz");
    type("Código", "santa-cruz");
    fireEvent.change(screen.getByLabelText("Pertenece a"), { target: { value: "SC" } });
    type("Latitud", "-17,7833"); type("Longitud", "\u221263,1821");
    fireEvent.click(screen.getByTestId("save-geo"));
    await waitFor(() => expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({ latitude: -17.7833, longitude: -63.1821 }));
  });

  it("geography: a city's coordinates can be marked on the map (the numbers stay as the exact alternative)", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/geography": () => ({ items: [{ code: "BO", kind: "COUNTRY", parentCode: null, names: { "es-BO": "Bolivia" }, active: true }, { code: "SC", kind: "REGION", parentCode: "BO", names: { "es-BO": "Santa Cruz (departamento)" }, active: true }] }), "PUT /providers/admin/geography/santa-cruz": (call) => call.body });
    renderApp(<GeographyScreen onNavigate={navigate} />, client, ADMIN);
    await screen.findByRole("button", { name: "Editar Bolivia" });
    fireEvent.click(screen.getByTestId("new-geo"));
    expect(screen.getByTestId("geo-latitude")).toBeTruthy();
    fireEvent.click(screen.getByTestId("geo-map"));
    expect(await screen.findByTestId("map-picker")).toBeTruthy();
    fireEvent.click(screen.getByTestId("map-cancel"));
    expect(screen.queryByTestId("map-picker")).toBeNull();
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
  });

  it("geography: editing the country shows it read-only and sends nothing", async () => {
    const { client, calls } = fakeClient({ "GET /providers/admin/geography": () => ({ items: [{ code: "BO", kind: "COUNTRY", parentCode: null, names: { "es-BO": "Bolivia" }, active: true }] }) });
    renderApp(<GeographyScreen onNavigate={navigate} />, client, ADMIN);
    fireEvent.click(await screen.findByRole("button", { name: "Editar Bolivia" }));
    expect(await screen.findByText("El país no se puede modificar.")).toBeTruthy();
    expect(screen.getByTestId("save-geo").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByTestId("save-geo"));
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
  });

  it("geography: 403 for a non-authorised API answer", async () => {
    const { client } = fakeClient({ "GET /providers/admin/geography": () => new HttpFailure(403) });
    renderApp(<GeographyScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText(/no tiene permiso para esta operación/)).toBeTruthy();
  });

  it("users: searches by email against identity and shows roles", async () => {
    const { client, calls } = fakeClient({ "GET /identity/admin/users": () => ({ items: [{ id: "u-1", email: "ana@example.com", roles: ["HOST"], status: "ACTIVE", createdAt: "2026-10-01T12:00:00Z" }] }) });
    renderApp(<UsersScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText("ana@example.com")).toBeTruthy();
    // V81 · roles in words, never the contract's code.
    expect(screen.getByText("Anfitrión")).toBeTruthy();
    expect(screen.queryByText("HOST")).toBeNull();
    type("Buscar usuario", "ana");
    fireEvent.click(screen.getByTestId("users-search-go"));
    await waitFor(() => expect(calls.length).toBe(2));
  });

  it("users: when identity has no list endpoint the error is clear and retry is offered", async () => {
    const { client } = fakeClient({});
    renderApp(<UsersScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByTestId("admin-retry")).toBeTruthy();
  });

  it("organizations: every organization with its owner and members by e-mail and role in words, never an id (V82)", async () => {
    const owner = "11111111-1111-4111-8111-111111111111";
    const member = "22222222-2222-4222-8222-222222222222";
    const { client, calls } = fakeClient({ "GET /identity/admin/organizations": () => ({ items: [{ id: "o-1", name: "Bodas La Paz", ownerUserId: owner, members: [{ userId: owner, email: "ana@bodas.bo", role: "PLANNER" }, { userId: member, email: "luis@bodas.bo", role: "HOST" }] }] }) });
    renderApp(<OrganizationsScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText("Bodas La Paz")).toBeTruthy();
    expect(screen.getByText("Responsable: ana@bodas.bo · Miembros: 2")).toBeTruthy();
    expect(screen.getByText("ana@bodas.bo · Organizador")).toBeTruthy();
    expect(screen.getByText("luis@bodas.bo · Anfitrión")).toBeTruthy();
    expect(screen.getByTestId("organization-o-1").textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    // Nothing asks for an organization's id: the admin list already holds every organization.
    expect(screen.queryByTestId("org-lookup")).toBeNull();
    expect(calls.map((call) => call.path)).toEqual(["/identity/admin/organizations"]);
  });

  it("organizations: a member without e-mail reads as such, and a missing list offers a retry", async () => {
    const { client } = fakeClient({ "GET /identity/admin/organizations": () => ({ items: [{ id: "o-1", name: "Eventos Andinos", ownerUserId: "u-9", members: [{ userId: "u-9", role: "PLANNER" }] }] }) });
    const first = renderApp(<OrganizationsScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByText("Responsable: Cuenta sin correo · Miembros: 1")).toBeTruthy();
    expect(screen.getByText("Cuenta sin correo · Organizador")).toBeTruthy();
    expect(screen.queryByText(/u-9/)).toBeNull();
    first.unmount();
    // The owner is a member by contract; if the list lacks them, the card says the data is missing, not that the account has no e-mail.
    const orphan = renderApp(<OrganizationsScreen onNavigate={navigate} />, fakeClient({ "GET /identity/admin/organizations": () => ({ items: [{ id: "o-2", name: "Sin dueño", ownerUserId: "u-8", members: [] }] }) }).client, ADMIN);
    expect(await screen.findByText("Responsable no encontrado en la lista · Miembros: 0")).toBeTruthy();
    orphan.unmount();
    renderApp(<OrganizationsScreen onNavigate={navigate} />, fakeClient({}).client, ADMIN);
    expect(await screen.findByTestId("admin-retry")).toBeTruthy();
  });
});

describe("E1 · platform summary on the dashboard", () => {
  const providerSummary = { providersByStatus: { DRAFT: 2, PENDING_VERIFICATION: 1, VERIFIED: 4, SUSPENDED: 0, REJECTED: 1 }, listingsPublished: 9, leads: { valid: 30, invalid: 3, last30Days: 12 }, quotes: 7, bookingsConfirmed: 5 };
  const identitySummary = { users: { total: 25, byRole: { ADMIN: 1, HOST: 20, PROVIDER: 4 } }, organizations: { total: 3 } };

  it("shows the provider and account counters from the two services", async () => {
    const { client, calls } = fakeClient({
      "GET /providers/admin/summary": () => providerSummary, "GET /identity/admin/summary": () => identitySummary,
      "GET /celebrations/admin/event-types": () => ({ items: [] }), "GET /media/admin/templates": () => ({ items: [] })
    });
    renderApp(<DashboardScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByLabelText("Verificado: 4")).toBeTruthy();
    expect(screen.getByLabelText("En verificación: 1")).toBeTruthy();
    expect(screen.getByLabelText("Ofertas publicadas: 9")).toBeTruthy();
    expect(screen.getByLabelText("Leads válidos (30 días): 12")).toBeTruthy();
    expect(screen.getByLabelText("Reservas confirmadas: 5")).toBeTruthy();
    expect(await screen.findByLabelText("Cuentas: 25")).toBeTruthy();
    expect(screen.getByLabelText("Cuentas con el rol de Anfitrión: 20")).toBeTruthy();
    expect(screen.getByLabelText("Organizaciones: 3")).toBeTruthy();
    expect(calls.filter((call) => call.path.endsWith("/summary")).map((call) => call.path).sort()).toEqual(["/identity/admin/summary", "/providers/admin/summary"]);
  });

  it("one service failing does not blank the other card; a 403 says so", async () => {
    const { client } = fakeClient({
      "GET /providers/admin/summary": () => providerSummary, "GET /identity/admin/summary": () => new HttpFailure(403),
      "GET /celebrations/admin/event-types": () => ({ items: [] }), "GET /media/admin/templates": () => ({ items: [] })
    });
    renderApp(<DashboardScreen onNavigate={navigate} />, client, ADMIN);
    expect(await screen.findByLabelText("Verificado: 4")).toBeTruthy();
    expect((await screen.findAllByText(/no tienes permiso|Acceso denegado|permiso/i)).length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("Cuentas: 25")).toBeNull();
  });

  it("HOST never triggers the summary requests", () => {
    const { client, calls } = fakeClient({});
    renderApp(<DashboardScreen onNavigate={navigate} />, client, HOST);
    expect(calls.filter((call) => call.path.endsWith("/summary"))).toHaveLength(0);
  });
});
