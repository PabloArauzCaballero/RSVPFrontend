import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { colors } from "@rsvp/design-tokens";
import { createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import { ImportGuestsScreen } from "../src/host/guests/import-screen";
import { ContentEditorScreen } from "../src/host/content-editor";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { ReportScreen } from "../src/host/guests/report-screen";
import { GiftInboxScreen } from "../src/host/gifts/inbox-screen";
import { languageName } from "../src/host/guests/guest-detail-screen";
import { formatClock, formatWallClock } from "@rsvp/ui";
import { zoneLabel } from "../src/host/onboarding";
import { colourSwatches } from "../src/host/native-editor/style-tool";
import { TextsTool } from "../src/host/native-editor/texts-tool";
import type { DesignSession } from "../src/host/native-editor/use-design-session";
import { listFilters } from "../src/host/providers/provider-sheet-screen";
import { providerSheetHref } from "../src/host/providers/providers-screen";
import { PreviewStage, readableDevices } from "../src/host/preview-stage";
import { themeFromTemplate, type PublicCelebrationView } from "@rsvp/celebration-theme/model";
import { OrganizationsScreen } from "../src/auth/organizations-screen";
import { deliveryProblem } from "../src/push/permissions-screen";
import { themeStore } from "../src/platform/theme";
import { createTranslator, timeZoneName } from "@rsvp/i18n";
import { baseHandlers, CELEBRATION, choose, contractClient, fakeClient, pickTime, renderApp, type Handler } from "./support";
import { SettingsScreen } from "../src/host/settings-screen";
import type { SessionClaims } from "../src/platform/session";

/**
 * P4 · segunda ola del plan visual 04-12, anfitrión (V46–V62; V45 espera al backend, BE #239). Una prueba por hallazgo, contra el
 * comportamiento que se ve: cada una falla en la base (`chore/deploy-contabo-coolify` en 3234c907).
 */

const files = vi.hoisted(() => ({ outcome: "downloaded" as string, picked: null as { name: string; text: string | null; size: number } | null }));
vi.mock("../src/platform/files", () => ({
  canPickTextFile: true,
  pickTextFile: async () => files.picked,
  saveTextFile: async () => files.outcome
}));

const navigate = vi.fn();
const es = createTranslator("es-BO");
const rgb = (hex: string): string => {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(value.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

beforeEach(() => { navigate.mockClear(); files.outcome = "downloaded"; files.picked = null; });
afterEach(() => { cleanup(); themeStore.setPreference("system"); });

function world(seed?: (mock: ContractMock) => void) {
  const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z") });
  seed?.(mock);
  const { client } = contractClient(mock);
  return { mock, client, id: mock.celebrationId };
}

describe("V46 · importar invitados en el iPhone: un archivo, no texto técnico", () => {
  it("elige el CSV con el selector del sistema, dice qué archivo eligió y explica las columnas en palabras", async () => {
    const { client, id } = world();
    files.picked = { name: "lista.csv", size: 40, text: "name,email,phone,locale,allowedCompanions,groupId\nAna,ana@x.co,,es-BO,1," };
    renderApp(<ImportGuestsScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("use-csv"));
    const choose = await screen.findByTestId("choose-csv-file");
    // The technical first row and «groupId» are no longer text to decipher on the screen (they travel only in the copied template).
    expect(document.body.textContent).not.toMatch(/groupId|allowedCompanions/);
    expect(screen.getByText(/nombre, correo, teléfono, idioma, acompañantes permitidos y grupo/)).toBeTruthy();
    fireEvent.click(choose);
    expect(await screen.findByText("Archivo elegido: lista.csv. Revísalo abajo y toca «Importar».")).toBeTruthy();
    expect((screen.getByTestId("csv-input") as HTMLTextAreaElement).value).toContain("Ana,ana@x.co");
  });

  it("un archivo de más de 1 MB se rechaza por su tamaño, sin leerlo, y no reemplaza lo que ya estaba escrito", async () => {
    const { client, id } = world();
    files.picked = { name: "enorme.csv", size: 2_000_000, text: null };
    renderApp(<ImportGuestsScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("use-csv"));
    fireEvent.click(await screen.findByTestId("choose-csv-file"));
    expect(await screen.findByText(es("guests.import.fileTooBig"))).toBeTruthy();
    expect(screen.queryByText(/Archivo elegido/)).toBeNull();
  });

  it("la lista vacía lleva a importar con un botón, no con un enlace subrayado", async () => {
    const { client, id } = world();
    renderApp(<GuestListScreen celebrationId={id} onNavigate={navigate} />, client);
    const button = await screen.findByTestId("empty-import");
    expect(getComputedStyle(button.querySelector("div[dir]") ?? button).textDecorationLine).not.toBe("underline");
    fireEvent.click(button);
    expect(navigate).toHaveBeenCalledWith(`/invitados/importar?c=${id}`);
  });
});

describe("V47 · exportar dice lo que de verdad pasó con el archivo (PF-2)", () => {
  it.each([
    ["shared", /Archivo rsvp-ana-y-luis-2026-12-04\.csv listo: lo enviaste desde el menú de compartir\./],
    ["saved", /Guardamos rsvp-ana-y-luis-2026-12-04\.csv en la carpeta que elegiste\./],
    ["downloaded", /Archivo rsvp-ana-y-luis-2026-12-04\.csv descargado\./]
  ])("%s", async (outcome, text) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-04T12:00:00Z"));
    files.outcome = outcome;
    const { client, id } = world((m) => { m.addGuest({ name: "Ana", status: "CONFIRMED", version: 1 }); });
    renderApp(<ReportScreen celebrationId={id} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("export-csv"));
    expect(await screen.findByText(text)).toBeTruthy();
    vi.useRealTimers();
  });
});

describe("V48 · bandeja de regalos: nunca un pedazo del id del regalo", () => {
  const reservation = { id: "r1", itemId: "3f9a2c1b-0000-4000-8000-000000000001", celebrationId: "c-1", guestDisplayName: "Marta", message: null, status: "PENDING_REVIEW", requestedAt: "2026-11-02T15:00:00Z" };
  it("un regalo que ya no está en la lista lo dice en palabras", async () => {
    const { client } = fakeClient({ ...baseHandlers(CELEBRATION), "GET /gifts/celebrations/c-1/reservations": () => ({ items: [reservation] }), "GET /gifts/celebrations/c-1/items": () => ({ items: [], partnerPriorityEnabled: true }) });
    renderApp(<GiftInboxScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText("Un regalo que ya no está en tu lista")).toBeTruthy();
    expect(screen.queryByText(/3f9a2c1b/)).toBeNull();
  });
  it("si la lista no cargó, lo dice y deja reintentar", async () => {
    const { client } = fakeClient({ ...baseHandlers(CELEBRATION), "GET /gifts/celebrations/c-1/reservations": () => ({ items: [reservation] }) });
    renderApp(<GiftInboxScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText("Un regalo de tu lista")).toBeTruthy();
    expect(screen.getByTestId("retry-gift-names")).toBeTruthy();
    expect(screen.queryByText(/3f9a2c1b/)).toBeNull();
  });
});

describe("V49 · el anfitrión encuentra a cualquier proveedor de la ciudad, no solo a los 12 primeros", () => {
  const PAGE = 12;
  const providers = Array.from({ length: 15 }, (_, index) => {
    const n = String(index + 1).padStart(2, "0");
    return { listingId: `7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b${n}`, providerId: `p-${n}`, providerSlug: `proveedor-${n}`, providerName: `Proveedor ${n}`, name: `Servicio ${n}`, category: "LODGING", city: "La Paz", department: "La Paz", verified: true, sponsored: false, summary: null, priceFrom: null, imageUrl: null };
  });
  const page = (call: { readonly url: string }) => {
    const number = Number(new URL(call.url, "https://x").searchParams.get("page") ?? "1");
    return { items: providers.slice((number - 1) * PAGE, number * PAGE), total: providers.length, page: number, pageSize: PAGE };
  };

  it("con 15 proveedores, «Cargar más» trae la página siguiente y el proveedor 14 se puede elegir y guardar", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "PATCH /celebrations/c-1": () => ({ ...CELEBRATION, version: 4 }), "GET /providers": page });
    renderApp(<ContentEditorScreen section="secciones" celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByText("Agregar recomendación"));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Hotel" } });
    expect(await screen.findByText("Ves 12 de 15 proveedores de la ciudad. Busca por nombre o carga más.")).toBeTruthy();
    const fourteenth = providers[13]!;
    // Only the first page is there: the 14th is not an option yet.
    fireEvent.click(screen.getByTestId("recommendation-listing"));
    expect(screen.getByTestId(`recommendation-listing-option-${providers[11]!.listingId}`)).toBeTruthy();
    expect(screen.queryByTestId(`recommendation-listing-option-${fourteenth.listingId}`)).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Cerrar" }).at(-1) as HTMLElement);
    fireEvent.click(screen.getByTestId("recommendation-listing-more"));
    // The last page arrived: no more «Cargar más», and every provider of the city is an option.
    await waitFor(() => expect(screen.queryByTestId("recommendation-listing-more")).toBeNull());
    expect(calls.filter((call) => call.path === "/providers").map((call) => new URL(call.url, "https://x").searchParams.get("page"))).toEqual(["1", "2"]);
    choose("recommendation-listing", fourteenth.listingId);
    fireEvent.click(screen.getByTestId("save-content"));
    await waitFor(() => expect(calls.some((call) => call.method === "PATCH")).toBe(true));
    expect((calls.find((call) => call.method === "PATCH")?.body as { content: Record<string, unknown> }).content).toMatchObject({ recommendations: [{ name: "Hotel", listingId: fourteenth.listingId }] });
  });

  it("el selector busca por nombre entre los proveedores cargados", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /providers": page });
    renderApp(<ContentEditorScreen section="secciones" celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByText("Agregar recomendación"));
    await screen.findByTestId("recommendation-listing-more");
    fireEvent.click(screen.getByTestId("recommendation-listing"));
    fireEvent.change(screen.getByTestId("recommendation-listing-search"), { target: { value: "Proveedor 07" } });
    await waitFor(() => expect(screen.queryByTestId(`recommendation-listing-option-${providers[0]!.listingId}`)).toBeNull());
    expect(screen.getByTestId(`recommendation-listing-option-${providers[6]!.listingId}`)).toBeTruthy();
  });
});

describe("V50 · zonas y fechas en palabras, no en formato técnico", () => {
  it("la zona por su ciudad y la fecha límite como se dice", () => {
    expect(zoneLabel("America/La_Paz")).toBe("La Paz");
    expect(zoneLabel("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(formatWallClock("2026-12-10T18:00", "es-BO")).toBe("10 de diciembre de 2026, 18:00");
    expect(formatWallClock("2026-12-10T18:00", "en-US")).toBe("December 10, 2026, 6:00 PM");
    expect(formatWallClock("no es fecha", "es-BO")).toBe("no es fecha");
  });

  it("la tarjeta del plazo nombra la zona una sola vez y de la misma forma en sus dos líneas (nunca «La Paz» arriba y «hora de Bolivia» abajo)", async () => {
    const zone = timeZoneName("America/La_Paz", "es-BO");
    expect(zone).toBe("hora de Bolivia");
    renderApp(<SettingsScreen celebrationId="c-1" onNavigate={navigate} />, fakeClient(baseHandlers()).client);
    const date = await screen.findByLabelText("Fecha");
    fireEvent.change(date, { target: { value: "2030-01-10" } });
    pickTime("Hora", "18:00");
    expect(screen.getByText(`Escribe la fecha y la hora en la zona del evento: ${zone}.`)).toBeTruthy();
    expect(screen.getByText(`Tus invitados podrán responder hasta el 10 de enero de 2030, 18:00 (${zone}).`)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/America\/La_Paz|\(La Paz\)/);
  });
});

describe("V51 · el idioma del invitado por su nombre", () => {
  it("«Español», no «es-BO»", () => {
    expect(languageName("es-BO", es)).toBe("Español");
    expect(languageName("en-US", es)).toBe("English");
    expect(languageName("pt-BR", es)).toBe("Português");
  });
});

describe("V52 · colores para tocar, sacados de las paletas cuidadas", () => {
  it("cada muestra es un color de una paleta (ninguno inventado) y no se repite", () => {
    const accents = colourSwatches(["wedding"], "light", "accent");
    expect(accents.length).toBeGreaterThan(8);
    expect(new Set(accents.map((swatch) => swatch.hex)).size).toBe(accents.length);
    // The event's own palettes come first: the first accent is the one of «Marfil y oro», the first wedding palette.
    expect(accents[0]).toEqual({ paletteId: "marfil-oro", hex: "#7A5230" });
    expect(accents.every((swatch) => /^#[0-9A-F]{6}$/.test(swatch.hex))).toBe(true);
  });
});

describe("V54 · el aviso «sin textos» se lee en oscuro", () => {
  it.each(["light", "dark"] as const)("en %s lleva palette.text", (scheme) => {
    themeStore.setPreference(scheme);
    renderApp(<TextsTool session={{ document: { blocks: [] } } as unknown as DesignSession} />, fakeClient({}).client);
    expect(getComputedStyle(screen.getByText("Esta invitación no tiene textos propios que cambiar aquí.")).color).toBe(rgb(colors[scheme].text));
  });
});

describe("V56 · la ficha de un proveedor vuelve a la lista con sus filtros", () => {
  it("la lista pasa categoría y ciudad a la ficha, y la ficha las devuelve", () => {
    expect(providerSheetHref("foto-andina", "c-1", { category: "fotografia", city: "la-paz" })).toBe("/evento/proveedores/foto-andina?c=c-1&categoria=fotografia&ciudad=la-paz");
    expect(providerSheetHref("foto-andina", "c-1", {})).toBe("/evento/proveedores/foto-andina?c=c-1&ciudad=bolivia");
    expect(listFilters({ categoria: "fotografia", ciudad: "la-paz" })).toEqual({ category: "fotografia", city: "la-paz" });
    expect(listFilters({ ciudad: "bolivia" })).toEqual({ city: "" });
    expect(listFilters({})).toEqual({});
  });
});

describe("V57 · vista previa: solo tamaños que se pueden leer en esta pantalla", () => {
  it("en un teléfono de 390 no ofrece la computadora (se vería al 27 %)", () => {
    expect(readableDevices(390)).toEqual(["mobile", "tablet"]);
    expect(readableDevices(1280)).toEqual(["mobile", "tablet", "desktop"]);
  });

  describe("en una ventana angosta (390)", () => {
    const VIEW = { celebrationId: "c-1", slug: "ana", locale: "es-BO", availableLocales: ["es-BO"], eventType: { code: "WEDDING", name: "Boda", hostRoles: [] }, enabledSections: ["story"], timeZone: "America/La_Paz", currency: "BOB", templateId: null, content: { title: "Ana y Luis" }, localTimes: {}, rsvpDeadline: null, publishedAt: null, version: 1 } as unknown as PublicCelebrationView;
    const theme = themeFromTemplate(null, ["story"]);
    /** react-native-web reads `documentElement.clientWidth` for the window's width. */
    const setWidth = (width: number): void => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width }); act(() => { window.dispatchEvent(new Event("resize")); }); };
    const before = document.documentElement.clientWidth;
    beforeEach(() => setWidth(390));
    afterEach(() => setWidth(before));

    it("sin selector (el lienzo «Computadora» del editor de diseño) muestra la computadora que pidió, nunca el teléfono en silencio", () => {
      renderApp(<PreviewStage theme={theme} view={VIEW} label="Vista previa" device="desktop" switcher={false} />, fakeClient({}).client);
      expect(screen.getByTestId("preview-desktop")).toBeTruthy();
      expect(screen.queryByTestId("preview-mobile")).toBeNull();
      expect(screen.queryByText(/abre esta pantalla en una pantalla más ancha/)).toBeNull();
    });

    it("con selector, una computadora elegida en una ventana más ancha vuelve al teléfono y lo explica", () => {
      renderApp(<PreviewStage theme={theme} view={VIEW} label="Vista previa" device="desktop" />, fakeClient({}).client);
      expect(screen.getByTestId("preview-mobile")).toBeTruthy();
      expect(screen.queryByRole("radio", { name: "Computadora" })).toBeNull();
      expect(screen.getByText(/abre esta pantalla en una pantalla más ancha/)).toBeTruthy();
    });
  });
});

describe("V60 · Organizaciones: un miembro sin correo no aparece como UUID", () => {
  const OWNER: SessionClaims = { userId: "u-owner", roles: ["PLANNER"], organizationIds: ["o-1"] };
  const handlers: Record<string, Handler> = {
    "GET /identity/organizations": () => ({ items: [{ id: "o-1", name: "Bodas Tarija", ownerUserId: "u-owner" }] }),
    "GET /identity/organizations/o-1": () => ({ id: "o-1", name: "Bodas Tarija", ownerUserId: "u-owner", members: [{ userId: "u-owner", role: "PLANNER" }, { userId: "4c3b2a19-8d7e-4f6a-9b5c-2d1e0f9a8b7c", role: "HOST" }] }),
    "GET /identity/organizations/o-1/invitations": () => ({ items: [] })
  };
  it("dice «Tú» y «Persona sin correo visible»", async () => {
    renderApp(<OrganizationsScreen onNavigate={navigate} />, fakeClient(handlers).client, OWNER);
    fireEvent.click(await screen.findByTestId("org-o-1"));
    expect(await screen.findByText("Persona sin correo visible")).toBeTruthy();
    expect(screen.getByText("Tú")).toBeTruthy();
    await waitFor(() => expect(document.body.textContent).not.toMatch(/4c3b2a19/));
  });
  it("los dos textos están en org.* y en los tres idiomas de Organizaciones: en portugués no aparece español", () => {
    const words = (locale: "es-BO" | "en-US" | "pt-BR") => [createTranslator(locale)("org.memberYou"), createTranslator(locale)("org.memberNoEmail")];
    expect(words("es-BO")).toEqual(["Tú", "Persona sin correo visible"]);
    expect(words("en-US")).toEqual(["You", "Person without a visible email"]);
    expect(words("pt-BR")).toEqual(["Você", "Pessoa sem e-mail visível"]);
  });
});

describe("V61 · envíos push: el error del servicio nunca llega a la pantalla", () => {
  it("un teléfono que ya no está registrado lo dice; cualquier otro error, una frase general", () => {
    expect(es(deliveryProblem("DeviceNotRegistered: \"ExponentPushToken[xxxx]\" is not a registered push notification recipient"))).toBe("Este teléfono ya no está registrado para recibir avisos. Vuelve a activarlos desde el teléfono.");
    expect(es(deliveryProblem("MessageRateExceeded"))).toBe("El servicio de avisos no pudo entregar este aviso.");
  });
});

describe("V55 · horas del horario de silencio", () => {
  it("se leen como en los campos de hora de la app", () => {
    expect(formatClock("22:00", "es-BO")).toBe("22:00");
    expect(formatClock("08:00", "es-BO")).toBe("08:00");
    expect(formatClock("22:00", "en-US")).toBe("10:00 PM");
  });
});
