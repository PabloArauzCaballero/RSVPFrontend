import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapPicker } from "../src/host/map-picker";
import { mapTileUrl, OSM_TILE_URL } from "../src/platform/map-tiles";
import { fakeClient, renderApp } from "./support";

const leaflet = vi.hoisted(() => {
  const credit = document.createElement("div");
  const created = { attributionControl: { setPrefix: vi.fn(), getContainer: vi.fn(() => credit) }, invalidateSize: vi.fn(), remove: vi.fn(), setView: vi.fn(), getCenter: vi.fn() };
  // Leaflet's zoom control builds two links (title and aria-label from its options) inside a bar.
  const zoomBar = document.createElement("div");
  const zoom = vi.fn((options: { zoomInTitle: string; zoomOutTitle: string }) => {
    zoomBar.replaceChildren(...[options.zoomInTitle, options.zoomOutTitle].map((title) => Object.assign(document.createElement("a"), { title })));
    const control = { addTo: vi.fn(() => control), getContainer: vi.fn(() => zoomBar) };
    return control;
  });
  return { created, credit, zoom, zoomBar, map: vi.fn((_element: unknown, _options: Record<string, unknown>) => created), tileLayer: vi.fn((_url: string, _options: Record<string, unknown>) => ({ addTo: vi.fn(), remove: vi.fn() })) };
});
vi.mock("leaflet", () => ({ map: leaflet.map, tileLayer: leaflet.tileLayer, control: { zoom: leaflet.zoom } }));

const openPicker = async (handlers: Parameters<typeof fakeClient>[0] = {}): Promise<readonly [string, Record<string, unknown>]> => {
  renderApp(<MapPicker initial={{ lat: -17.78, lng: -63.18 }} query="" onPick={vi.fn()} onClose={vi.fn()} />, fakeClient(handlers).client);
  await screen.findByTestId("map-canvas");
  await waitFor(() => expect(leaflet.tileLayer).toHaveBeenCalledTimes(1));
  const [call] = leaflet.tileLayer.mock.calls;
  if (!call) throw new Error("no tile layer");
  return call;
};

afterEach(() => { vi.unstubAllEnvs(); leaflet.tileLayer.mockClear(); leaflet.map.mockClear(); });

describe("teselas del selector de ubicación", () => {
  it("cada tesela envía solo el origen aunque la página sea no-referrer, con la atribución de OpenStreetMap", async () => {
    const [url, options] = await openPicker();
    expect(url).toBe("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(options.referrerPolicy).toBe("strict-origin-when-cross-origin");
    expect(String(options.attribution)).toContain("https://www.openstreetmap.org/copyright");
    expect(String(options.attribution)).toContain("OpenStreetMap");
  });

  it("el servidor de teselas se cambia con EXPO_PUBLIC_MAP_TILE_URL, sin tocar la política de referente", async () => {
    vi.stubEnv("EXPO_PUBLIC_MAP_TILE_URL", " https://tiles.example.com/{z}/{x}/{y}.png ");
    const [url, options] = await openPicker();
    expect(url).toBe("https://tiles.example.com/{z}/{x}/{y}.png");
    expect(options.referrerPolicy).toBe("strict-origin-when-cross-origin");
  });

  it("el servidor de teselas y la atribución los dicta el backend en tiempo de ejecución (map-config), sin publicar la app", async () => {
    const [url, options] = await openPicker({ "GET /providers/geo/map-config": () => ({ tileUrl: "https://tiles.example.org/{z}/{x}/{y}.png", attribution: "© Otro <b>proveedor</b>", maxZoom: 18, searchEnabled: true }) });
    expect(url).toBe("https://tiles.example.org/{z}/{x}/{y}.png");
    expect(options.referrerPolicy).toBe("strict-origin-when-cross-origin");
    expect(String(options.attribution)).toContain("Otro &#60;b&#62;proveedor&#60;/b&#62;");
    expect(String(options.attribution)).not.toContain("<b>");
    expect(options.maxZoom).toBe(18);
  });

  it("una configuración del backend inservible (http, sin {z}/{x}/{y}) deja el servidor de OpenStreetMap", async () => {
    const [url] = await openPicker({ "GET /providers/geo/map-config": () => ({ tileUrl: "http://evil.example/x.png", attribution: "x", maxZoom: 18, searchEnabled: true }) });
    expect(url).toBe(OSM_TILE_URL);
  });

  it("un map-config lento no deja el mapa en blanco: abre con OpenStreetMap y cambia a las teselas del backend al llegar", async () => {
    let release: (value: unknown) => void = () => undefined;
    const pending = new Promise((resolve) => { release = resolve; });
    renderApp(<MapPicker initial={null} query="" onPick={vi.fn()} onClose={vi.fn()} />, fakeClient({ "GET /providers/geo/map-config": () => pending }).client);
    await screen.findByTestId("map-canvas");
    await waitFor(() => expect(leaflet.tileLayer).toHaveBeenCalledTimes(1), { timeout: 4000 });
    expect(leaflet.tileLayer.mock.calls[0]?.[0]).toBe(OSM_TILE_URL);
    expect(leaflet.map).toHaveBeenCalledTimes(1);
    release({ tileUrl: "https://tiles.example.org/{z}/{x}/{y}.png", attribution: "© Otro", maxZoom: 18, searchEnabled: true });
    await waitFor(() => expect(leaflet.tileLayer).toHaveBeenCalledTimes(2));
    expect(leaflet.tileLayer.mock.calls[1]?.[0]).toBe("https://tiles.example.org/{z}/{x}/{y}.png");
    expect(leaflet.map).toHaveBeenCalledTimes(1);
  });

  it("acepta la ranura {s} de subdominios", () => {
    vi.stubEnv("EXPO_PUBLIC_MAP_TILE_URL", "https://{s}.tiles.example.com/{z}/{x}/{y}.png");
    expect(mapTileUrl()).toBe("https://{s}.tiles.example.com/{z}/{x}/{y}.png");
  });

  it.each(["", "   ", "http://tiles.example.com/{z}/{x}/{y}.png", "/teselas/{z}/{x}/{y}.png", "https://tiles.example.com/{z}/{x}.png", "https://usuario:clave@tiles.example.com/{z}/{x}/{y}.png", "https:// /{z}/{x}/{y}.png"])(
    "un valor inservible (%j) deja el servidor de OpenStreetMap",
    (value) => {
      vi.stubEnv("EXPO_PUBLIC_MAP_TILE_URL", value);
      expect(mapTileUrl()).toBe(OSM_TILE_URL);
    }
  );
});

describe("V11–V15 · Marca el lugar en el mapa", () => {
  const SCZ = [
    { id: "way/101", name: "Avenida Mutualista", label: "Avenida Mutualista, Santa Cruz de la Sierra, Bolivia", lat: -17.7601, lng: -63.159 },
    { id: "way/102", name: "Calle Mutualista", label: "Calle Mutualista, Montero, Santa Cruz, Bolivia", lat: -17.34, lng: -63.25 }
  ];
  const observers: { callback: (entries: unknown[]) => void; targets: Element[] }[] = [];
  class FakeResizeObserver {
    readonly entry: { callback: (entries: unknown[]) => void; targets: Element[] };
    constructor(callback: (entries: unknown[]) => void) { this.entry = { callback, targets: [] }; observers.push(this.entry); }
    observe(target: Element): void { this.entry.targets.push(target); }
    unobserve(target: Element): void { this.entry.targets = this.entry.targets.filter((item) => item !== target); }
    disconnect(): void { this.entry.targets = []; }
  }
  afterEach(() => { observers.length = 0; vi.unstubAllGlobals(); leaflet.created.setView.mockClear(); leaflet.created.invalidateSize.mockClear(); });

  it("V11: busca con el país y la ciudad de la celebración; V14: marca el resultado elegido y centra el mapa en él", async () => {
    const { client, calls } = fakeClient({ "GET /providers/geo/search": () => ({ items: SCZ, attribution: "© OpenStreetMap contributors" }) });
    renderApp(<MapPicker initial={null} query="Av. Mutualista" area={{ country: "BO", city: "santa-cruz" }} onPick={vi.fn()} onClose={vi.fn()} />, client);
    expect(await screen.findByText(/Buscamos primero en Santa Cruz de la Sierra/)).toBeTruthy();
    fireEvent.click(await screen.findByTestId("map-search-go"));
    const first = await screen.findByTestId("map-search-result-0");
    const params = new URL(`https://x${calls.find((call) => call.path === "/providers/geo/search")?.url}`).searchParams;
    expect([params.get("q"), params.get("country"), params.get("city")]).toEqual(["Av. Mutualista", "BO", "santa-cruz"]);
    // The first result is shown at once, and the list says which one the map is on: `aria-current` (a button cannot be
    // `aria-selected`, axe aria-allowed-attr) and a name that is the visible text, name then address (axe label-content-name-mismatch).
    await waitFor(() => expect(first.getAttribute("aria-current")).toBe("true"));
    expect(first.getAttribute("role")).toBe("button");
    expect(first.hasAttribute("aria-selected")).toBe(false);
    expect(first.hasAttribute("aria-label")).toBe(false);
    expect(first.textContent).toBe("Avenida MutualistaSanta Cruz de la Sierra, Bolivia");
    await waitFor(() => expect(leaflet.created.setView).toHaveBeenLastCalledWith([-17.7601, -63.159], 17));
    fireEvent.click(screen.getByTestId("map-search-result-1"));
    await waitFor(() => expect(screen.getByTestId("map-search-result-1").getAttribute("aria-current")).toBe("true"));
    expect(screen.getByTestId("map-search-result-0").hasAttribute("aria-current")).toBe(false);
    expect(leaflet.created.setView).toHaveBeenLastCalledWith([-17.34, -63.25], 17);
    // V13: the map carries the only OpenStreetMap credit; the list does not repeat it.
    expect(screen.queryByText("© OpenStreetMap")).toBeNull();
  });

  it("V12: el mapa vuelve a medirse cuando su caja cambia (resultados que aparecen, teclado, giro)", async () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    renderApp(<MapPicker initial={{ lat: -17.78, lng: -63.18 }} query="" onPick={vi.fn()} onClose={vi.fn()} />, fakeClient({}).client);
    const canvas = await screen.findByTestId("map-canvas");
    await waitFor(() => expect(observers.some((observer) => observer.targets.includes(canvas))).toBe(true));
    leaflet.created.invalidateSize.mockClear();
    observers.forEach((observer) => observer.callback([]));
    expect(leaflet.created.invalidateSize).toHaveBeenCalled();
  });

  it("V13: la atribución es una sola, pequeña (11 px) y en una línea; V15: la punta del pin es el centro exacto del mapa", async () => {
    renderApp(<MapPicker initial={{ lat: -17.78, lng: -63.18 }} query="" onPick={vi.fn()} onClose={vi.fn()} />, fakeClient({}).client);
    await screen.findByTestId("map-canvas");
    await waitFor(() => expect(leaflet.credit.style.font).toContain("11px"));
    expect(leaflet.credit.style.whiteSpace).toBe("nowrap");
    const pin = getComputedStyle(screen.getByTestId("map-pin"));
    expect([pin.top, pin.left, pin.marginTop, pin.marginLeft, pin.width]).toEqual(["50%", "50%", "-32px", "-11px", "22px"]);
  });

  it("los botones de zoom miden 44 px y hablan el idioma de la app (Leaflet trae «Zoom in» en inglés y 30 px)", async () => {
    renderApp(<MapPicker initial={{ lat: -17.78, lng: -63.18 }} query="" onPick={vi.fn()} onClose={vi.fn()} />, fakeClient({}).client);
    await screen.findByTestId("map-canvas");
    await waitFor(() => expect(leaflet.zoom).toHaveBeenCalled());
    expect(leaflet.map.mock.calls.at(-1)?.[1]).toMatchObject({ zoomControl: false });
    expect(leaflet.zoom).toHaveBeenLastCalledWith({ zoomInTitle: "Acercar el mapa", zoomOutTitle: "Alejar el mapa" });
    const buttons = [...leaflet.zoomBar.querySelectorAll("a")];
    expect(buttons.map((button) => [button.style.width, button.style.height])).toEqual([["44px", "44px"], ["44px", "44px"]]);
  });
});
