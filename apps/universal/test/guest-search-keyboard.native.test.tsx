import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Platform } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { contractClient, renderApp } from "./support";

/**
 * Seen on an iPhone (iOS 26, 402×874): the bar rides on top of the keyboard, so typing in the search showed «1 persona de 61» half covered and nobody
 * under it. The keyboard itself does not exist here: this checks that the bar leaves while the search has the focus, and that a browser keeps it.
 */
describe.each(["ios", "android", "web"] as const)("guest search on %s", (os) => {
  const original = Platform.OS;
  afterEach(() => { Platform.OS = original; });

  it("the bar gives its place to the people found while the keyboard is up, and comes back", async () => {
    Platform.OS = os;
    const mock = createContractMock({});
    mock.addGuest({ name: "Carla Vega", phone: "+59170000003" });
    renderApp(<GuestListScreen celebrationId={mock.celebrationId} onNavigate={() => undefined} />, contractClient(mock).client);
    const search = await screen.findByTestId("guest-search");
    await screen.findByTestId("add-guest");
    fireEvent.focus(search);
    if (os === "web") expect(screen.getByTestId("add-guest")).toBeTruthy();
    else await waitFor(() => expect(screen.queryByTestId("add-guest")).toBeNull());
    fireEvent.change(search, { target: { value: "7000 0003" } });
    await waitFor(() => expect(screen.getAllByText("Carla Vega").length).toBeGreaterThan(0));
    fireEvent.blur(search);
    expect(await screen.findByTestId("add-guest")).toBeTruthy();
    expect(screen.getByTestId("invite")).toBeTruthy();
  });
});
