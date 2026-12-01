import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "@rsvp/i18n";
import { toApiError } from "@rsvp/api-client";
import type { CelebrationAutoTranslations } from "@rsvp/query-hooks";
import { DevicePreviewScreen } from "../src/host/device-preview";
import { languageStatus, offeredLanguages, TranslationEditorScreen } from "../src/host/translation-editor";
import { localizedContent } from "../src/host/preview-model";
import { saveProblem } from "../src/host/save-problems";
import { GuestLanguage, guestLocaleFor, useGuestLocale } from "../src/guest/guest-language";
import { AppProviders, useT } from "../src/platform/providers";
import { baseHandlers, CELEBRATION, fakeClient, HttpFailure, renderApp, TEMPLATES } from "./support";
import { previewSeenBy } from "./preview-frame";

/**
 * L7 · owner decision (30/11): «en idiomas simplemente es cargar los idiomas a los que se puede traducir, no que el usuario lo traduzca».
 * The host ticks the languages (es-BO, en-US, pt-BR) and the main one; the server translates (L3, Celebration 1.15.0, BE #207) and the
 * screen says how far it got. Correcting by hand is one discreet tap away.
 */

const navigate = vi.fn();
const patchBody = (calls: readonly { readonly method: string; readonly body: unknown }[]): unknown => calls.find((call) => call.method === "PATCH")?.body;
const auto = (overrides: Partial<CelebrationAutoTranslations> = {}): CelebrationAutoTranslations => ({
  celebrationId: "c-1", defaultLocale: "es-BO", enabled: true,
  locales: [{ locale: "en-US", status: "READY", content: { title: "Ana and Luis", faq: [{ question: "Kids?", answer: "Yes" }, { question: "Parking?", answer: "Free" }] }, blocks: {}, manualKeys: [], updatedAt: "2026-11-30T20:00:00Z" }],
  ...overrides
});

describe("L7 · «Idiomas»: choose languages, the server translates", () => {
  it("offers Español, English and Português; the main language cannot be switched off; ticking Português saves the list, nothing to type", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/auto-translations": () => auto(), "PATCH /celebrations/c-1": () => CELEBRATION });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const portuguese = await screen.findByTestId("language-pt-BR");
    expect(screen.getByTestId("language-es-BO").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("language-es-BO").getAttribute("aria-disabled")).toBe("true");
    // The main language reads as chosen and fixed, not as an unavailable option.
    expect(screen.getByTestId("language-es-BO").textContent).toBe("Español · principal");
    expect(screen.getByTestId("language-en-US").getAttribute("aria-checked")).toBe("true");
    expect(portuguese.getAttribute("aria-checked")).toBe("false");
    // No translation field on the main screen: the manual editor is not the flow any more.
    expect(screen.queryByLabelText("Nombre")).toBeNull();
    fireEvent.click(portuguese);
    fireEvent.click(screen.getByTestId("save-languages"));
    await waitFor(() => expect(patchBody(calls)).toEqual({ supportedLocales: ["es-BO", "en-US", "pt-BR"], defaultLocale: "es-BO" }));
  });

  it("changing the main language warns first that nothing gets translated, and only a confirmation sends it (review of #266)", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "PATCH /celebrations/c-1": () => CELEBRATION });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByRole("radio", { name: "English" }));
    fireEvent.click(screen.getByTestId("save-languages"));
    expect(await screen.findByText("¿Cambiar el idioma principal a English?")).toBeTruthy();
    expect(screen.getByText(/Cambiarlo no traduce nada\. Lo que escribiste se tomará como texto en English para todos tus invitados/)).toBeTruthy();
    expect(screen.getByText(/si está en Español, déjalo como está/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("main-language-keep"));
    await waitFor(() => expect(screen.queryByTestId("main-language-confirm")).toBeNull());
    expect(patchBody(calls)).toBeUndefined();
    fireEvent.click(screen.getByTestId("save-languages"));
    fireEvent.click(await screen.findByTestId("main-language-confirm"));
    await waitFor(() => expect(patchBody(calls)).toEqual({ supportedLocales: ["es-BO", "en-US"], defaultLocale: "en-US" }));
  });

  it("adding a language with the same main one saves at once, without the warning", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "PATCH /celebrations/c-1": () => CELEBRATION });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("language-pt-BR"));
    fireEvent.click(screen.getByTestId("save-languages"));
    await waitFor(() => expect(patchBody(calls)).toEqual({ supportedLocales: ["es-BO", "en-US", "pt-BR"], defaultLocale: "es-BO" }));
    expect(screen.queryByTestId("main-language-confirm")).toBeNull();
  });

  it("the state of the automatic translation comes right after the choice, before the main language", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/auto-translations": () => auto() });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    const status = await screen.findByTestId("translation-status");
    expect(status.compareDocumentPosition(screen.getByText("Idioma principal")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows «Traduciendo…» while the server works and «Traducido» when it is done", async () => {
    let status: "TRANSLATING" | "READY" = "TRANSLATING";
    const { client } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/auto-translations": () => auto({ locales: [{ ...auto().locales[0]!, status }] }) });
    const view = renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect((await screen.findByTestId("translation-state-en-US")).textContent).toBe("Traduciendo…");
    status = "READY";
    view.unmount();
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect((await screen.findByTestId("translation-state-en-US")).textContent).toBe("Traducido");
  });

  it("without an engine on the server it says guests read the main language; an older server (404) shows no state and the screen still works", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/auto-translations": () => auto({ enabled: false, locales: [] }) });
    const view = renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText(/La traducción automática no está disponible ahora/)).toBeTruthy();
    expect(screen.getByTestId("translation-state-en-US").textContent).toBe("Sin traducir por ahora");
    view.unmount();
    const old = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/auto-translations": () => new HttpFailure(404) });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, old.client);
    expect(await screen.findByTestId("translation-correct-en-US")).toBeTruthy();
    expect(screen.queryByTestId("translation-state-en-US")).toBeNull();
  });

  it("a language outside the three (422 UNSUPPORTED_LOCALE) is refused in the host's words", () => {
    const problem = saveProblem(toApiError(422, "test", { title: "x", status: 422, code: "UNSUPPORTED_LOCALE", field: "supportedLocales" }));
    expect(problem).toMatchObject({ key: "host.errors.save.UNSUPPORTED_LOCALE", section: "languages" });
    expect(createTranslator("es-BO")("host.errors.save.UNSUPPORTED_LOCALE")).toBe("Ese idioma no está disponible. Puedes elegir español, inglés o portugués.");
  });

  it("«Corregir traducción» opens one language: each field starts with the machine's text, and correcting one answer keeps the machine's others", async () => {
    const withFaq = { ...CELEBRATION, content: { ...CELEBRATION.content, faq: [{ question: "¿Niños?", answer: "Sí" }, { question: "¿Parqueo?", answer: "Gratis" }] } };
    const { client, calls } = fakeClient({ ...baseHandlers(withFaq), "GET /celebrations/c-1/auto-translations": () => auto(), "GET /media/celebrations/c-1/design": () => new HttpFailure(404), "PATCH /celebrations/c-1": () => withFaq });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("translation-correct-en-US"));
    expect(await screen.findByText("Corregir English")).toBeTruthy();
    // The field holds the machine's text itself (not a grey placeholder): the host fixes one word instead of rewriting. Left as it is, it is not sent.
    expect((screen.getByLabelText("Nombre") as HTMLInputElement).value).toBe("Ana and Luis");
    expect((screen.getByLabelText("Nombre") as HTMLInputElement).placeholder).toBe("");
    expect((screen.getAllByLabelText("Respuesta") as HTMLInputElement[]).map((answer) => answer.value)).toEqual(["Yes", "Free"]);
    // Nothing corrected by hand yet: no «0 de N» counter.
    expect(screen.queryByTestId("translation-progress")).toBeNull();
    const answers = screen.getAllByLabelText("Respuesta") as HTMLInputElement[];
    fireEvent.change(answers[0]!, { target: { value: "Yes, all of them" } });
    fireEvent.click(screen.getByTestId("save-translation"));
    // `faq` is one key on the server: the untouched question and answer carry the machine's translation, never "".
    await waitFor(() => expect(patchBody(calls)).toEqual({ translations: { "en-US": { faq: [{ question: "Kids?", answer: "Yes, all of them" }, { question: "Parking?", answer: "Free" }] } } }));
  });

  it("a field put back to the machine's text is not a correction; emptying a corrected one gives it back to the machine", async () => {
    const corrected = { ...CELEBRATION, translations: { "en-US": { title: "Ana & Luis", subtitle: "Join us" } } };
    const { client, calls } = fakeClient({ ...baseHandlers(corrected), "GET /celebrations/c-1/auto-translations": () => auto(), "GET /media/celebrations/c-1/design": () => new HttpFailure(404), "PATCH /celebrations/c-1": () => corrected });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("translation-correct-en-US"));
    const name = await screen.findByLabelText("Nombre") as HTMLInputElement;
    expect(name.value).toBe("Ana & Luis");
    fireEvent.change(name, { target: { value: "Ana and Luis" } });
    fireEvent.change(screen.getByLabelText("Frase de bienvenida"), { target: { value: "" } });
    fireEvent.click(screen.getByTestId("save-translation"));
    await waitFor(() => expect(patchBody(calls)).toEqual({ translations: { "en-US": null } }));
  });

  it("«Volver» with unsaved corrections asks first: «Seguir corrigiendo» keeps what was typed, «Salir sin guardar» leaves without saving", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/auto-translations": () => auto(), "GET /media/celebrations/c-1/design": () => new HttpFailure(404) });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("translation-correct-en-US"));
    fireEvent.change(await screen.findByLabelText("Nombre"), { target: { value: "Ana & Luis" } });
    fireEvent.click(screen.getByTestId("translation-back"));
    expect(await screen.findByText("¿Salir sin guardar?")).toBeTruthy();
    expect(screen.getByText("Perderás lo que corregiste en English.")).toBeTruthy();
    fireEvent.click(screen.getByTestId("translation-leave-stay"));
    await waitFor(() => expect(screen.queryByTestId("translation-leave-confirm")).toBeNull());
    expect((screen.getByLabelText("Nombre") as HTMLInputElement).value).toBe("Ana & Luis");
    fireEvent.click(screen.getByTestId("translation-back"));
    fireEvent.click(await screen.findByTestId("translation-leave-confirm"));
    expect(await screen.findByTestId("language-pt-BR")).toBeTruthy();
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("«Volver» without changes goes straight back", async () => {
    const { client } = fakeClient({ ...baseHandlers(), "GET /celebrations/c-1/auto-translations": () => auto(), "GET /media/celebrations/c-1/design": () => new HttpFailure(404) });
    renderApp(<TranslationEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("translation-correct-en-US"));
    await screen.findByLabelText("Nombre");
    fireEvent.click(screen.getByTestId("translation-back"));
    expect(await screen.findByTestId("language-pt-BR")).toBeTruthy();
    expect(screen.queryByText("¿Salir sin guardar?")).toBeNull();
  });

  it("helpers: the state of a language and the languages offered (an older one the celebration has is kept)", () => {
    expect(languageStatus(undefined, "en-US")).toBeNull();
    expect(languageStatus(auto(), "en-US")).toBe("READY");
    expect(languageStatus(auto(), "pt-BR")).toBeNull();
    expect(languageStatus(auto({ enabled: false }), "en-US")).toBe("UNAVAILABLE");
    expect(offeredLanguages({ supportedLocales: ["es-BO", "fr-FR"] })).toEqual(["es-BO", "en-US", "pt-BR", "fr-FR"]);
  });
});

describe("L7 · the app's preview reads the automatic translation", () => {
  it("original < machine < host, whole keys; design blocks field by field", () => {
    const celebration = { defaultLocale: "es-BO", content: { title: "Ana y Luis", story: "Nos conocimos" }, translations: { "en-US": { title: "Ana & Luis", blocks: { "b-1": { text: "Hand heading" } } } } };
    const machine = { content: { title: "Ana and Luis", story: "We met" }, blocks: { "b-1": { text: "Machine heading", label: "Machine button" }, "b-2": { label: "Go" } } };
    expect(localizedContent(celebration, "en-US", machine)).toEqual({ title: "Ana & Luis", story: "We met", blocks: { "b-1": { text: "Hand heading", label: "Machine button" }, "b-2": { label: "Go" } } });
    expect(localizedContent(celebration, "es-BO", machine)).toEqual({ title: "Ana y Luis", story: "Nos conocimos" });
  });

  it("in English the page receives the machine's text the host never wrote", async () => {
    const story = { ...CELEBRATION, content: { ...CELEBRATION.content, story: "Nos conocimos en Sorata" } };
    const { client } = fakeClient({ ...baseHandlers(story), "GET /celebrations/c-1/auto-translations": () => auto({ locales: [{ ...auto().locales[0]!, content: { story: "We met in Sorata" } }] }), "GET /media/celebrations/c-1/assets": () => ({ items: [] }), "GET /media/templates/t-classic": () => TEMPLATES[0], "GET /media/celebrations/c-1/design": () => new HttpFailure(404) });
    renderApp(<DevicePreviewScreen celebrationId="c-1" onNavigate={navigate} />, client, undefined, "en-US");
    await screen.findByTestId("preview-mobile");
    await waitFor(() => expect(previewSeenBy("preview-frame-mobile")).toContain("We met in Sorata"));
  });
});

describe("L7 · guest screens in Portuguese", () => {
  it("a Portuguese phone reads the guest screens in pt-BR; any other keeps the app's language", () => {
    expect(guestLocaleFor("es-BO", ["pt-BR", "en-US"])).toBe("pt-BR");
    expect(guestLocaleFor("en-US", ["pt-PT"])).toBe("pt-BR");
    expect(guestLocaleFor("en-US", ["es-BO", "pt-BR"])).toBe("en-US");
    expect(guestLocaleFor("es-BO", ["fr-FR"])).toBe("es-BO");
  });

  it("inside <GuestLanguage> the guest's texts and locale are Portuguese", () => {
    function Probe() { const t = useT(); const locale = useGuestLocale(); return <Text>{`${locale} · ${t("gifts.guest.cta.open")}`}</Text>; }
    const { client } = fakeClient(baseHandlers());
    render(<AppProviders client={client} locale="es-BO"><GuestLanguage device={["pt-BR"]}><Probe /></GuestLanguage></AppProviders>);
    expect(screen.getByText("pt-BR · Ver presentes")).toBeTruthy();
  });
});
