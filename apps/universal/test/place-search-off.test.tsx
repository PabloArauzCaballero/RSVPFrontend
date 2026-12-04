import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationField } from "../src/host/location-field";
import { MapPicker } from "../src/host/map-picker";
import { fakeClient, HttpFailure, renderApp } from "./support";

vi.mock("leaflet", () => ({ map: vi.fn(() => ({ attributionControl: { setPrefix: vi.fn(), getContainer: vi.fn(() => document.createElement("div")) }, invalidateSize: vi.fn(), remove: vi.fn(), setView: vi.fn(), getCenter: vi.fn() })), tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
  control: { zoom: vi.fn(() => { const control = { addTo: () => control, getContainer: () => document.createElement("div") }; return control; }) } }));

const MAP_CONFIG = { tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: "© OpenStreetMap contributors", maxZoom: 19 };
const config = (searchEnabled: boolean) => ({ "GET /providers/geo/map-config": () => ({ ...MAP_CONFIG, searchEnabled }) });
const searched = (calls: readonly { path: string }[]): boolean => calls.some((call) => call.path === "/providers/geo/search");

afterEach(() => vi.restoreAllMocks());

function Venue() {
  const [name, setName] = useState("");
  return <LocationField name={name} onName={setName} location={null} onLocation={vi.fn()} />;
}

describe("búsqueda de lugares apagada en el backend (searchEnabled: false)", () => {
  const field = (handlers: Parameters<typeof fakeClient>[0]) => {
    const { client, calls } = fakeClient(handlers);
    renderApp(<Venue />, client);
    return calls;
  };

  it("sin «Buscar»: el campo del lugar sigue siendo un texto, Enter no busca y no se llama a /providers/geo/search (que respondería 503)", async () => {
    const calls = field({ ...config(false), "GET /providers/geo/search": () => new HttpFailure(503, { code: "GEOCODING_UNAVAILABLE" }) });
    await waitFor(() => expect(screen.queryByTestId("location-search")).toBeNull());
    const input = screen.getByTestId("location-name");
    fireEvent.change(input, { target: { value: "Salón Las Palmas" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.submit(input);
    expect(screen.queryByText(/OpenStreetMap/)).toBeNull();
    expect(searched(calls)).toBe(false);
    // The text no longer promises a search: only the pin on the map is offered.
    expect(screen.getByText(/Sin punto: tus invitados/)).toBeTruthy();
    expect(screen.queryByText(/Buscar un lugar o dirección/)).toBeNull();
    // The pin on the map keeps working: only the search goes away.
    expect(screen.getByTestId("location-map")).toBeTruthy();
  });

  it("con la búsqueda encendida el botón sigue ahí y busca solo al pulsarlo", async () => {
    const calls = field({ ...config(true), "GET /providers/geo/search": () => ({ items: [], attribution: "© OpenStreetMap contributors" }) });
    expect(screen.getByText(/Sin punto: tus invitados/)).toBeTruthy();
    fireEvent.change(await screen.findByTestId("location-name"), { target: { value: "floresta" } });
    expect(searched(calls)).toBe(false);
    fireEvent.click(await screen.findByTestId("location-search"));
    await waitFor(() => expect(searched(calls)).toBe(true));
  });

  it("si no se puede leer la configuración, la búsqueda sigue disponible (el 503 del servicio ya tiene su mensaje)", async () => {
    const calls = field({});
    expect(await screen.findByTestId("location-search")).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId("location-search")).toBeTruthy();
    expect(searched(calls)).toBe(false);
  });

  it("el selector del mapa oculta su buscador (su única función) y conserva el mapa y «Usar este punto»", async () => {
    const { client, calls } = fakeClient({ ...config(false) });
    renderApp(<MapPicker initial={{ lat: -17.78, lng: -63.18 }} query="" onPick={vi.fn()} onClose={vi.fn()} />, client);
    await screen.findByTestId("map-canvas");
    await waitFor(() => expect(screen.queryByTestId("map-search")).toBeNull());
    expect(screen.queryByTestId("map-search-go")).toBeNull();
    expect(screen.getByTestId("map-use")).toBeTruthy();
    expect(searched(calls)).toBe(false);
  });
});
