import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MapPicker as NativeMapPicker } from "../src/host/map-picker.native";
import { PlaceView as NativePlaceView } from "../src/platform/place-view.native";
import { PlaceView as WebPlaceView } from "../src/platform/place-view";
import { fakeClient, renderApp } from "./support";
import { resetWebViews, webViews } from "./stubs/react-native-webview";

/**
 * E5 · TEST has two domains: the app (personal links, EXPO_PUBLIC_RSVP_ORIGIN) and the public site (seo-web, EXPO_PUBLIC_SITE_URL)
 * that serves `/mapa/incrustado`. The map views must load the public site: on the app domain that page does not exist («Esta
 * página no existe» on the iPhone).
 */
const APP = "https://dev.doneapp.events";
const SITE = "https://invita-dev.doneapp.events";
/** The three origins differ, as in the EAS production build: personal links, the Expo web app and the public site. */
const RSVP = "https://rsvp-dev.doneapp.events";
const MAP_CONFIG = { tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: "© OpenStreetMap contributors", maxZoom: 19, searchEnabled: true };
const PLACE = { id: "p1", name: "Salón Las Palmas", label: "Salón Las Palmas, Santa Cruz de la Sierra", lat: -17.7833, lng: -63.1821 };

beforeEach(() => {
  resetWebViews();
  vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", RSVP);
  vi.stubEnv("EXPO_PUBLIC_APP_URL", APP);
  vi.stubEnv("EXPO_PUBLIC_SITE_URL", SITE);
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("E5 · los mapas de la app cargan la página del sitio público, no la del dominio de la app", () => {
  it("selector nativo: el web view abre invita-dev…/mapa/incrustado y solo admite ese origen", async () => {
    renderApp(<NativeMapPicker initial={{ lat: -16.5, lng: -68.15 }} query="" onPick={vi.fn()} onClose={vi.fn()} />, fakeClient({ "GET /providers/geo/map-config": () => MAP_CONFIG }).client);
    const view = webViews.byId.get("map-webview");
    const uri = view?.source?.uri ?? "";
    expect(new URL(uri).origin).toBe(SITE);
    expect(new URL(uri).pathname).toBe("/mapa/incrustado");
    expect(view?.originWhitelist).toEqual([SITE]);
    expect(view?.onShouldStartLoadWithRequest?.({ url: uri, isTopFrame: true })).toBe(true);
    // The app's own domains (where the page does not exist) and any other site are refused.
    for (const wrong of [APP, RSVP]) {
      expect(view?.onShouldStartLoadWithRequest?.({ url: `${wrong}/mapa/incrustado?lat=1&lng=2`, isTopFrame: true })).toBe(false);
    }
    expect(view?.onShouldStartLoadWithRequest?.({ url: "https://evil.example/mapa/incrustado", isTopFrame: true })).toBe(false);
    await screen.findByTestId("map-picker");
  });

  it("selector nativo: buscar centra el mapa en el lugar, mover el pin cambia el punto y «Listo» guarda el último", async () => {
    const onPick = vi.fn();
    const { client, calls } = fakeClient({ "GET /providers/geo/map-config": () => MAP_CONFIG, "GET /providers/geo/search": () => ({ items: [PLACE] }) });
    renderApp(<NativeMapPicker initial={null} query="" onPick={onPick} onClose={vi.fn()} />, client);
    const view = (): NonNullable<ReturnType<typeof webViews.byId.get>> => { const found = webViews.byId.get("map-webview"); if (!found) throw new Error("no web view"); return found; };
    act(() => { view().onMessage?.({ nativeEvent: { data: JSON.stringify({ bridge: "rsvp-map", type: "ready" }) } }); });
    const use = screen.getByTestId("map-use");
    expect(use.getAttribute("aria-disabled")).toBe("true");
    fireEvent.change(await screen.findByTestId("map-search"), { target: { value: "Salón Las Palmas" } });
    fireEvent.click(await screen.findByTestId("map-search-go"));
    await waitFor(() => expect(calls.some((call) => call.path === "/providers/geo/search")).toBe(true));
    await waitFor(() => expect(webViews.posted.length).toBeGreaterThan(0));
    expect(JSON.parse(webViews.posted.at(-1) ?? "{}")).toMatchObject({ bridge: "rsvp-map", type: "center", lat: PLACE.lat, lng: PLACE.lng });
    // «Listo» right after the search keeps the place found (its name and address travel with the point).
    await waitFor(() => expect(screen.getByTestId("map-use").getAttribute("aria-disabled")).not.toBe("true"));
    fireEvent.click(screen.getByTestId("map-use"));
    expect(onPick).toHaveBeenLastCalledWith({ lat: PLACE.lat, lng: PLACE.lng }, expect.objectContaining({ id: "p1" }));
    // The host moves the map: the pin is now somewhere else, and «Listo» saves that point without the search result.
    act(() => { view().onMessage?.({ nativeEvent: { data: JSON.stringify({ bridge: "rsvp-map", type: "moved", lat: -17.79, lng: -63.2 }) } }); });
    fireEvent.click(screen.getByTestId("map-use"));
    expect(onPick).toHaveBeenLastCalledWith({ lat: -17.79, lng: -63.2 });
  });

  it("vista de lugar nativa: el web view abre el sitio público y rechaza el dominio de la app y el de los enlaces", () => {
    renderApp(<NativePlaceView name="Dulce Sol" point={{ lat: -16.5, lng: -68.15 }} />, fakeClient({}).client);
    fireEvent.click(screen.getByTestId("place-map-toggle"));
    const view = webViews.byId.get("place-webview");
    const uri = view?.source?.uri ?? "";
    expect(new URL(uri).origin).toBe(SITE);
    expect(new URL(uri).pathname).toBe("/mapa/incrustado");
    expect(view?.originWhitelist).toEqual([SITE]);
    for (const wrong of [APP, RSVP]) {
      expect(view?.onShouldStartLoadWithRequest?.({ url: `${wrong}/mapa/incrustado?lat=1&lng=2&mode=view`, isTopFrame: true })).toBe(false);
    }
  });

  it("vista de lugar web: el iframe sale del sitio público", () => {
    renderApp(<WebPlaceView name="Dulce Sol" point={{ lat: -16.5, lng: -68.15 }} />, fakeClient({}).client);
    fireEvent.click(screen.getByTestId("place-map-toggle"));
    const uri = screen.getByTestId("place-iframe").getAttribute("src") ?? "";
    expect(new URL(uri).origin).toBe(SITE);
    expect(new URL(uri).pathname).toBe("/mapa/incrustado");
  });
});
