import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DesignEditorScreen } from "../src/host/design-editor-screen";
import { themeFromDraft } from "../src/host/design-live-preview";
import { fixture } from "../../../packages/design-editor/src/test/fixture";
import { baseHandlers, fakeClient, renderApp } from "./support";
import { previewSeenBy } from "./preview-frame";
import { webViews } from "./stubs/react-native-webview";

const SITE = "https://site.test";
const document = fixture();
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: "c-1", name: "Diseño de la invitación", draftVersion: 4, publishedVersion: null, hasUnpublishedChanges: true, document, createdAt: "2026-11-24T00:00:00Z", updatedAt: "2026-11-24T00:00:00Z" };
beforeEach(() => { vi.stubEnv("EXPO_PUBLIC_SITE_URL", SITE); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe("V2 · /diseno dibuja la invitación real con los datos de la celebración", () => {
  it("el tema sale del borrador en memoria, sin esperar a guardar ni a bajar una plantilla", () => {
    const theme = themeFromDraft(document, ["story", "rsvp"], null);
    expect(theme.design?.pages.length).toBe(document.pages.length);
    expect(theme.palette.accent).toBe(document.tokens.palettes.light.accent);
    const changed = { ...document, tokens: { ...document.tokens, palettes: { ...document.tokens.palettes, light: { ...document.tokens.palettes.light, accent: "#123456" } } } };
    expect(themeFromDraft(changed, ["story"], "t-1").palette.accent).toBe("#123456");
  });

  it("el lienzo del editor se acompaña del marco de la invitación del sitio, con nombre accesible, y sin los recuadros de sección", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/design": () => record, "GET /media/designs/d-1/versions": () => ({ items: [] }) });
    renderApp(<DesignEditorScreen celebrationId="c-1" onNavigate={vi.fn()} />, client);
    const live = await screen.findByTestId("live-preview");
    expect(webViews.byId.get("preview-frame-mobile")?.source?.uri).toBe(`${SITE}/vista-previa`);
    expect(live.hidden).toBe(false);
    expect(screen.queryByTestId("design-frame")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Escritorio" }));
    expect(webViews.byId.get("preview-frame-desktop")?.source?.uri).toBe(`${SITE}/vista-previa`);
  });

  it("lo que el anfitrión teclea llega al marco sin guardar: el color nuevo y los datos de la celebración", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /media/celebrations/c-1/design": () => record, "GET /media/designs/d-1/versions": () => ({ items: [] }) });
    renderApp(<DesignEditorScreen celebrationId="c-1" onNavigate={vi.fn()} />, client);
    await screen.findByTestId("live-preview");
    fireEvent.click(screen.getByRole("tab", { name: "Colores" }));
    fireEvent.change(within(screen.getByRole("group", { name: "Modo claro" })).getByLabelText("Acento"), { target: { value: "#123456" } });
    const sent = previewSeenBy("preview-frame-mobile");
    expect(sent).toContain("#123456");
    expect(sent).toContain("c-1");
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
  });
});
