import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { GuestFrame } from "../src/guest/frame";
import { GuestFormScreen } from "../src/host/guests/guest-form-screen";
import { ImportGuestsScreen } from "../src/host/guests/import-screen";
import { hostNav } from "../src/host/routes";
import { OverflowMenu, Screen } from "../src/host/ui";
import { createTranslator } from "@rsvp/i18n";
import { contractClient, fakeClient, renderApp } from "./support";

// L6 (plan de errores del iPhone, 30-11): «las disposiciones en demasiadas pantallas están demasiado mal». The frame now has ONE way back
// for a drill-down screen (a form, a detail, an account page): a row above the title, chevron + the parent's name, at the left and 44 pt tall.
// A drill-down keeps the section tabs of its destination where it has them (the person still sees where they are), and the intro runs the
// full width under the title row instead of a narrow column beside the «⋯» button. `BackRow` is the only back control: `GuestFrame` draws it too.

const es = createTranslator("es-BO");
const setWidth = (width: number): void => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width }); act(() => { window.dispatchEvent(new Event("resize")); }); };
afterEach(() => { cleanup(); setWidth(0); });

const t = (key: string): string => key;
const heading = (): HTMLElement => screen.getByRole("heading", { level: 1 });
const precedes = (a: Element, b: Element): boolean => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("Screen · the standard way back", () => {
  it.each([375, 1280])("at %i px sits above the title, at the left, names its parent and keeps the section tabs", (width) => {
    setWidth(width);
    const onPress = vi.fn();
    renderApp(
      <Screen title="Agregar invitado" intro="Con un correo o un teléfono basta." nav={hostNav(t, "c-1")} current="guests" back={{ label: "Quién viene", accessibilityLabel: "Volver a la lista", onPress }}>
        <></>
      </Screen>,
      fakeClient({}).client
    );
    const back = screen.getByTestId("screen-back");
    expect(back.getAttribute("role")).toBe("link");
    // V4-c: the accessible name starts with the words on screen (WCAG 2.5.3), then says where it goes.
    expect(back.getAttribute("aria-label")).toBe("Quién viene, volver a la lista");
    expect(back.textContent).toBe("Quién viene");
    expect(precedes(back, heading())).toBe(true);
    // The destination's tabs stay, under the title, with the parent marked as the current section.
    expect(precedes(heading(), screen.getByRole("tablist"))).toBe(true);
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    fireEvent.click(back);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("without `back` keeps the destination's tabs and draws no back control", () => {
    setWidth(375);
    renderApp(<Screen title="Quién viene" nav={hostNav(t, "c-1")} current="guests"><></></Screen>, fakeClient({}).client);
    expect(screen.queryByTestId("screen-back")).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });

  it("puts the intro under the title row, not in the column the «⋯» button narrows", () => {
    setWidth(375);
    renderApp(
      <Screen title="Quién viene" intro="Tu lista de invitados, con su respuesta al lado." nav={hostNav(t, "c-1")} current="guests" menu={<OverflowMenu label="Más opciones" testID="more" items={[{ key: "a", label: "A", onPress: () => undefined }]} />}>
        <></>
      </Screen>,
      fakeClient({}).client
    );
    const intro = screen.getByText("Tu lista de invitados, con su respuesta al lado.");
    const row = heading().parentElement?.parentElement as HTMLElement;
    // The title and the menu share a row; the intro is outside that row (its sibling), so it can use the whole width.
    expect(row.contains(screen.getByTestId("more"))).toBe(true);
    expect(row.contains(intro)).toBe(false);
    expect(precedes(row, intro)).toBe(true);
  });
});

describe("guest screens under «Quién viene» go back by the header", () => {
  it.each([
    ["Agregar invitado", (id: string, go: (href: string) => void) => <GuestFormScreen celebrationId={id} onNavigate={go} />],
    ["Importar invitados", (id: string, go: (href: string) => void) => <ImportGuestsScreen celebrationId={id} onNavigate={go} />]
  ])("%s: one back control to the list, the tabs kept, no «Volver a la lista» link in the content", async (_name, render) => {
    setWidth(375);
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z") });
    const { client } = contractClient(mock);
    const go = vi.fn();
    renderApp(render(mock.celebrationId, go), client);
    const back = await screen.findByTestId("screen-back");
    expect(back.textContent).toBe(es("host.tabs.guests"));
    expect(back.getAttribute("aria-label")).toBe(`${es("host.tabs.guests")}, ${es("guests.form.back").charAt(0).toLocaleLowerCase()}${es("guests.form.back").slice(1)}`);
    expect(screen.getByRole("tablist")).toBeTruthy();
    // The old text link under the sticky button is gone: the back control is the only way back.
    expect(screen.queryAllByText(es("guests.form.back"))).toHaveLength(0);
    fireEvent.click(back);
    expect(go).toHaveBeenCalledWith(`/invitados?c=${encodeURIComponent(mock.celebrationId)}`);
  });
});

describe("BackRow · the one back control", () => {
  it("a long parent name wraps to two lines instead of being cut to one", () => {
    setWidth(375);
    const label = "Configuración de la celebración y de todos sus detalles";
    renderApp(<Screen title="Paso" back={{ label, accessibilityLabel: "Volver a la configuración", onPress: vi.fn() }}><></></Screen>, fakeClient({}).client);
    const text = screen.getByText(label);
    // React Native Web draws `numberOfLines={2}` as a two-line clamp.
    expect(text.style.webkitLineClamp || text.style.getPropertyValue("-webkit-line-clamp")).toBe("2");
  });

  it("while disabled it is announced as such and does not leave", () => {
    const onPress = vi.fn();
    renderApp(<Screen title="Nuevo producto" back={{ label: "Ofertas", accessibilityLabel: "Volver a ofertas", onPress, disabled: true }}><></></Screen>, fakeClient({}).client);
    const back = screen.getByTestId("screen-back");
    expect(back.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(back);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("the guest frame draws the same control, under the logo", () => {
    const onPress = vi.fn();
    renderApp(<GuestFrame heading="Regalos" back={{ label: "Mi respuesta", accessibilityLabel: "Volver a mi respuesta", onPress }}><></></GuestFrame>, fakeClient({}).client);
    const back = screen.getByTestId("guest-back");
    expect(back.getAttribute("role")).toBe("link");
    expect(back.getAttribute("aria-label")).toBe("Volver a mi respuesta");
    expect(back.textContent).toBe("Mi respuesta");
    fireEvent.click(back);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
