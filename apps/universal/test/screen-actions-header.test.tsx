import type React from "react";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { ImportGuestsScreen } from "../src/host/guests/import-screen";
import { GuestFormScreen } from "../src/host/guests/guest-form-screen";
import { hostNav } from "../src/host/routes";
import { ActionButton } from "../src/host/ui";
import { Screen, ScreenActions } from "../src/host/shell";
import { baseHandlers, contractClient, fakeClient, renderApp } from "./support";

// Owner decision (MV-D1 + wide tablet): on a NATIVE tablet 960 px or wider the primary action of a form is in the screen's HEADER, not in a
// bar fixed at the bottom; below 960 px it is the bar under the scroll area. vitest resolves `@rsvp/ui` to the web files, where the dock is a
// pass-through, so the native dock replaces it here (as in action-dock-screens.test.tsx) and `Platform.OS` is iOS.
vi.mock("@rsvp/ui", async (importOriginal) => {
  const original = await importOriginal<Record<string, unknown>>();
  const native = await import("../../../packages/ui/src/action-dock.native");
  return { ...original, ActionDock: native.ActionDock };
});

const t = (key: string): string => key;
const setWidth = (width: number): void => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width }); act(() => { window.dispatchEvent(new Event("resize")); }); };
const original = Platform.OS;
beforeEach(() => { Platform.OS = "ios"; });
afterEach(() => { cleanup(); setWidth(0); Platform.OS = original; });

const main = (): HTMLElement => document.querySelector("[role=main]") as HTMLElement;
const bar = (): HTMLElement | null => screen.queryByRole("group", { name: "Acciones" });

function expectInHeader(button: HTMLElement): void {
  expect(bar()).toBeNull();
  expect(main().contains(button)).toBe(false);
  expect(main().compareDocumentPosition(button) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
}
function expectInBottomBar(button: HTMLElement): void {
  const group = bar();
  expect(group).not.toBeNull();
  expect(group?.contains(button)).toBe(true);
  expect(main().contains(group)).toBe(false);
  expect(main().compareDocumentPosition(group as HTMLElement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

describe("Screen + ScreenActions on a native device", () => {
  const mount = (): HTMLElement => {
    const { client } = fakeClient({ ...baseHandlers() });
    renderApp(<Screen title="Invitado" nav={hostNav(t, "c-1")} current="guests" onNavigate={() => undefined}><span>campos</span><ScreenActions label="Acciones"><ActionButton label="Guardar" onPress={() => undefined} /></ScreenActions></Screen>, client);
    return screen.getByRole("button", { name: "Guardar" });
  };
  it("1024 px (wide tablet): the action is in the header", () => { setWidth(1024); expectInHeader(mount()); });
  it("959 px: still the bar under the scroll area", () => { setWidth(959); expectInBottomBar(mount()); });
  it("960 px: the header", () => { setWidth(960); expectInHeader(mount()); });
  it("a rotation moves the same button between the bar and the header without remounting the form", () => {
    setWidth(820);
    const button = mount();
    expectInBottomBar(button);
    setWidth(1180);
    expectInHeader(screen.getByRole("button", { name: "Guardar" }));
  });
});

describe("what came of the action stays beside it (carril A, punto 6)", () => {
  const mount = (body: React.ReactNode, status?: React.ReactNode): void => {
    const { client } = fakeClient({ ...baseHandlers() });
    renderApp(<Screen title="Invitado" nav={hostNav(t, "c-1")} current="guests" onNavigate={() => undefined} {...(status ? { status } : {})}>{body}</Screen>, client);
  };
  const form = <><span>campos</span><ScreenActions label="Acciones" status={<span data-testid="result">No se guardó</span>}><ActionButton label="Guardar" onPress={() => undefined} /></ScreenActions></>;
  it("on a phone: in the bar fixed under the scroll area, above the button", () => {
    setWidth(390);
    mount(form);
    expectInBottomBar(screen.getByTestId("result"));
    expect(screen.getByTestId("result").compareDocumentPosition(screen.getByRole("button", { name: "Guardar" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("from 960 px: in the fixed header, once, and it follows a rotation", () => {
    setWidth(1024);
    mount(form);
    expectInHeader(screen.getByTestId("result"));
    setWidth(820);
    expectInBottomBar(screen.getByTestId("result"));
  });
  it("a screen of switches has no action: its result still gets the bar on a phone and the header on a wide window", () => {
    setWidth(390);
    mount(<span>interruptores</span>, <span data-testid="result">No se cambió nada</span>);
    expectInBottomBar(screen.getByTestId("result"));
    setWidth(1024);
    expectInHeader(screen.getByTestId("result"));
  });
});

describe("the forms that own their state state their action with ScreenActions", () => {
  it("import CSV: header from 960 px, bar below, and the header button still submits", async () => {
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z") });
    const { client } = contractClient(mock);
    setWidth(1024);
    renderApp(<ImportGuestsScreen celebrationId={mock.celebrationId} onNavigate={vi.fn()} />, client);
    fireEvent.click(await screen.findByTestId("use-csv"));
    const button = await screen.findByTestId("run-import");
    expectInHeader(button);
    fireEvent.click(button);
    expect(await screen.findByText("Pega o elige un CSV primero.")).toBeTruthy();
    setWidth(820);
    expectInBottomBar(screen.getByTestId("run-import"));
  });

  it("new guest: header from 960 px, bar below", async () => {
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z") });
    const { client } = contractClient(mock);
    setWidth(1024);
    renderApp(<GuestFormScreen celebrationId={mock.celebrationId} onNavigate={vi.fn()} />, client);
    expectInHeader(await screen.findByTestId("save-guest"));
    setWidth(820);
    expectInBottomBar(screen.getByTestId("save-guest"));
  });
});
