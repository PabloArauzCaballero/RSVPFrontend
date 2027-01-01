// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, forwardRef, useImperativeHandle } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type * as CelebrationTheme from "@rsvp/celebration-theme";

/**
 * V12 · On the iPhone the map of «Marca el lugar en el mapa» painted only its top part (the rest grey) and the pin, fixed in the middle of the
 * web view, was not over the centre the app saves. The page's canvas also carries `.celebration-map`, whose height is the invitation's
 * (clamp(14rem, 55vw, 20rem)); both rules weighed one class, so the stylesheet loaded last decided. Chromium at 390 × 520 measured 224 px.
 */
const css = (path: string): string => readFileSync(join(__dirname, path), "utf8");
const specificity = (selector: string): number => (selector.match(/[.#[:]/g) ?? []).length;
/** Every rule of a stylesheet whose declarations set a height, by selector (enough for these flat files). */
function heights(sheet: string): { readonly selector: string; readonly height: string }[] {
  return [...sheet.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors = "", body = ""]) => {
    const height = /(?:^|;)\s*height\s*:\s*([^;]+)/.exec(body)?.[1]?.trim();
    return height ? selectors.split(",").map((selector) => ({ selector: selector.trim(), height })) : [];
  });
}

describe("V12 · the embedded map fills the web view", () => {
  it("the canvas rule outweighs the invitation's map height whatever the order the stylesheets load", () => {
    const canvas = heights(css("../app/globals.css")).filter((rule) => rule.selector.includes("map-embed-canvas"));
    const invitation = heights(css("../../../packages/celebration-theme/styles.css")).filter((rule) => /\.celebration-map(?:\[[^\]]*\]|:[\w-]+)*$/.test(rule.selector)); // rules on the map element itself
    expect(canvas.map((rule) => rule.height)).toEqual(["100%"]);
    expect(invitation.length).toBeGreaterThan(0);
    for (const rule of invitation) expect(specificity(canvas[0]?.selector ?? "")).toBeGreaterThan(specificity(rule.selector));
  });

  it("the pin is the invitation's (22 × 32 px) and its tip is the middle of the page", () => {
    const pin = /\.map-embed > \.map-embed-pin \{([^}]*)\}/.exec(css("../app/globals.css"))?.[1] ?? "";
    expect(pin).toMatch(/left: 50%; top: 50%;/);
    expect(pin).toMatch(/width: 22px; height: 32px; margin: -32px 0 0 -11px;/);
  });
});

const handle = vi.hoisted(() => ({ invalidateSize: vi.fn(), setView: vi.fn(), center: vi.fn() }));
vi.mock("@rsvp/celebration-theme", async (original) => ({
  ...(await original<typeof CelebrationTheme>()),
  LeafletMap: forwardRef(function FakeMap({ handle: ref }: { readonly handle?: unknown }, _ignored) {
    useImperativeHandle(ref as never, () => handle, []);
    return <div data-testid="fake-map" />;
  })
}));

describe("V12 · the app asks the page to measure the map again", () => {
  afterEach(() => { vi.unstubAllGlobals(); handle.invalidateSize.mockClear(); handle.setView.mockClear(); delete (window as { ReactNativeWebView?: unknown }).ReactNativeWebView; });

  it("a «resize» message from the web view re-measures the map and keeps it where it is; «center» still moves it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ tileUrl: "https://tiles.test/{z}/{x}/{y}.png", attribution: "© OpenStreetMap contributors", maxZoom: 19, searchEnabled: true }), { status: 200 })));
    (window as { ReactNativeWebView?: unknown }).ReactNativeWebView = { postMessage: vi.fn() };
    const { MapEmbed } = await import("../components/map-embed");
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => { root.render(<MapEmbed start={{ lat: -17.76, lng: -63.16 }} zoom={17} label="Mapa" />); });
    await vi.waitFor(() => expect(host.querySelector("[data-testid=fake-map]")).not.toBeNull());
    const send = (data: unknown): void => { window.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data) })); };
    act(() => send({ bridge: "rsvp-map", type: "resize" }));
    expect(handle.invalidateSize).toHaveBeenCalledTimes(1);
    expect(handle.setView).not.toHaveBeenCalled();
    act(() => send({ bridge: "rsvp-map", type: "center", lat: -17.7601, lng: -63.159, zoom: 17 }));
    expect(handle.setView).toHaveBeenCalledWith({ lat: -17.7601, lng: -63.159 }, 17);
    act(() => root.unmount());
  });
});
