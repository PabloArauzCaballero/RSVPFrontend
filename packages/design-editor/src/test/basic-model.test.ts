import { describe, expect, it, vi } from "vitest";
import { design } from "@rsvp/celebration-theme";
import { applyFontPair, FONT_PAIRS, moveSection, sectionRows, sectionSwitch, wearsLook } from "../model/basic.js";
import { setElementVisible } from "../model/ops.js";
import { createAutosaver } from "../save/autosave.js";
import { draftRefusal, publishDraft, restoreDraft } from "../save/publish.js";
import type { VersionsGateway } from "../save/versions.js";
import { fixture } from "./fixture.js";

const failure = (status: number, problem: Record<string, unknown> = {}): Error => Object.assign(new Error(`HTTP ${status}`), { status, problem });

describe("gestos del nivel Básico compartidos por la web y el teléfono", () => {
  it("lista las secciones en orden y deja fija la del botón de regalos", () => {
    const doc = fixture();
    const rows = sectionRows(doc);
    expect(rows.map((row) => row.section)).toEqual(doc.pages.filter((page) => page.kind === "section").map((page) => page.section));
    const locked = rows.filter((row) => row.locked);
    expect(locked).toHaveLength(1);
    const giftsBlock = doc.blocks.find((block) => block.type === "giftsCta")?.id;
    const giftsPage = doc.pages.find((page) => page.canvases.mobile.elements.some((element) => element.block === giftsBlock));
    expect(locked[0]?.pageId).toBe(giftsPage?.id);
  });

  it("mueve una sección un lugar y no hace nada en los extremos", () => {
    const doc = fixture();
    const [first, second] = sectionRows(doc).map((row) => row.section) as [string, string];
    const moved = moveSection(first, 1)(doc);
    expect(sectionRows(moved).slice(0, 2).map((row) => row.section)).toEqual([second, first]);
    expect(moved.pages[0]?.kind).toBe("cover");
    expect(moveSection(first, -1)(doc)).toBe(doc);
    expect(moveSection("no-existe", 1)(doc)).toBe(doc);
  });

  it("al volver a encender una sección respeta lo que se había ocultado a mano dentro de ella", () => {
    const base = fixture();
    const story = base.pages.find((page) => page.section === "story") as design.DesignPage;
    const [kept] = story.canvases.mobile.elements as [design.DesignElement];
    // A second element in the story page: the one the host hides by hand before switching the section off.
    const extra = { ...kept, id: "el-story-extra", y: kept.y + kept.h };
    const doc = { ...base, pages: base.pages.map((page) => (page === story ? { ...page, canvases: { ...page.canvases, mobile: { ...page.canvases.mobile, elements: [kept, extra] } } } : page)) };
    const handHidden = setElementVisible("mobile", extra.id, false)(doc);
    const toggle = sectionSwitch();
    const off = toggle(handHidden, "story", false)(handHidden);
    expect(sectionRows(off).find((row) => row.section === "story")?.on).toBe(false);
    const on = toggle(off, "story", true)(off);
    const elements = on.pages.find((page) => page.section === "story")?.canvases.mobile.elements ?? [];
    expect(elements.map((element) => [element.id, element.visible])).toEqual([[kept.id, true], [extra.id, false]]);
    // A fresh session has no memory: switching on shows everything.
    const fresh = sectionSwitch()(off, "story", true)(off);
    expect(fresh.pages.find((page) => page.section === "story")?.canvases.mobile.elements.every((element) => element.visible)).toBe(true);
  });

  it("aplica una combinación de letras en un paso y reconoce el aspecto de una plantilla", () => {
    const doc = fixture();
    const pair = FONT_PAIRS[1] as (typeof FONT_PAIRS)[number];
    const next = applyFontPair(pair.heading, pair.body)(doc);
    expect([next.tokens.typography.heading.family, next.tokens.typography.body.family]).toEqual([pair.heading, pair.body]);
    expect(wearsLook(doc, doc)).toBe(true);
    expect(wearsLook(next, doc)).toBe(false);
    expect(FONT_PAIRS.every((candidate) => design.familyById(candidate.heading) && design.familyById(candidate.body))).toBe(true);
  });
});

describe("publicar igual en todas las superficies", () => {
  const version = (number: number) => ({ version: number, label: "", createdAt: "2026-11-30T12:00:00Z" });
  const gateway = (publish: VersionsGateway["publish"]): VersionsGateway => ({ publish, list: async () => ({ items: [], nextBefore: null }), restore: async () => { throw new Error("x"); } });

  it("guarda lo pendiente, publica con la versión que respondió el servidor y sigue desde la nueva", async () => {
    const doc = fixture();
    const save = vi.fn(async (_id: string, at: number) => ({ draftVersion: at + 1 }));
    const saver = createAutosaver({ designId: "d1", draftVersion: 3, gateway: { saveDraft: save } });
    const edited = applyFontPair("fraunces", "dm-sans")(doc);
    saver.notify(edited);
    const publish = vi.fn(async (_id: string, at: number) => ({ draftVersion: at + 1, version: version(2) }));
    const result = await publishDraft({ saver, gateway: gateway(publish), designId: "d1", label: "  Final ", publishedVersion: 1, current: () => edited });
    expect(save).toHaveBeenCalledWith("d1", 3, edited);
    expect(publish).toHaveBeenCalledWith("d1", 4, "Final");
    expect(result.outcome).toEqual({ kind: "published", version: 2 });
    expect(saver.draftVersion).toBe(5);
    expect((await publishDraft({ saver, gateway: gateway(async () => ({ draftVersion: 6, version: version(2) })), designId: "d1", label: "", publishedVersion: 2, current: () => edited })).outcome).toEqual({ kind: "unchanged", version: 2 });
    saver.dispose();
  });

  it("un 409 detiene el guardado y cada rechazo dice lo suyo", async () => {
    const doc = fixture();
    const saver = createAutosaver({ designId: "d1", draftVersion: 3, gateway: { saveDraft: async () => ({ draftVersion: 4 }) } });
    const conflict = await publishDraft({ saver, gateway: gateway(async () => { throw failure(409, { currentVersion: 9 }); }), designId: "d1", label: "", publishedVersion: 0, current: () => doc });
    expect(conflict.outcome).toEqual({ kind: "conflict" });
    expect(saver.status).toEqual({ kind: "conflict", currentVersion: 9 });
    expect(draftRefusal(failure(401))).toEqual({ kind: "signIn" });
    expect(draftRefusal(failure(403))).toEqual({ kind: "forbidden" });
    expect(draftRefusal(failure(422, { code: "GIFTS_BLOCK_HIDDEN" }))).toEqual({ kind: "rejected", code: "GIFTS_BLOCK_HIDDEN" });
    expect(draftRefusal(new Error("offline"))).toEqual({ kind: "failed" });
    expect(draftRefusal(null)).toEqual({ kind: "failed" });
    saver.dispose();
  });

  it("no publica mientras el guardado está detenido", async () => {
    const doc = fixture();
    const saver = createAutosaver({ designId: "d1", draftVersion: 3, gateway: { saveDraft: async () => { throw failure(422, { code: "X" }); } } });
    saver.notify(applyFontPair("fraunces", "dm-sans")(doc));
    const publish = vi.fn();
    expect((await publishDraft({ saver, gateway: gateway(publish), designId: "d1", label: "", publishedVersion: 0, current: () => doc })).outcome).toEqual({ kind: "blocked" });
    expect(publish).not.toHaveBeenCalled();
    saver.dispose();
  });

  it("lo que se escribe mientras corre la publicación se guarda después, con la versión nueva", async () => {
    const doc = fixture();
    const save = vi.fn(async (_id: string, at: number) => ({ draftVersion: at + 1 }));
    const saver = createAutosaver({ designId: "d1", draftVersion: 3, gateway: { saveDraft: save }, debounceMs: 5 });
    const first = applyFontPair("fraunces", "dm-sans")(doc);
    const typed = applyFontPair("marcellus", "figtree")(first);
    let current = first;
    saver.notify(first);
    const publish = vi.fn(async (_id: string, at: number) => { current = typed; return { draftVersion: at + 1, version: version(2) }; });
    const result = await publishDraft({ saver, gateway: gateway(publish), designId: "d1", label: "", publishedVersion: 1, current: () => current });
    expect(result.outcome).toEqual({ kind: "published", version: 2 });
    expect(publish).toHaveBeenCalledWith("d1", 4, "");
    expect(saver.status.kind).toBe("dirty");
    // Waits for the condition, not for a fixed time: a loaded machine cannot make it flaky.
    await vi.waitFor(() => { expect(save).toHaveBeenLastCalledWith("d1", 5, typed); expect(saver.status.kind).toBe("saved"); });
    saver.dispose();
  });
});

describe("restaurar una versión igual en todas las superficies", () => {
  const restoring = (restore: VersionsGateway["restore"]): VersionsGateway => ({ restore, list: async () => ({ items: [], nextBefore: null }), publish: async () => { throw new Error("x"); } });

  it("guarda lo pendiente, restaura con la versión guardada y sigue desde el borrador del servidor", async () => {
    const doc = fixture();
    const save = vi.fn(async (_id: string, at: number) => ({ draftVersion: at + 1 }));
    const saver = createAutosaver({ designId: "d1", draftVersion: 3, gateway: { saveDraft: save } });
    saver.notify(applyFontPair("fraunces", "dm-sans")(doc));
    const restore = vi.fn(async (_id: string, _version: number, at: number) => ({ draftVersion: at + 1, document: doc }));
    const result = await restoreDraft({ saver, gateway: restoring(restore), designId: "d1", version: 1, warned: false });
    expect(restore).toHaveBeenCalledWith("d1", 1, 4);
    expect(result).toEqual({ kind: "restored", document: doc, draftVersion: 5 });
    expect(saver.draftVersion).toBe(5);
    expect(saver.status.kind).toBe("saved");
    saver.dispose();
  });

  it("si lo pendiente no se pudo guardar y no se avisó, no restaura y pide volver a preguntar", async () => {
    const doc = fixture();
    const saver = createAutosaver({ designId: "d1", draftVersion: 3, gateway: { saveDraft: async () => { throw failure(422, { code: "X" }); } } });
    saver.notify(applyFontPair("fraunces", "dm-sans")(doc));
    const restore = vi.fn(async () => ({ draftVersion: 9, document: doc }));
    expect(await restoreDraft({ saver, gateway: restoring(restore), designId: "d1", version: 1, warned: false })).toEqual({ kind: "unsaved" });
    expect(restore).not.toHaveBeenCalled();
    expect((await restoreDraft({ saver, gateway: restoring(restore), designId: "d1", version: 1, warned: true })).kind).toBe("restored");
    saver.dispose();
  });

  it("un 409 al restaurar detiene el guardado", async () => {
    const saver = createAutosaver({ designId: "d1", draftVersion: 3, gateway: { saveDraft: async () => ({ draftVersion: 4 }) } });
    const result = await restoreDraft({ saver, gateway: restoring(async () => { throw failure(409, { currentVersion: 7 }); }), designId: "d1", version: 1, warned: false });
    expect(result).toEqual({ kind: "refused", refusal: { kind: "conflict", current: 7 } });
    expect(saver.status).toEqual({ kind: "conflict", currentVersion: 7 });
    saver.dispose();
  });
});
