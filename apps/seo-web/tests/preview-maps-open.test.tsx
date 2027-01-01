// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PREVIEW_PAYLOAD, themeFromTemplate } from "@rsvp/celebration-theme";
import { PreviewReceiver } from "../components/preview-receiver";
import { VIEW } from "./celebration-fixtures";

const APP = "https://app.test";
const POINT = { lat: -17.7712, lng: -63.1745, address: "Av. Mutualista, 3er anillo", forName: VIEW.content["venueName"], source: "pin" };
const view = { ...VIEW, content: { ...VIEW.content, locations: { main: POINT } } };
const payload = () => ({ theme: themeFromTemplate(null, view.enabledSections), view, gallery: [] });
const parent = { postMessage: () => undefined };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const send = (data: unknown): void => { act(() => { window.dispatchEvent(new MessageEvent("message", { data, origin: APP, source: parent as unknown as MessageEventSource })); }); };

describe("V-E · la vista previa del editor muestra el lugar con su mapa y su pin", () => {
  it("con maps: open el mapa del lugar sale abierto, con «Cómo llegar» de OpenStreetMap y «Copiar dirección»; sin la marca, como lo ve el invitado", async () => {
    // No network in the test: the map settings fall back to OpenStreetMap's own server.
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    Object.defineProperty(window, "parent", { configurable: true, value: parent });
    const { container, findByRole } = render(<PreviewReceiver origins={[APP]} />);
    send({ type: PREVIEW_PAYLOAD, payload: payload() });
    // The guest's page: the map waits behind «Ver mapa» (nothing reaches OpenStreetMap before the guest asks).
    expect((await findByRole("button", { name: "Ver mapa" })).getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector(".celebration-location-map")).toBeNull();
    cleanup();
    const editor = render(<PreviewReceiver origins={[APP]} />);
    send({ type: PREVIEW_PAYLOAD, payload: { ...payload(), chrome: "bare", maps: "open" } });
    expect((await editor.findByRole("button", { name: "Ocultar mapa" })).getAttribute("aria-expanded")).toBe("true");
    expect(editor.container.querySelector(".celebration-location-map")).not.toBeNull();
    const directions = editor.getAllByRole("link", { name: /Cómo llegar/ }).map((link) => link.getAttribute("href"));
    expect(directions).toContain("https://www.openstreetmap.org/directions?route=%3B-17.771200%2C-63.174500");
    expect(editor.getAllByRole("button", { name: "Copiar dirección" }).length).toBeGreaterThan(0);
  });
});
