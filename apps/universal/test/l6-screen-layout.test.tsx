import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { GuestFormScreen } from "../src/host/guests/guest-form-screen";
import { ImportGuestsScreen } from "../src/host/guests/import-screen";
import { hostNav } from "../src/host/routes";
import { OverflowMenu, Screen } from "../src/host/ui";
import { createTranslator } from "@rsvp/i18n";
import { contractClient, fakeClient, renderApp } from "./support";

// L6 (plan de errores del iPhone, 30-11): «las disposiciones en demasiadas pantallas están demasiado mal». The frame now has ONE way back
// for a drill-down screen (a form, a detail, an account page): a row above the title, chevron + the parent's name, at the left and 44 pt tall.
// A drill-down never shows its parent's section tabs, and the intro runs the full width under the title row instead of a narrow column
// beside the «⋯» button.

const es = createTranslator("es-BO");
const setWidth = (width: number): void => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width }); act(() => { window.dispatchEvent(new Event("resize")); }); };
afterEach(() => { cleanup(); setWidth(0); });

const t = (key: string): string => key;
const heading = (): HTMLElement => screen.getByRole("heading", { level: 1 });
const precedes = (a: Element, b: Element): boolean => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("Screen · the standard way back", () => {
  it.each([375, 1280])("at %i px sits above the title, at the left, names its parent and replaces the section tabs", (width) => {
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
    expect(back.getAttribute("aria-label")).toBe("Volver a la lista");
    expect(back.textContent).toBe("Quién viene");
    expect(precedes(back, heading())).toBe(true);
    // A form under «Quién viene» is not one of its siblings: no tab bar of the destination.
    expect(screen.queryByRole("tablist")).toBeNull();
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
  ])("%s: one back control to the list, no tab bar, no «Volver a la lista» link in the content", async (_name, render) => {
    setWidth(375);
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z") });
    const { client } = contractClient(mock);
    const go = vi.fn();
    renderApp(render(mock.celebrationId, go), client);
    const back = await screen.findByTestId("screen-back");
    expect(back.textContent).toBe(es("host.tabs.guests"));
    expect(back.getAttribute("aria-label")).toBe(es("guests.form.back"));
    expect(screen.queryByRole("tablist")).toBeNull();
    // The old text link under the sticky button is gone: the back control is the only way back.
    expect(screen.queryAllByText(es("guests.form.back"))).toHaveLength(0);
    fireEvent.click(back);
    expect(go).toHaveBeenCalledWith(`/invitados?c=${encodeURIComponent(mock.celebrationId)}`);
  });
});
