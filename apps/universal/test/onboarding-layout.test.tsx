import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "@rsvp/i18n";
import { OnboardingScreen } from "../src/host/onboarding";
import { Screen } from "../src/host/ui";
import { CELEBRATION, fakeClient, GUEST, pickOnboardingDate, renderApp, timeField, WEDDING } from "./support";

/** L2 · the «Crea tu invitación» form: no «Cerrar sesión» over the steps, «Más opciones» in one ordered column. */
const es = createTranslator("es-BO");
const signOutButtons = (): HTMLElement[] => screen.queryAllByRole("button", { name: es("common.signOut") });

describe("L2 · disposición del formulario de crear invitación", () => {
  it("la barra superior del flujo no ofrece «Cerrar sesión»; la salida está al final del primer paso, nada más", async () => {
    renderApp(<OnboardingScreen step={1} onNavigate={vi.fn()} />, fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) }).client);
    await screen.findByText("Boda");
    expect(signOutButtons()).toHaveLength(1);
    expect(screen.getByTestId("onboarding-sign-out")).toBe(signOutButtons()[0]);
    fireEvent.click(screen.getByText("Boda"));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    await screen.findByTestId("onboarding-date");
    expect(signOutButtons()).toHaveLength(0);
  });

  it("negativo: una cuenta sin rol de anfitrión que llega al onboarding ve «Acceso denegado» y puede cerrar sesión (no queda atrapada)", () => {
    renderApp(<OnboardingScreen step={1} onNavigate={vi.fn()} />, fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) }).client, { ...GUEST, roles: ["PROVIDER"] });
    expect(screen.getByText(es("host.common.accessDenied"))).toBeTruthy();
    expect(signOutButtons()).toHaveLength(1);
  });

  it("una pantalla sin secciones que no es un flujo (p. ej. una cuenta) sigue mostrando «Cerrar sesión» arriba", () => {
    renderApp(<Screen title="Cuenta"><></></Screen>, fakeClient({}).client);
    expect(signOutButtons()).toHaveLength(1);
  });

  it("«Más opciones»: zona horaria, moneda e idioma, en ese orden y cada control a todo el ancho de la columna", async () => {
    renderApp(<OnboardingScreen step={3} onNavigate={vi.fn()} />, fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }) }).client);
    fireEvent.click(await screen.findByTestId("onboarding-more"));
    const zone = screen.getByTestId("onboarding-time-zone");
    const currency = screen.getByTestId("onboarding-currency");
    const language = screen.getByRole("radiogroup", { name: es("host.onboarding.languageLabel") });
    expect(zone.compareDocumentPosition(currency) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(currency.compareDocumentPosition(language) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The column that holds each picker stretches it (no `align-items: flex-start`, which shrank them to their text).
    for (const picker of [zone, currency]) {
      const column = picker.closest("[class]")?.parentElement?.parentElement as HTMLElement;
      expect(getComputedStyle(column).alignItems).not.toBe("flex-start");
    }
    expect(within(screen.getByTestId("onboarding-time-zone")).queryByText(/./)).toBeTruthy();
    // The sheet title is opt-in (country and city only): the other search sheets of the app stay as they were.
    fireEvent.click(zone);
    expect(await screen.findByTestId("onboarding-time-zone-search")).toBeTruthy();
    expect(screen.queryByTestId("onboarding-time-zone-title")).toBeNull();
  });
});

describe("AN-8 · crear en el teléfono: los datos primero", () => {
  const setWidth = (width: number): void => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width }); act(() => { window.dispatchEvent(new Event("resize")); }); };
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-20T12:00:00Z")); });
  afterEach(() => { setWidth(0); vi.useRealTimers(); });

  it("la vista previa espera cerrada, se abre con un toque, y la hora propuesta (19:00) viaja si nadie la cambia", async () => {
    setWidth(390);
    const { client, calls } = fakeClient({ "GET /celebrations/event-types": () => ({ items: [WEDDING] }), "POST /celebrations": () => CELEBRATION });
    renderApp(<OnboardingScreen step={1} onNavigate={vi.fn()} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "Boda" }));
    fireEvent.click(screen.getByTestId("onboarding-next"));
    const toggle = await screen.findByTestId("onboarding-preview-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("preview-mobile")).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByTestId("preview-mobile")).toBeTruthy();
    expect(timeField("Hora").getAttribute("aria-label")).toMatch(/7:00|19:00/u);
    fireEvent.change(screen.getByLabelText("Novia"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("Novio"), { target: { value: "Luis" } });
    pickOnboardingDate("2027-01-10");
    fireEvent.change(screen.getByLabelText("Ubicación"), { target: { value: "Salón Las Palmas" } });
    fireEvent.click(screen.getByTestId("onboarding-next"));
    fireEvent.click(await screen.findByTestId("onboarding-create"));
    await waitFor(() => expect(calls.find((call) => call.method === "POST")?.body).toMatchObject({ content: { eventDate: "2027-01-10T19:00" } }));
  });
});
