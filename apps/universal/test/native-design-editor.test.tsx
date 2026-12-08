import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Alert, Linking } from "react-native";
import { design } from "@rsvp/celebration-theme";
import { moveSection, setCoverDrawing, setCoverPhoto } from "@rsvp/design-editor/core";
import { setPageAnimation } from "@rsvp/design-editor";
import { themeFromTemplate, type PublicCelebrationView } from "@rsvp/celebration-theme/model";
import { PreviewFrame } from "../src/host/preview-stage";
import { DesignEditorScreen as NativeEditor } from "../src/host/design-editor-screen.native";
import { DesignEditorScreen as WebEditor } from "../src/host/design-editor-screen";
import { catalogueStylesheetUrl, fontFileFromCss } from "../src/host/native-editor/catalogue-fonts-model";
import { thumbSize } from "../src/host/native-editor/templates-tool";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { baseHandlers, fakeClient, HttpFailure, renderApp, TEMPLATES, type Call, type Handler } from "./support";
import { resetWebViews, webViews } from "./stubs/react-native-webview";
import { previewSeenBy } from "./preview-frame";
import type * as LeaveGuard from "../src/host/leave-guard";

// The stack navigator does not exist in jsdom; the guard is the same one the web view editor had (its intent is tested there).
vi.mock("../src/host/leave-guard", async (importOriginal) => ({ ...(await importOriginal<typeof LeaveGuard>()), useLeaveGuard: vi.fn() }));

afterEach(() => { cleanup(); resetWebViews(); vi.restoreAllMocks(); vi.useRealTimers(); });

const SECTIONS = ["story", "schedule", "venues", "gallery", "dressCode", "gifts", "faq", "recommendations", "rsvp"];
const document = design.convertV1ToV2(
  { palette: { canvas: "#FBF7F0", surface: "#FFFFFF", text: "#2B2622", accent: "#7A5230", muted: "#665C52" }, typography: { heading: "'Cormorant Garamond', Georgia, serif", body: "'Source Sans 3', Arial, sans-serif" }, sectionStyle: "bands" },
  "classic", SECTIONS
);
const record = { id: "d-1", kind: "CELEBRATION", celebrationId: "c-1", name: "Diseño de la invitación", draftVersion: 4, publishedVersion: 1, hasUnpublishedChanges: true, document, createdAt: "2026-11-24T00:00:00Z", updatedAt: "2026-11-24T00:00:00Z" };
type Doc = typeof document;

/**
 * A v2 design as the server keeps them, richer than a converted template: the host's own HTML and CSS, a monogram, an element of
 * the story hidden by hand, a block of a type this app does not know yet, and what the phone does not edit: a cover photo, a cover
 * drawing, an entrance animation and a desktop canvas. The editor must carry all of it untouched.
 */
const storyPage = document.pages.find((page) => page.section === "story") as design.DesignPage;
const STORY_ELEMENT = storyPage.canvases.mobile.elements[0]?.id ?? "";
const withExtras = setPageAnimation(storyPage.id, "aparecer")(setCoverDrawing("rings")(setCoverPhoto("m-cover")(document)));
const coverPage = withExtras.pages[0] as design.DesignPage;
const richBase: Doc = { ...withExtras, pages: withExtras.pages.map((page) => (page === coverPage ? { ...page, canvases: { ...page.canvases, desktop: { ...page.canvases.mobile, columns: 12 } } } : page)) };
const rich: Doc = {
  ...richBase,
  custom: { ...document.custom, html: "<p class=\"mio\">Hola</p>", css: ".mio { color: #123456; }" },
  tokens: { ...document.tokens, typography: { ...document.tokens.typography, monogram: { family: "great-vibes", weights: [400] } } },
  blocks: [...document.blocks, { id: "future-1", type: "futureThing", config: { anything: true } } as unknown as Doc["blocks"][number]],
  pages: richBase.pages.map((page) => (page.id !== storyPage.id ? page : { ...page, canvases: { ...page.canvases, mobile: { ...page.canvases.mobile, elements: [...page.canvases.mobile.elements, { ...(page.canvases.mobile.elements[0] as design.DesignElement), id: "el-story-hidden", block: "future-1", y: 40, visible: false }] } } }))
};

function handlers(extra: Record<string, Handler> = {}): Record<string, Handler> {
  return {
    ...baseHandlers(),
    "GET /media/celebrations/c-1/design": () => record,
    "GET /media/designs/d-1/versions": () => ({ items: [] }),
    "GET /media/templates": () => ({ items: TEMPLATES }),
    "GET /media/celebrations/c-1/assets": () => ({ items: [] }),
    "PUT /media/designs/d-1/draft": (call: Call) => ({ ...record, draftVersion: Number((call.headers.get("if-match") ?? "0").replaceAll('"', "")) + 1 }),
    ...extra
  };
}

const saved = (calls: readonly Call[]): Doc[] => calls.filter((call) => call.method === "PUT" && call.path === "/media/designs/d-1/draft").map((call) => (call.body as { document: Doc }).document);

async function openNative(extra: Record<string, Handler> = {}, navigate = vi.fn()) {
  const api = fakeClient(handlers(extra));
  renderApp(<NativeEditor celebrationId="c-1" onNavigate={navigate} debounceMs={20} />, api.client);
  await screen.findByTestId("tool-templates");
  return { ...api, navigate };
}
const tool = (id: string): void => { fireEvent.click(screen.getByTestId(`tool-${id}`)); };
const settle = async (ms = 60): Promise<void> => { await act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); }); };

describe("L4 · editor nativo en el teléfono", () => {
  it("una sola barra con atrás estándar, la invitación real arriba y cinco herramientas abajo, sin el editor web dentro", async () => {
    await openNative();
    const header = screen.getByTestId("editor-back");
    // The accessible name is the visible word (WCAG 2.5.3: «Toca Atrás» works with Voice Control) and never names a destination it cannot know.
    expect(header.getAttribute("aria-label")).toBe("Atrás");
    expect(header.textContent).toContain("Atrás");
    expect(header.querySelector("[data-nav-icon]")?.getAttribute("data-nav-icon")).toBe("back");
    expect(screen.getAllByTestId("editor-back")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Tu invitación" })).toBeTruthy();
    expect(screen.getByTestId("save-status").textContent).toBe("Guardado");
    const tabs = within(screen.getByRole("tablist", { name: "Herramientas" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Plantillas", "Textos", "Secciones", "Estilo", "Publicar"]);
    // The preview is the site's renderer (the only web view left); the editor page itself is never loaded.
    await waitFor(() => expect(within(screen.getByTestId("editor-preview")).getByTestId("preview-frame-mobile")).toBeTruthy());
    expect([...webViews.byId.keys()]).not.toContain("design-editor-webview");
    expect(screen.queryByText("DOne")).toBeNull();
  });

  it("cada herramienta se abre en una hoja con su nombre, se cierra con la X o tocando la misma pestaña", async () => {
    await openNative();
    tool("sections");
    expect(screen.getByRole("tabpanel", { name: "Secciones" })).toBeTruthy();
    expect(screen.getByTestId("tool-sections").getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Cerrar Secciones" }));
    expect(screen.queryByTestId("sheet-sections")).toBeNull();
    tool("style");
    expect(screen.getByTestId("sheet-style")).toBeTruthy();
    tool("style");
    expect(screen.queryByTestId("sheet-style")).toBeNull();
  });

  it("Secciones: el botón de regalos no tiene interruptor; ocultar y ordenar guardan solos con If-Match", async () => {
    const { calls } = await openNative();
    tool("sections");
    const gifts = screen.getByTestId("section-row-gifts");
    expect(within(gifts).queryByRole("switch")).toBeNull();
    expect(within(gifts).getByText("Siempre visible", { exact: false })).toBeTruthy();
    const faq = screen.getByRole("switch", { name: "Preguntas frecuentes" });
    expect(faq.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(faq);
    expect(screen.getByRole("switch", { name: "Preguntas frecuentes" }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("button", { name: "Subir Nuestra historia" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Bajar Nuestra historia" }));
    expect(screen.getByTestId("save-status").textContent).toBe("Sin guardar");
    await waitFor(() => expect(saved(calls)).toHaveLength(1));
    const put = calls.find((call) => call.method === "PUT");
    expect(put?.headers.get("if-match")).toBe('"4"');
    const doc = saved(calls)[0] as Doc;
    expect(doc.pages.filter((page) => page.kind === "section").map((page) => page.section).slice(0, 2)).toEqual(["schedule", "story"]);
    expect(doc.pages.find((page) => page.section === "faq")?.canvases.mobile.elements.every((element) => !element.visible)).toBe(true);
    await waitFor(() => expect(screen.getByTestId("save-status").textContent).toBe("Guardado"));
  });

  it("los botones de la hoja y de la barra miden al menos 44 pt", async () => {
    await openNative();
    tool("sections");
    const minimum = (node: HTMLElement): void => {
      const style = node.style;
      expect(Number.parseFloat(style.minHeight || style.height)).toBeGreaterThanOrEqual(44);
    };
    minimum(screen.getByRole("button", { name: "Bajar Nuestra historia" }));
    minimum(screen.getByRole("button", { name: "Cerrar Secciones" }));
    minimum(screen.getByTestId("editor-back"));
    minimum(screen.getByTestId("editor-undo"));
    for (const tab of screen.getAllByRole("tab")) minimum(tab);
  });

  it("Textos: escribe, guarda y deshace; un texto obligatorio vacío lo dice y vuelve al anterior", async () => {
    const { calls } = await openNative();
    tool("texts");
    const gifts = screen.getByLabelText("Texto del botón de regalos");
    fireEvent.change(gifts, { target: { value: "Ver la lista" } });
    await waitFor(() => expect(saved(calls).at(-1)?.blocks.find((block) => block.type === "giftsCta")?.config["label"]).toBe("Ver la lista"));
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(saved(calls).at(-1)?.blocks.find((block) => block.type === "giftsCta")?.config["label"]).toBeUndefined());
    const confirm = screen.getByLabelText("Texto del botón de confirmar");
    expect(confirm).toBeTruthy();
    expect(screen.getByText(/se editan con los datos de tu celebración/)).toBeTruthy();
  });

  it("Estilo: paletas del evento, colores propios y letras mostradas con su propia fuente", async () => {
    const { calls } = await openNative();
    tool("style");
    fireEvent.click(screen.getByRole("button", { name: "Usar la paleta Salvia" }));
    expect(screen.getByRole("button", { name: "Salvia, la paleta en uso" })).toBeTruthy();
    // Every family is a download: the full list only comes on request.
    expect(screen.queryByTestId("font-heading-great-vibes")).toBeNull();
    fireEvent.click(screen.getByTestId("fonts-all"));
    const sample = screen.getByTestId("font-heading-great-vibes");
    expect(within(sample).getByText("Great Vibes").style.fontFamily).toContain("Great Vibes");
    fireEvent.click(sample);
    // V52 · the colours are tapped, not typed: the accent of «Salvia» is a named swatch, chosen; the code waits behind «Otro color».
    expect(screen.getByRole("radio", { name: "Color de la paleta Salvia para Acento" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByTestId("colour-light-accent")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Color de la paleta Marfil y oro para Acento" }));
    await waitFor(() => expect(saved(calls).at(-1)?.tokens.palettes.light.accent).toBe("#7A5230"));
    // V52 · «Otro color (código)» is a secondary button (a border and 44 pt), never bold text that reads as a heading.
    const other = screen.getByTestId("colour-other-light-accent");
    expect(other.getAttribute("role")).toBe("button");
    expect(other.textContent).toBe("Otro color (código)");
    const box = getComputedStyle(other.firstElementChild as HTMLElement);
    expect(Number.parseFloat(box.borderTopWidth)).toBeGreaterThanOrEqual(1);
    expect(box.borderTopStyle).toBe("solid");
    expect(Number.parseFloat(box.minHeight)).toBeGreaterThanOrEqual(44);
    fireEvent.click(other);
    const accent = screen.getByTestId("colour-light-accent");
    fireEvent.change(accent, { target: { value: "#12345" } });
    // A code being typed is not wrong yet: the error waits until the host leaves the field.
    expect(screen.queryByText("Escribe un color como #A1B2C3.")).toBeNull();
    fireEvent.blur(accent);
    expect(screen.getByText("Escribe un color como #A1B2C3.")).toBeTruthy();
    fireEvent.change(accent, { target: { value: "#123456" } });
    await waitFor(() => {
      const doc = saved(calls).at(-1);
      expect(doc?.tokens.palettes.light.accent).toBe("#123456");
      expect(doc?.tokens.typography.heading.family).toBe("great-vibes");
    });
  });

  it("Plantillas: tarjetas con la invitación real de cada plantilla; tocar una la aplica y se puede deshacer", async () => {
    const { calls } = await openNative();
    tool("templates");
    const card = await screen.findByRole("button", { name: "Usar la plantilla Minimalista" });
    // The thumbnail is the site's renderer with the host's data, hidden from the screen reader (the card names it).
    const thumb = card.querySelector("[aria-hidden='true']");
    expect(thumb?.querySelector("[data-testid='preview-frame-mobile']")).toBeTruthy();
    fireEvent.click(card);
    expect(await screen.findByRole("button", { name: "Minimalista, la plantilla en uso" })).toBeTruthy();
    await waitFor(() => expect(saved(calls).at(-1)?.tokens.palettes.light.accent).toBe("#2F5D50"));
  });

  it("Publicar: guarda lo pendiente, publica con la versión guardada y lo dice", async () => {
    const publish = vi.fn((call: Call) => ({ design: { ...record, draftVersion: Number((call.headers.get("if-match") ?? "0").replaceAll('"', "")) + 1 }, version: { version: 2, label: "", createdBy: "u-host", createdAt: "2026-11-30T12:00:00Z" } }));
    const { calls } = await openNative({ "POST /media/designs/d-1/publish": publish });
    tool("sections");
    fireEvent.click(screen.getByRole("switch", { name: "Galería" }));
    tool("publish");
    fireEvent.click(screen.getByTestId("publish-action"));
    expect(await screen.findByText("Publicada la versión 2.")).toBeTruthy();
    const order = calls.filter((call) => call.method !== "GET").map((call) => `${call.method} ${call.path} ${call.headers.get("if-match")}`);
    expect(order).toEqual(['PUT /media/designs/d-1/draft "4"', 'POST /media/designs/d-1/publish "5"']);
  });

  it("V53 · Publicar: si el servidor no lo acepta, lo dice en palabras y nunca muestra su código", async () => {
    let code = "DESIGN_TOO_LARGE";
    await openNative({ "POST /media/designs/d-1/publish": () => new HttpFailure(422, { code }) });
    tool("publish");
    fireEvent.click(screen.getByTestId("publish-action"));
    expect(await screen.findByText("El diseño es demasiado grande para guardarlo. Quita imágenes o elementos que no necesites.")).toBeTruthy();
    code = "SOMETHING_NEW";
    fireEvent.click(screen.getByTestId("publish-action"));
    expect(await screen.findByText("Todavía no se puede publicar este diseño. Revisa los avisos del editor e inténtalo de nuevo.")).toBeTruthy();
    expect(screen.queryByText(/DESIGN_TOO_LARGE|SOMETHING_NEW|servidor no aceptó/)).toBeNull();
  });

  it("si el servidor rechaza el guardado lo dice, deja reintentar y atrás pregunta antes de perder cambios", async () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    let fail = true;
    const { calls, navigate } = await openNative({ "PUT /media/designs/d-1/draft": () => (fail ? new HttpFailure(422, { code: "DESIGN_INVALID" }) : { ...record, draftVersion: 5 }) });
    tool("sections");
    fireEvent.click(screen.getByRole("switch", { name: "Galería" }));
    expect(await screen.findByTestId("editor-rejected")).toBeTruthy();
    expect(screen.getByTestId("save-status").textContent).toBe("No se guardó");
    fireEvent.click(screen.getByTestId("editor-back"));
    await waitFor(() => expect(alert).toHaveBeenCalledOnce());
    expect(navigate).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    expect(buttons.map((button) => button.text)).toEqual(["Seguir editando", "Salir"]);
    fail = false;
    fireEvent.click(screen.getByTestId("editor-retry-save"));
    await waitFor(() => expect(screen.getByTestId("save-status").textContent).toBe("Guardado"));
    expect(saved(calls)).toHaveLength(2);
    fireEvent.click(screen.getByTestId("editor-back"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/templates?c=c-1"));
    expect(alert).toHaveBeenCalledOnce();
  });

  it("apagando todas las secciones que se pueden apagar, el botón de regalos sigue en la invitación", async () => {
    const { calls } = await openNative();
    tool("sections");
    expect(screen.queryByRole("switch", { name: "Regalos" })).toBeNull();
    for (const toggle of screen.getAllByRole("switch")) fireEvent.click(toggle);
    expect(screen.getAllByRole("switch").every((toggle) => toggle.getAttribute("aria-checked") === "false")).toBe(true);
    await waitFor(() => expect(saved(calls).length).toBeGreaterThan(0));
    await settle();
    const doc = saved(calls).at(-1) as Doc;
    const giftsId = doc.blocks.find((block) => block.type === "giftsCta")?.id;
    const gifts = doc.pages.flatMap((page) => page.canvases.mobile.elements).find((element) => element.block === giftsId);
    expect(gifts?.visible).toBe(true);
    expect(screen.queryByTestId("editor-refusal")).toBeNull();
  });

  it("Secciones: al volver a encender una sección, lo que se había ocultado a mano dentro sigue oculto (m2)", async () => {
    const { calls } = await openNative({ "GET /media/celebrations/c-1/design": () => ({ ...record, document: rich }) });
    tool("sections");
    fireEvent.click(screen.getByRole("switch", { name: "Nuestra historia" }));
    fireEvent.click(screen.getByRole("switch", { name: "Nuestra historia" }));
    await waitFor(() => expect(saved(calls).length).toBeGreaterThan(0));
    await settle();
    const story = saved(calls).at(-1)?.pages.find((page) => page.section === "story")?.canvases.mobile.elements ?? [];
    expect(story.map((element) => [element.id, element.visible])).toEqual([[STORY_ELEMENT, true], ["el-story-hidden", false]]);
  });

  it("un diseño v2 guardado con código propio, monograma, un elemento oculto y un bloque desconocido abre sin guardar y se guarda idéntico salvo el cambio", async () => {
    const { calls } = await openNative({ "GET /media/celebrations/c-1/design": () => ({ ...record, document: rich }) });
    for (const id of ["templates", "texts", "sections", "style", "publish"]) tool(id);
    await settle(120);
    expect(saved(calls)).toHaveLength(0);
    tool("sections");
    fireEvent.click(screen.getByRole("button", { name: "Bajar Nuestra historia" }));
    await waitFor(() => expect(saved(calls)).toHaveLength(1));
    expect(JSON.stringify(saved(calls)[0])).toBe(JSON.stringify(moveSection("story", 1)(rich)));
  });

  it("Estilo: la foto de portada se elige mirándola y se quita, con la misma operación que la web", async () => {
    const asset = (id: string, name: string) => ({ id, celebrationId: "c-1", filename: name, status: "PROCESSED", purpose: "background", hidden: false, isCover: false, width: 800, height: 600, variants: { thumb: `https://cdn.test/${id}-thumb.jpg`, small: `https://cdn.test/${id}.jpg` }, createdAt: "2026-11-30T00:00:00Z" });
    const { calls } = await openNative({ "GET /media/celebrations/c-1/assets": () => ({ items: [asset("m-1", "playa.jpg"), asset("m-2", "jardin.jpg")] }) });
    tool("style");
    const photo = await screen.findByRole("button", { name: "Usar jardin.jpg como foto de portada" });
    // The card is the picture (its thumbnail), not the file name: the name is only its accessible label.
    expect(within(photo).queryByText("jardin.jpg")).toBeNull();
    fireEvent.click(photo);
    expect(screen.getByRole("button", { name: "jardin.jpg, la foto de portada" })).toBeTruthy();
    await waitFor(() => expect(saved(calls).at(-1)?.pages[0]?.background).toEqual(setCoverPhoto("m-2")(document).pages[0]?.background));
    fireEvent.click(screen.getByTestId("cover-photo-remove"));
    await waitFor(() => expect(saved(calls).at(-1)?.pages[0]?.background).toBeUndefined());
  });

  it("Publicar: el historial en la zona de la celebración y restaurar con confirmación, sin publicar", async () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const restored = moveSection("story", 1)(document);
    const { calls } = await openNative({
      "GET /media/designs/d-1/versions": () => ({ items: [{ version: 1, label: "Inicial", createdBy: "u-host", createdAt: "2026-11-20T15:30:00Z" }] }),
      "POST /media/designs/d-1/versions/1/restore": () => ({ ...record, draftVersion: 5, document: restored })
    });
    tool("publish");
    expect(await screen.findByText("Versión 1 · Inicial")).toBeTruthy();
    expect(screen.getByText(/11:30/)).toBeTruthy(); // 15:30 UTC is 11:30 in La Paz, whatever the phone's zone
    fireEvent.click(screen.getByRole("button", { name: "Restaurar versión 1" }));
    expect(calls.filter((call) => call.path.endsWith("/restore"))).toHaveLength(0); // it asks first
    const [title, , buttons] = alert.mock.calls[0] ?? [];
    expect(title).toBe("Restaurar versión 1");
    act(() => { buttons?.find((button) => button.text === "Sí, restaurar la versión 1")?.onPress?.(); });
    expect(await screen.findByText(/Versión 1 copiada al borrador/)).toBeTruthy();
    expect(calls.find((call) => call.path.endsWith("/restore"))?.headers.get("if-match")).toBe('"4"');
    expect(calls.filter((call) => call.path.endsWith("/publish"))).toHaveLength(0);
    // One undoable step: «Deshacer» brings the previous draft back.
    expect(screen.getByTestId("editor-undo").getAttribute("aria-disabled")).not.toBe("true");
  });

  it("Publicar: lleva al editor web, en el navegador, para lo que el teléfono todavía no tiene", async () => {
    vi.stubEnv("EXPO_PUBLIC_APP_URL", "https://app.example.test/");
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    await openNative();
    tool("publish");
    fireEvent.click(await screen.findByRole("link", { name: "Abrir el editor en la web" }));
    expect(open).toHaveBeenCalledWith("https://app.example.test/diseno?c=c-1");
    vi.unstubAllEnvs();
  });

  it("Publicar: sin EXPO_PUBLIC_APP_URL no ofrece el enlace a la web, que terminaría en un 404 del sitio público", async () => {
    vi.stubEnv("EXPO_PUBLIC_APP_URL", "");
    await openNative();
    tool("publish");
    expect(await screen.findByText("Versiones publicadas")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Abrir el editor en la web" })).toBeNull();
    vi.unstubAllEnvs();
  });

  it("Plantillas: sin conexión, la miniatura es un fondo del color de la plantilla, sin mensajes ni botones muertos", () => {
    const theme = themeFromTemplate(null, ["story"]);
    const view = { celebrationId: "c-1", slug: "ana", locale: "es-BO", availableLocales: ["es-BO"], eventType: { code: "WEDDING", name: "Boda", hostRoles: [] }, enabledSections: ["story"], timeZone: "America/La_Paz", currency: "BOB", templateId: null, content: { title: "Ana y Luis" }, localTimes: {}, rsvpDeadline: null, publishedAt: null, version: 1 } as unknown as PublicCelebrationView;
    const { client } = fakeClient({});
    renderApp(<PreviewFrame device="mobile" theme={theme} view={view} label="Miniatura" decorative />, client);
    act(() => { webViews.byId.get("preview-frame-mobile")?.onError?.(); });
    expect(screen.getByTestId("preview-placeholder")).toBeTruthy();
    expect(screen.queryByTestId("preview-retry")).toBeNull();
    expect(screen.queryByText(/No pudimos/)).toBeNull();
    cleanup();
    // The big preview keeps saying what happened and offering a retry.
    renderApp(<PreviewFrame device="mobile" theme={theme} view={view} label="Vista previa" />, client);
    act(() => { webViews.byId.get("preview-frame-mobile")?.onError?.(); });
    expect(screen.getByTestId("preview-retry")).toBeTruthy();
  });

  it("el tirador agranda la hoja a casi toda la pantalla y la vuelve a achicar", async () => {
    await openNative();
    tool("style");
    const handle = screen.getByRole("button", { name: "Agrandar la hoja" });
    expect(handle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(handle);
    expect(screen.getByRole("button", { name: "Achicar la hoja" }).getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Achicar la hoja" }));
    expect(screen.getByRole("button", { name: "Agrandar la hoja" })).toBeTruthy();
  });

  it("Textos: un botón con texto automático lo muestra dentro del campo vacío", async () => {
    await openNative();
    tool("texts");
    expect(screen.getByLabelText("Texto del botón de regalos").getAttribute("placeholder")).toBe("Ver regalos");
  });

  it("Atrás justo después de escribir guarda y sale, sin avisar de cambios que ya se guardaron", async () => {
    const alert = vi.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const api = fakeClient(handlers());
    const navigate = vi.fn();
    renderApp(<NativeEditor celebrationId="c-1" onNavigate={navigate} debounceMs={5000} />, api.client);
    await screen.findByTestId("tool-templates");
    tool("texts");
    fireEvent.change(screen.getByLabelText("Texto del botón de regalos"), { target: { value: "Ver la lista" } });
    fireEvent.click(screen.getByTestId("editor-back"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/templates?c=c-1"));
    expect(saved(api.calls)).toHaveLength(1);
    expect(alert).not.toHaveBeenCalled();
  });

  it("al mover o apagar una sección, la vista previa va a esa sección", async () => {
    await openNative();
    tool("sections");
    fireEvent.click(screen.getByRole("button", { name: "Bajar Lugares" }));
    expect(JSON.parse(previewSeenBy("preview-frame-mobile")).focus).toEqual({ section: "venues", seq: 1 });
    // The same section again: the counter moves, so the preview follows it again.
    fireEvent.click(screen.getByRole("button", { name: "Bajar Lugares" }));
    expect(JSON.parse(previewSeenBy("preview-frame-mobile")).focus).toEqual({ section: "venues", seq: 2 });
    fireEvent.click(screen.getByRole("switch", { name: "Galería" }));
    const sent = JSON.parse(previewSeenBy("preview-frame-mobile"));
    expect(sent.focus).toEqual({ section: "gallery", seq: 3 });
    // An editor's preview: the site draws the invitation alone.
    expect(sent.chrome).toBe("bare");
  });

  it("en inglés todo el editor habla inglés", async () => {
    const api = fakeClient(handlers());
    renderApp(<NativeEditor celebrationId="c-1" onNavigate={vi.fn()} />, api.client, undefined, "en-US");
    await screen.findByTestId("tool-templates");
    expect(within(screen.getByRole("tablist")).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Templates", "Texts", "Sections", "Style", "Publish"]);
    expect(screen.getByTestId("editor-back").textContent).toContain("Back");
    expect(screen.getByTestId("save-status").textContent).toBe("Saved");
  });
});

describe("L4 · sin celebración elegida", () => {
  it("la web y el teléfono lo dicen sin pedir nada al servidor", async () => {
    for (const Screen of [WebEditor, NativeEditor]) {
      const api = fakeClient(handlers());
      renderApp(<Screen onNavigate={vi.fn()} />, api.client);
      expect(await screen.findByText("Elige una celebración para diseñar su invitación.")).toBeTruthy();
      expect(api.calls).toHaveLength(0);
      cleanup();
    }
  });
});

describe("L4 · el documento guardado es el mismo que guarda la web", () => {
  /**
   * The same five changes, made by a host in the web editor and in the native one: a template, a palette, a font pair, a section
   * switched off and moved, and the gifts button's words. Both editors must send the server exactly the same v2 document.
   */
  async function webDocument(): Promise<Doc> {
    const api = fakeClient(handlers());
    renderApp(<WebEditor celebrationId="c-1" onNavigate={vi.fn()} />, api.client);
    await screen.findByRole("heading", { level: 1, name: "Diseño de la invitación" });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const tab = (name: string): void => { const node = screen.getByRole("tab", { name }); if (node.getAttribute("aria-selected") !== "true") fireEvent.click(node); };
    tab("Plantilla");
    fireEvent.click(await screen.findByRole("button", { name: "Usar la plantilla Minimalista" }));
    tab("Colores");
    fireEvent.click(screen.getByRole("button", { name: "Usar la paleta Salvia" }));
    tab("Letras");
    fireEvent.click(screen.getByRole("button", { name: /^Usar la combinación Moderna/ }));
    tab("Secciones");
    fireEvent.click(screen.getByRole("checkbox", { name: "Nuestra historia" }));
    fireEvent.click(screen.getByRole("button", { name: "Bajar Nuestra historia" }));
    tab("Textos");
    fireEvent.change(screen.getByLabelText("Texto del botón de regalos"), { target: { value: "Ver la lista" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    vi.useRealTimers();
    await waitFor(() => expect(saved(api.calls).length).toBeGreaterThan(0));
    const last = saved(api.calls).at(-1) as Doc;
    cleanup();
    return last;
  }

  async function nativeDocument(): Promise<Doc> {
    const api = fakeClient(handlers());
    renderApp(<NativeEditor celebrationId="c-1" onNavigate={vi.fn()} />, api.client);
    await screen.findByTestId("tool-templates");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    tool("templates");
    fireEvent.click(await screen.findByRole("button", { name: "Usar la plantilla Minimalista" }));
    tool("style");
    fireEvent.click(screen.getByRole("button", { name: "Usar la paleta Salvia" }));
    fireEvent.click(screen.getByRole("button", { name: /^Usar la combinación Moderna/ }));
    tool("sections");
    fireEvent.click(screen.getByRole("switch", { name: "Nuestra historia" }));
    fireEvent.click(screen.getByRole("button", { name: "Bajar Nuestra historia" }));
    tool("texts");
    fireEvent.change(screen.getByLabelText("Texto del botón de regalos"), { target: { value: "Ver la lista" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    vi.useRealTimers();
    await waitFor(() => expect(saved(api.calls).length).toBeGreaterThan(0));
    const last = saved(api.calls).at(-1) as Doc;
    cleanup();
    return last;
  }

  it("las mismas acciones en la web y en el teléfono guardan un documento idéntico", async () => {
    const web = await webDocument();
    resetWebViews();
    const native = await nativeDocument();
    expect(native).toEqual(web);
    // And the actions really happened (not two untouched documents).
    expect(native).not.toEqual(document);
    expect(native.tokens.typography.heading.family).toBe("fraunces");
    expect(native.blocks.find((block) => block.type === "giftsCta")?.config["label"]).toBe("Ver la lista");
    expect(native.pages.find((page) => page.section === "story")?.canvases.mobile.elements.every((element) => !element.visible)).toBe(true);
    expect(design.isDesignV2(native)).toBe(true);
  });
});

describe("L4 · letras reales del catálogo en el teléfono", () => {
  it("pide la hoja de Google Fonts de la familia y solo acepta archivos TrueType de su servidor de fuentes", () => {
    expect(catalogueStylesheetUrl("great-vibes")).toBe("https://fonts.googleapis.com/css2?family=Great+Vibes:wght@400&display=swap");
    expect(catalogueStylesheetUrl("no-existe")).toBeNull();
    const ttf = "@font-face { font-family: 'Great Vibes'; src: url(https://fonts.gstatic.com/s/greatvibes/v21/RWmMoKWR9v4ksMfaWd_JN-XC.ttf) format('truetype'); }";
    expect(fontFileFromCss(ttf)).toBe("https://fonts.gstatic.com/s/greatvibes/v21/RWmMoKWR9v4ksMfaWd_JN-XC.ttf");
    expect(fontFileFromCss("src: url(https://fonts.gstatic.com/s/x/a.woff2) format('woff2');")).toBeNull();
    expect(fontFileFromCss("src: url(https://evil.example/a.ttf) format('truetype');")).toBeNull();
    expect(fontFileFromCss("src: url(http://fonts.gstatic.com/a.ttf);")).toBeNull();
  });
});

describe("V-E · «Tu invitación» es la invitación como la ve el invitado", () => {
  it("la vista previa va de borde a borde, sin marco ni escala, desde el sitio público (publicSiteOrigin), con los mapas abiertos y sin cabecera", async () => {
    // Two different origins, as in TEST: the personal links' app and the public site. The preview must load the site.
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://app.example.test");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://site.example.test");
    try {
      await openNative();
      const area = screen.getByTestId("editor-preview");
      const fill = await within(area).findByTestId("preview-fill");
      // No device frame: no 360 px box with a border and a scale, the page takes the area itself.
      expect(within(area).queryByTestId("preview-mobile")).toBeNull();
      expect(fill.getAttribute("aria-label")).toBe("Vista previa de tu invitación");
      expect(within(fill).getByTestId("preview-frame-mobile")).toBeTruthy();
      expect(webViews.byId.get("preview-frame-mobile")?.source?.uri).toBe("https://site.example.test/vista-previa");
      const sent = JSON.parse(previewSeenBy("preview-frame-mobile"));
      expect(sent.chrome).toBe("bare");
      expect(sent.maps).toBe("open");
    } finally { vi.unstubAllEnvs(); }
  });

  it("las miniaturas de Plantillas no piden mapas: son una imagen para elegir", async () => {
    await openNative();
    tool("templates");
    await screen.findByRole("button", { name: "Usar la plantilla Minimalista" });
    // The last frame created is a thumbnail's (they share the phone canvas id): its payload has no map.
    expect(JSON.parse(previewSeenBy("preview-frame-mobile"))).not.toHaveProperty("maps");
  });

  it("la barra de herramientas respeta la zona del indicador de inicio y cada pestaña reparte el ancho por igual", async () => {
    const api = fakeClient(handlers());
    renderApp(<SafeAreaInsetsContext.Provider value={{ top: 47, bottom: 34, left: 0, right: 0 }}><NativeEditor celebrationId="c-1" onNavigate={vi.fn()} debounceMs={20} /></SafeAreaInsetsContext.Provider>, api.client);
    await screen.findByTestId("tool-templates");
    const bar = screen.getByTestId("editor-toolbar");
    expect(getComputedStyle(bar).paddingBottom).toBe("34px");
    expect(getComputedStyle(screen.getByTestId("design-editor-native")).paddingTop).toBe("47px");
    for (const tab of within(bar).getAllByRole("tab")) {
      const style = getComputedStyle(tab);
      // Equal columns: every tab starts from zero and takes the same share, whatever its label says.
      expect(style.flexGrow).toBe("1");
      expect(style.flexBasis).toMatch(/^0(px|%)?$/);
      expect(Number.parseFloat(style.minHeight)).toBeGreaterThanOrEqual(44);
    }
  });

  it("las tarjetas de Plantillas tienen ancho para la palabra más larga de un nombre, también con letra grande", () => {
    // iPhone SE (667 pt): before, 77 pt, and «Minimalista» broke inside the word.
    expect(thumbSize(667).width).toBeGreaterThanOrEqual(116);
    expect(thumbSize(667).height).toBe(120);
    expect(thumbSize(844).width).toBeGreaterThanOrEqual(116);
    expect(thumbSize(667, 1.5).width).toBe(174);
    // A tall phone keeps the phone's proportions when they are already wide enough.
    expect(thumbSize(1400)).toEqual({ width: 148, height: 232 });
  });
});
