import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TranslatedEventType } from "@rsvp/query-hooks";
import { createTranslator } from "@rsvp/i18n/server";
import { ContentEditorScreen } from "../src/host/content-editor";
import { GalleryEditorScreen } from "../src/host/gallery-editor";
import { EDITOR_SECTIONS } from "../src/host/routes";
import { eventCopy, eventFamily, eventProfile } from "../src/host/event-profile";
import { baseHandlers, CELEBRATION, fakeClient, renderApp, WEDDING } from "./support";

/** Event type x editor part: docs/engineering/matriz-tipo-evento.md. The sections are the ones the backend seeds (db/seeds/event-types). */
const type = (code: string, enabledSections: TranslatedEventType["enabledSections"], host = "CELEBRANT"): TranslatedEventType => ({
  ...WEDDING, code, name: code, hostRoles: [{ role: host, label: "Quien celebra" }], enabledSections, requiredFieldsForPublish: ["title", "eventDate", "venueName", `hosts.${host}`], compatibleTemplateTags: [code.toLowerCase()]
});
const BIRTHDAY = type("BIRTHDAY", ["story", "schedule", "venues", "gallery", "faq", "gifts", "rsvp"]);
const CORPORATE = type("CORPORATE", ["schedule", "venues", "faq", "recommendations", "rsvp"], "ORGANIZER");
const navigate = vi.fn();
const celebrationOf = (eventType: TranslatedEventType, content: Record<string, unknown> = { title: "Mi evento", venueName: "Lugar", hosts: { [eventType.hostRoles[0]?.role ?? ""]: "Ana" } }) => ({ ...CELEBRATION, eventTypeCode: eventType.code, content });
const t = createTranslator("es-BO");

describe("the editor follows the event type", () => {
  it("a birthday has no wedding text: no 'Su historia', no Las Palmas", async () => {
    const { client } = fakeClient({ ...baseHandlers(celebrationOf(BIRTHDAY)), "GET /celebrations/event-types": () => ({ items: [BIRTHDAY] }) });
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByLabelText("Sobre el festejo")).toBeTruthy();
    expect(screen.queryByText("Su historia")).toBeNull();
    expect(screen.queryByText(/Cuenta cómo empezó todo/)).toBeNull();
    expect(screen.queryByText(/Las Palmas/)).toBeNull();
    expect(screen.getByText(/de 6 partes listas/)).toBeTruthy();
  });

  it("a corporate event hides the story part and does not offer a dress code", async () => {
    const { client } = fakeClient({ ...baseHandlers(celebrationOf(CORPORATE)), "GET /celebrations/event-types": () => ({ items: [CORPORATE] }) });
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByRole("progressbar");
    expect(screen.queryByRole("link", { name: /^Sobre el evento|^Historia/ })).toBeNull();
    expect(screen.getByText(/de 5 partes listas/)).toBeTruthy();
    // a link to a part the type does not use lands on the basics
    expect(await screen.findByLabelText("Nombre de la celebración")).toBeTruthy();
  });

  it("a wedding keeps every part and its own story text", async () => {
    const { client } = fakeClient(baseHandlers());
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByLabelText("Su historia")).toBeTruthy();
    expect(screen.getByText(/de 6 partes listas/)).toBeTruthy();
  });

  it("the photo gallery's empty state names the celebration, not a wedding story", async () => {
    const { client } = fakeClient({ ...baseHandlers(celebrationOf(BIRTHDAY)), "GET /media/celebrations/c-1/assets": () => ({ items: [] }) });
    renderApp(<GalleryEditorScreen celebrationId="c-1" onNavigate={navigate} />, client);
    expect(await screen.findByText("Aquí van las fotos del festejo")).toBeTruthy();
    expect(screen.queryByText(/su historia/)).toBeNull();
  });
});

describe("the matrix", () => {
  it("shows what the type enables, plus whatever the invitation already has", () => {
    expect(eventProfile(CORPORATE, {}, EDITOR_SECTIONS).parts).toEqual(["general", "anfitriones", "lugares", "itinerario", "secciones"]);
    expect(eventProfile(CORPORATE, {}, EDITOR_SECTIONS).extras).toEqual(["faq", "recommendations"]);
    expect(eventProfile(CORPORATE, { story: "Texto antiguo" }, EDITOR_SECTIONS).parts).toContain("historia");
    expect(eventProfile(BIRTHDAY, {}, EDITOR_SECTIONS).extras).toEqual(["faq"]);
  });

  it("without a type, or one that lists no sections, shows everything", () => {
    expect(eventProfile(undefined, {}, EDITOR_SECTIONS).parts).toEqual([...EDITOR_SECTIONS]);
    expect(eventProfile({ ...BIRTHDAY, enabledSections: [] }, {}, EDITOR_SECTIONS).extras).toHaveLength(3);
  });

  it("N2: the types that had no family read with their own text, not the neutral one", () => {
    for (const code of ["GRADUATION", "BABY_SHOWER", "PATRONAL_FEAST", "BACHELOR_PARTY", "THEMED_PARTY", "NEW_YEAR", "REUNION", "OPENING"]) expect(eventFamily(code), code).not.toBe("generic");
    expect(eventCopy(t, "GRADUATION", "titlePlaceholder")).toBe("Graduación de Camila");
    expect(eventCopy(t, "BABY_SHOWER", "storyLabel")).toBe("Sobre el baby shower");
    expect(eventCopy(createTranslator("en-US"), "NEW_YEAR", "storyLabel")).toBe("About the party");
    expect(eventFamily("OTHER")).toBe("generic");
  });

  it("every family has copy in both languages and unknown codes read neutral", () => {
    const keys = ["storyName", "storyLabel", "storyHelp", "storyAbout", "venuesAbout", "titlePlaceholder", "hostsHelp", "venuePlaceholder", "referenceHelp", "referencePlaceholder", "galleryEmptyTitle"] as const;
    for (const locale of ["es-BO", "en-US"] as const) {
      const tr = createTranslator(locale);
      for (const code of ["WEDDING", "ANNIVERSARY", "QUINCEANERA", "BIRTHDAY", "BAUTIZO", "CORPORATE", "GRADUATION", "BABY_SHOWER", "NEW_YEAR", "OPENING", "OTHER", undefined]) {
        for (const key of keys) expect(eventCopy(tr, code, key), `${locale} ${code} ${key}`).not.toMatch(/^host\./);
        for (const key of ["referenceHelp", "referencePlaceholder", "venuePlaceholder", "titlePlaceholder"] as const) expect(eventCopy(tr, code, key), `${locale} ${code} ${key}`).not.toMatch(/verde|green gate|Las Palmas/i);
      }
    }
    // the generic keys the location field falls back to (a venue row without family copy) exist too
    expect(t("host.location.referenceHelp")).not.toBe("host.location.referenceHelp");
    expect(createTranslator("en-US")("host.location.referencePlaceholder")).not.toBe("host.location.referencePlaceholder");
    expect(eventFamily("SOMETHING_NEW")).toBe("generic");
    expect(eventCopy(t, "BIRTHDAY", "venuePlaceholder")).not.toMatch(/Las Palmas/);
  });
});
