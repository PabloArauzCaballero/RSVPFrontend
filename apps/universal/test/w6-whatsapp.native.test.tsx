import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { AppState, Linking, Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIBRARY, caseVariables, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { contractClient, renderApp } from "./support";

/**
 * W6-2 with `Platform.OS = "ios"` and "android": the queue reacts to AppState (background → active), not to the web's `pageshow`. The
 * component still renders with react-native-web, so AppState is driven through its own listener here; this checks the wiring only.
 * A real iPhone and Android with WhatsApp are «Pasos para Claude en el Mac» (NOT VERIFIED here).
 */
const ENGINE = { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink };

describe.each(["ios", "android"] as const)("W6-2 · queue on %s: AppState background → active", (os) => {
  const original = Platform.OS;
  let openURL: ReturnType<typeof vi.spyOn>;
  let listeners: ((state: string) => void)[];
  let addListener: ReturnType<typeof vi.spyOn>;
  let windowOpen: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    Platform.OS = os;
    windowOpen = vi.spyOn(window, "open").mockImplementation(() => null);
    openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    listeners = [];
    addListener = vi.spyOn(AppState, "addEventListener").mockImplementation(((type: string, listener: (state: string) => void) => {
      if (type === "change") listeners.push(listener);
      return { remove: () => { listeners = listeners.filter((item) => item !== listener); } };
    }) as never);
  });
  afterEach(() => { Platform.OS = original; openURL.mockRestore(); addListener.mockRestore(); windowOpen.mockRestore(); });
  const appState = (state: string) => act(() => { for (const listener of [...listeners]) listener(state); });

  it("«inactive» (the system's «open in WhatsApp?» sheet) is not leaving; background → active reports opened once and offers the next person's chat, one tap away", async () => {
    const mock: ContractMock = createContractMock({ whatsapp: ENGINE, webOrigin: "https://done.example" });
    mock.addGuest({ name: "Ana", phone: "+59170000001" });
    mock.addGuest({ name: "Carla", phone: "+59170000003" });
    const { client } = contractClient(mock);
    renderApp(<GuestListScreen celebrationId={mock.celebrationId} onNavigate={() => undefined} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-queue-invite"));
    await screen.findByTestId("whatsapp-queue-picker-confirmed");
    fireEvent.click(screen.getByTestId("whatsapp-queue-picker-open"));
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(1));
    expect(String(openURL.mock.calls[0]?.[0])).toMatch(/^https:\/\/wa\.me\/59170000001\?text=/u);
    // No tab is reserved on a phone: the app hands the link to the system when it arrives (the web's popup blocker does not exist there).
    expect(windowOpen).not.toHaveBeenCalled();
    const opened = () => mock.state.log.filter((request) => request.path.endsWith("/opened"));
    appState("inactive");
    appState("active");
    expect(opened()).toHaveLength(0);
    appState("background");
    appState("active");
    await waitFor(() => expect(opened()).toHaveLength(1));
    appState("background");
    appState("active");
    expect(opened()).toHaveLength(1);
    expect((await screen.findByTestId("whatsapp-queue-next")).textContent).toBe("Abrir WhatsApp para Carla");
    fireEvent.click(screen.getByTestId("whatsapp-queue-next"));
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(2));
    expect(String(openURL.mock.calls[1]?.[0])).toMatch(/^https:\/\/wa\.me\/59170000003\?text=/u);
  });
});
