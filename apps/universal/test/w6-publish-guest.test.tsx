import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "@rsvp/api-client";
import { libraryDefault, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createContractMock, MOCK_VALID_TOKEN } from "@rsvp/testing/contract-mock";
import { createTranslator } from "@rsvp/i18n";
import { GuestRsvpScreen } from "../src/guest/rsvp-screen";
import { PublishScreen } from "../src/host/publish-checklist";
import { publicUrl } from "../src/host/device-preview";
import { CELEBRATION, GUEST, baseHandlers, fakeClient, renderApp } from "./support";

/**
 * W6-4 (publish: «Compartir por WhatsApp», no recipient) and W6-5 (the guest writes to the host from the RSVP), on the web build. The real
 * WhatsApp on iPhone and Android is in «Pasos para Claude en el Mac» (NOT VERIFIED here).
 */
const es = createTranslator("es-BO");
let openURL: ReturnType<typeof vi.spyOn>;
beforeEach(() => { openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true); });
afterEach(() => { openURL.mockRestore(); });

describe("W6-4 · publish: «Compartir por WhatsApp»", () => {
  const live = () => fakeClient({ ...baseHandlers({ ...CELEBRATION, status: "PUBLISHED" }), "GET /celebrations/c-1/publish-check": () => ({ ready: true, missingFields: [], status: "PUBLISHED", version: 3 }), "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "GET /celebrations/c-1/public-page": () => ({ celebrationId: "c-1", status: "PUBLISHED", state: "LIVE", version: 3, publicVersion: 3 }) }).client;

  it("opens wa.me without a number, with the title and the public link (the host picks the chat), next to copy", async () => {
    renderApp(<PublishScreen celebrationId="c-1" onNavigate={() => undefined} />, live());
    fireEvent.click(await screen.findByTestId("share-whatsapp"));
    const title = String(CELEBRATION.content["title"] ?? "");
    const text = [title, publicUrl(CELEBRATION.slug)].filter(Boolean).join(" ");
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(whatsappLink({ phone: null, text })));
    expect(String(openURL.mock.calls[0]?.[0])).toMatch(/^https:\/\/wa\.me\/\?text=/u);
    expect(screen.getByTestId("copy-link")).toBeTruthy();
  });

  it("negative: openURL refused → the fallback with the text to copy, never a silence", async () => {
    openURL.mockRejectedValueOnce(new Error("no browser"));
    renderApp(<PublishScreen celebrationId="c-1" onNavigate={() => undefined} />, live());
    fireEvent.click(await screen.findByTestId("share-whatsapp"));
    expect((await screen.findByTestId("share-whatsapp-fallback-status")).textContent).toBe(es("whatsapp.fallback.failedTitle"));
    expect(screen.getByTestId("share-whatsapp-fallback-message").textContent).toContain(publicUrl(CELEBRATION.slug));
  });
});

describe("W6-5 · the guest writes to the host on WhatsApp (app)", () => {
  const anonymous = { getAccessToken: async () => null, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined };
  it("next to the phone: DOne's GUEST_TO_HOST greeting with the celebration's title, to the published host number; nothing of the guest", async () => {
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z"), deadline: "2026-12-01T03:59:00.000Z" });
    mock.addGuest({ name: "Marta Quispe", token: MOCK_VALID_TOKEN, status: "CONFIRMED", version: 1 });
    const client = createApiClient({ baseUrl: "http://gw.test", fetchFn: mock.fetch, tokenStore: anonymous, refreshSession: { refresh: async () => { throw new Error("none"); } } });
    renderApp(<GuestRsvpScreen slug={mock.slug} token={MOCK_VALID_TOKEN} />, client, GUEST);
    const button = await screen.findByTestId("host-contact-whatsapp");
    expect(button.getAttribute("aria-label")).toBe(es("hostMessages.guestToHost.actionFor", { hosts: "Ana y Luis" }));
    fireEvent.click(button);
    const text = renderMessage(libraryDefault("GUEST_TO_HOST").text["es-BO"], { celebracion: "Ana y Luis" }, "GUEST_TO_HOST");
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(whatsappLink({ phone: "+59171234567", text })));
    const url = String(openURL.mock.calls[0]?.[0]);
    expect(url).not.toContain(MOCK_VALID_TOKEN);
    expect(decodeURIComponent(url)).not.toContain("Marta");
    expect(screen.getByTestId("host-contact-phone")).toBeTruthy();
  });

  it("P-2 (decision of 2026-12-06): what the privacy policy says is true: the tap reaches no DOne server, so DOne neither stores the message nor records the tap", async () => {
    const mock = createContractMock({ now: () => new Date("2026-12-04T12:00:00Z"), deadline: "2026-12-01T03:59:00.000Z" });
    mock.addGuest({ name: "Marta Quispe", token: MOCK_VALID_TOKEN, status: "CONFIRMED", version: 1 });
    const requests: string[] = [];
    const fetchFn: typeof fetch = async (input, init) => { requests.push(`${init?.method ?? "GET"} ${String(input instanceof Request ? input.url : input)}`); return mock.fetch(input, init); };
    const client = createApiClient({ baseUrl: "http://gw.test", fetchFn, tokenStore: anonymous, refreshSession: { refresh: async () => { throw new Error("none"); } } });
    renderApp(<GuestRsvpScreen slug={mock.slug} token={MOCK_VALID_TOKEN} />, client, GUEST);
    const button = await screen.findByTestId("host-contact-whatsapp");
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));
    const before = [...requests];
    fireEvent.click(button);
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(1));
    // The chat opens with the number the hosts published on the invitation and a greeting with its title, nothing else.
    expect(String(openURL.mock.calls[0]?.[0])).toBe(whatsappLink({ phone: "+59171234567", text: renderMessage(libraryDefault("GUEST_TO_HOST").text["es-BO"], { celebracion: "Ana y Luis" }, "GUEST_TO_HOST") }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(requests).toEqual(before);
    // The policy names this very button, so renaming it without updating the policy fails here.
    expect(es("legal.privacy.sections.sharing.body")).toContain(`«${es("hostMessages.guestToHost.action")}»`);
  });
});
