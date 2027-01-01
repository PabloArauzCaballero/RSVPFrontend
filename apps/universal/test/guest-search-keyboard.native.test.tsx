import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { Keyboard, Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { contractClient, renderApp } from "./support";

/**
 * Seen on an iPhone (iOS 26, 402×874): the bar rides on top of the keyboard, so typing in the search showed «1 persona de 61» half covered and nobody
 * under it. The keyboard does not exist here: its notices are sent by hand, the way each system sends them.
 */
describe.each(["ios", "android"] as const)("guest search on %s", (os) => {
  const original = Platform.OS;
  const [SHOW, HIDE] = os === "ios" ? ["keyboardWillShow", "keyboardWillHide"] : ["keyboardDidShow", "keyboardDidHide"];
  let listeners: { readonly name: string; readonly handler: () => void }[] = [];
  let addListener: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    Platform.OS = os;
    listeners = [];
    addListener = vi.spyOn(Keyboard, "addListener").mockImplementation(((name: string, handler: () => void) => {
      const entry = { name, handler };
      listeners.push(entry);
      return { remove: () => { listeners = listeners.filter((item) => item !== entry); } };
    }) as never);
  });
  afterEach(() => { Platform.OS = original; addListener.mockRestore(); });
  const keyboard = (name: string): void => act(() => { for (const item of [...listeners]) if (item.name === name) item.handler(); });
  const open = async (): Promise<HTMLElement> => {
    const mock = createContractMock({});
    mock.addGuest({ name: "Carla Vega", phone: "+59170000003" });
    renderApp(<GuestListScreen celebrationId={mock.celebrationId} onNavigate={() => undefined} />, contractClient(mock).client);
    await screen.findByTestId("add-guest");
    return screen.findByTestId("guest-search");
  };
  const bar = (): boolean => screen.queryByTestId("add-guest") !== null && screen.queryByTestId("invite") !== null;

  it("the bar gives its place to the people found while the keyboard is up, and comes back", async () => {
    const search = await open();
    fireEvent.focus(search);
    keyboard(SHOW);
    await waitFor(() => expect(screen.queryByTestId("add-guest")).toBeNull());
    fireEvent.change(search, { target: { value: "7000 0003" } });
    await waitFor(() => expect(screen.getAllByText("Carla Vega").length).toBeGreaterThan(0));
    keyboard(HIDE);
    fireEvent.blur(search);
    await waitFor(() => expect(bar()).toBe(true));
  });

  it("the keyboard closed without leaving the field («Atrás» on Android) brings the bar back; opened again, it leaves again", async () => {
    const search = await open();
    fireEvent.focus(search);
    keyboard(SHOW);
    fireEvent.change(search, { target: { value: "Carla" } });
    await waitFor(() => expect(bar()).toBe(false));
    keyboard(HIDE);
    await waitFor(() => expect(bar()).toBe(true));
    keyboard(SHOW);
    await waitFor(() => expect(bar()).toBe(false));
  });

  it("the focus without a keyboard on screen (an external one) and the keyboard of another field leave the bar where it is", async () => {
    const search = await open();
    fireEvent.focus(search);
    expect(bar()).toBe(true);
    fireEvent.blur(search);
    keyboard(SHOW);
    expect(bar()).toBe(true);
  });
});
