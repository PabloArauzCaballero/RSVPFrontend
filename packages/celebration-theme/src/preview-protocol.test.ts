import { describe, expect, it } from "vitest";
import { parsePreviewMessage, parsePreviewPayload, PREVIEW_PAYLOAD, previewMessage } from "./preview-protocol.js";
import { themeFromTemplate } from "./theme.js";
import type { PublicCelebrationView } from "./content.js";

const VIEW = { celebrationId: "c", slug: "ana", locale: "es-BO", availableLocales: ["es-BO"], eventType: { code: "WEDDING", name: "Boda", hostRoles: [] }, enabledSections: ["story"], timeZone: "America/La_Paz", currency: "BOB", templateId: null, content: { title: "Ana" }, localTimes: {}, rsvpDeadline: null, publishedAt: null, version: 1 } as unknown as PublicCelebrationView;
const payload = { theme: themeFromTemplate(null, ["story"]), view: VIEW, gallery: [] };

describe("P10 · the preview message between the app and the site", () => {
  it("a payload survives the trip through JSON (what a web view or postMessage does to it)", () => {
    const sent = JSON.parse(JSON.stringify(previewMessage(payload))) as unknown;
    expect(parsePreviewMessage(sent)).toEqual(JSON.parse(JSON.stringify(payload)));
  });
  it("carries no credential: nothing in the message is a token or a link", () => {
    expect(JSON.stringify(previewMessage(payload))).not.toMatch(/token|credential|#t=/i);
  });
  it.each([
    ["null", null], ["a string", "x"], ["an array", []], ["another type", { type: "other", payload }], ["no theme", { type: PREVIEW_PAYLOAD, payload: { view: VIEW, gallery: [] } }],
    ["no view", { type: PREVIEW_PAYLOAD, payload: { theme: payload.theme, gallery: [] } }], ["no gallery", { type: PREVIEW_PAYLOAD, payload: { theme: payload.theme, view: VIEW } }],
    ["a view without content", { type: PREVIEW_PAYLOAD, payload: { ...payload, view: { slug: "a", locale: "es-BO" } } }]
  ])("%s is ignored", (_name, data) => expect(parsePreviewMessage(data)).toBeNull());
  it("L4 · carries the section the host just changed, only as a plain section id with a whole counter", () => {
    expect(parsePreviewPayload(JSON.parse(JSON.stringify({ ...payload, focus: { section: "story", seq: 3 } })))?.focus).toEqual({ section: "story", seq: 3 });
    for (const focus of ["story", { section: "", seq: 1 }, { section: "x y", seq: 1 }, { section: "<img>", seq: 1 }, { section: "#story", seq: 1 }, { section: "a".repeat(65), seq: 1 }, { section: "story" }, { section: "story", seq: -1 }, { section: "story", seq: 1.5 }, { section: "story", seq: "2" }, null]) {
      expect(parsePreviewPayload({ ...payload, focus })).not.toHaveProperty("focus");
    }
    expect(parsePreviewPayload(payload)).not.toHaveProperty("focus");
  });
  it("V-E · an editor may ask for the places' maps already open (maps: open); anything else is ignored", () => {
    expect(parsePreviewPayload({ ...payload, maps: "open" })?.maps).toBe("open");
    expect(parsePreviewPayload({ ...payload, maps: "closed" })).not.toHaveProperty("maps");
    expect(parsePreviewPayload({ ...payload, maps: true })).not.toHaveProperty("maps");
    expect(parsePreviewPayload(payload)).not.toHaveProperty("maps");
  });

  it("L4 · an editor may ask for the invitation alone (chrome: bare); anything else is ignored", () => {
    expect(parsePreviewPayload({ ...payload, chrome: "bare" })?.chrome).toBe("bare");
    expect(parsePreviewPayload({ ...payload, chrome: "none" })).not.toHaveProperty("chrome");
    expect(parsePreviewPayload(payload)).not.toHaveProperty("chrome");
  });
  it("parsePreviewPayload reads a payload without the envelope (the native bridge)", () => {
    expect(parsePreviewPayload(JSON.parse(JSON.stringify(payload)))).not.toBeNull();
    expect(parsePreviewPayload({})).toBeNull();
  });
});
