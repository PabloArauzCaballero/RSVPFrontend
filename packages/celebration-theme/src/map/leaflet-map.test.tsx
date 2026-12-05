import { describe, expect, it } from "vitest";
import { mapInteraction } from "./leaflet-map.js";

/** V28 · a swipe over the guest's map scrolls the page; the host's picker keeps moving the map. */
describe("V28 · the guest's map never traps the page scroll", () => {
  it("on a touch screen the invitation's map does not move with one finger, and pinch still zooms", () => {
    expect(mapInteraction("view", true)).toEqual({ dragging: false, scrollWheelZoom: false, touchZoom: true });
  });
  it("with a mouse the map drags, but the wheel scrolls the page", () => {
    expect(mapInteraction("view", false)).toEqual({ dragging: true, scrollWheelZoom: false, touchZoom: true });
  });
  it("the host's picker keeps every gesture on any device", () => {
    expect(mapInteraction("pick", true)).toEqual({ dragging: true, scrollWheelZoom: true, touchZoom: true });
    expect(mapInteraction("pick", false)).toEqual({ dragging: true, scrollWheelZoom: true, touchZoom: true });
  });
});
