import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@rsvp/api-client";
import { createTranslator } from "@rsvp/i18n";
import { SendEmailSheet } from "../src/host/guests/email-invites-ui";
import { hostNav } from "../src/host/routes";
import { backName, PersistentShell, Screen, SHORT_WINDOW } from "../src/host/shell";
import { ConfirmDialog, errorMessage, Field, fieldTyping } from "../src/host/ui";
import { fakeClient, renderApp } from "./support";

// P1 · second wave of the visual plan 04-12 (issue FE #288): the shared pieces every screen uses. Each block fails without its fix.

const setWindow = (width: number, height: number): void => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: height });
  act(() => { window.dispatchEvent(new Event("resize")); });
};
afterEach(() => { cleanup(); setWindow(0, 0); });
const t = (key: string): string => key;
const es = createTranslator("es-BO");
const en = createTranslator("en-US");

describe("V40 · a 400/422 the app has no words for never shows the server's English title", () => {
  const refusal = (status: number): ApiError => new ApiError(status, "corr", { title: "Request body failed validation", status, code: "SOMETHING_NEW" });
  it.each([[422, "host.errors.save.INVALID"], [400, "host.errors.save.BAD_REQUEST"]])("%i → %s", (status, key) => {
    const message = errorMessage(refusal(status), t as Parameters<typeof errorMessage>[1]);
    expect(message).toBe(key);
    expect(message).not.toContain("validation");
  });
  // es-BO and en-US only: pt-BR is for guests (L7, packages/i18n/src/server.ts) and has no host texts; no guest screen uses errorMessage.
  it("reads as a full sentence in es-BO and en-US", () => {
    for (const translate of [es, en]) {
      const message = errorMessage(refusal(422), translate as Parameters<typeof errorMessage>[1]);
      expect(message).not.toMatch(/Request body|\{\{|host\./);
      expect(message.length).toBeGreaterThan(20);
    }
  });
});

describe("V43 · Field lets the device fill in and never capitalises an address", () => {
  it("takes autocomplete, the iOS content type and the capitalisation from its keyboard, and the caller can say them", () => {
    expect(fieldTyping({ keyboardType: "url" })).toEqual({ autoComplete: "url", textContentType: "URL", autoCapitalize: "none", autoCorrect: false });
    expect(fieldTyping({ keyboardType: "email-address" })).toEqual({ autoComplete: "email", textContentType: "emailAddress", autoCapitalize: "none", autoCorrect: false });
    expect(fieldTyping({ keyboardType: "phone-pad" })).toEqual({ autoComplete: "tel", textContentType: "telephoneNumber" });
    expect(fieldTyping({ autoComplete: "name", textContentType: "name", autoCapitalize: "words" })).toEqual({ autoComplete: "name", textContentType: "name", autoCapitalize: "words" });
    expect(fieldTyping({ keyboardType: "url", autoComplete: "off" })).toMatchObject({ autoComplete: "off", autoCapitalize: "none" });
    expect(fieldTyping({})).toEqual({});
  });
  it("reaches the input the browser sees", () => {
    renderApp(<><Field label="Sitio web" value="" onChange={() => undefined} keyboardType="url" testID="site" /><Field label="Nombre" value="" onChange={() => undefined} autoComplete="name" autoCapitalize="words" testID="name" /></>, fakeClient({}).client);
    const site = screen.getByTestId("site");
    expect(site.getAttribute("autocomplete")).toBe("url");
    expect(site.getAttribute("autocapitalize")).toBe("none");
    expect(screen.getByTestId("name").getAttribute("autocomplete")).toBe("name");
    expect(screen.getByTestId("name").getAttribute("autocapitalize")).toBe("words");
  });
});

describe("V4-c · the way back is named by the words on screen first (WCAG 2.5.3)", () => {
  it("starts with the visible label and keeps the fuller name after it", () => {
    expect(backName({ label: "Quién viene", accessibilityLabel: "Volver a la lista" })).toBe("Quién viene, volver a la lista");
    expect(backName({ label: "Perfil", accessibilityLabel: "Volver a Perfil" })).toBe("Volver a Perfil");
    expect(backName({ label: "Quién viene", accessibilityLabel: "Volver a quien viene" })).toBe("Volver a quien viene");
    expect(backName({ label: "", accessibilityLabel: "Volver" })).toBe("Volver");
  });
  it("is what the link says in the app", () => {
    setWindow(375, 812);
    renderApp(<Screen title="Agregar invitado" nav={hostNav(t, "c-1")} current="guests" back={{ label: "Quién viene", accessibilityLabel: "Volver a la lista", onPress: () => undefined }}><></></Screen>, fakeClient({}).client);
    const back = screen.getByTestId("screen-back");
    expect(back.getAttribute("aria-label")?.startsWith(back.textContent ?? "∅")).toBe(true);
  });
});

describe("V41 · the bottom bar's labels wrap instead of ending in «…»", () => {
  // jsdom does not resolve react-native-web's atomic font-size classes (it reports its 14 px default), so the size is checked in the screenshots;
  // the line clamp is an inline style and is checked here (it was 1, which cut «Mi invitación» with large text).
  it("lets every label take up to two lines", () => {
    setWindow(390, 844);
    renderApp(<Screen title="Resumen" nav={hostNav(t, "c-1")} current="summary"><></></Screen>, fakeClient({}).client);
    const bar = screen.getAllByRole("navigation").at(-1)!;
    const labels = ([...bar.querySelectorAll("[dir=auto]")] as HTMLElement[]).filter((node) => node.children.length === 0 && (node.textContent ?? "").trim() !== "");
    expect(labels.length).toBeGreaterThan(3);
    for (const label of labels) {
      expect(label.style.webkitLineClamp || getComputedStyle(label).webkitLineClamp).toBe("2");
    }
  });
});

describe("V34-b · the bottom bar adds no safe area of its own: the root SafeFrame is its one owner", () => {
  // With viewport-fit=cover the tab bar added env(safe-area-inset-bottom) on top of SafeFrame's own bottom edge: 68 px under it instead of 34.
  it("draws the tab bar with no inset in its style", () => {
    setWindow(390, 844);
    renderApp(<Screen title="Resumen" nav={hostNav(t, "c-1")} current="summary"><></></Screen>, fakeClient({}).client);
    const bar = screen.getAllByRole("navigation").at(-1)!;
    // react-native-web turns static styles into atomic classes: read the rules of the bar's own classes as well as its inline style.
    const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText);
    const classes = [...bar.classList].map((name) => `.${name}`);
    const own = rules.filter((rule) => classes.some((name) => rule.split("{")[0]!.split(/[\s,]/).includes(name)));
    expect(own.length).toBeGreaterThan(0);
    expect([bar.getAttribute("style") ?? "", ...own].join("\n")).not.toContain("safe-area-inset");
  });
});

describe("V42 · a short phone gives the room of the fixed chrome to the content", () => {
  const drill = { label: "Quién viene", accessibilityLabel: "Volver a la lista", onPress: () => undefined };
  const view = (back: boolean) => renderApp(
    <PersistentShell><Screen title="Agregar invitado" nav={hostNav(t, "c-1")} current="guests" {...(back ? { back: drill } : {})}><></></Screen></PersistentShell>,
    fakeClient({}).client
  );
  const bottomBar = (): Element | undefined => screen.queryAllByRole("navigation").find((nav) => nav.querySelector("[aria-current=page]"));
  /** The logo of the top bar is the one image with a name in the frame (icons are hidden from screen readers). */
  const logoBar = (): boolean => screen.queryAllByRole("img").length > 0;

  it(`below ${SHORT_WINDOW} pt (iPhone SE, 8) the logo bar goes, and a drill-down screen hides the bottom bar`, () => {
    setWindow(375, 667);
    view(true);
    expect(bottomBar()).toBeUndefined();
    expect(logoBar()).toBe(false);
    expect(screen.getByTestId("screen-back")).toBeTruthy();
  });
  it("on a short phone a destination's own screen keeps its bottom bar", () => {
    setWindow(375, 667);
    view(false);
    expect(bottomBar()).toBeTruthy();
    expect(logoBar()).toBe(false);
  });
  it("an unknown height (0: a first static render) is not a short phone", () => {
    setWindow(375, 0);
    view(true);
    expect(bottomBar()).toBeTruthy();
    expect(logoBar()).toBe(true);
  });
  it("from a normal height (390 × 844) nothing changes", () => {
    setWindow(390, 844);
    view(true);
    expect(bottomBar()).toBeTruthy();
    expect(logoBar()).toBe(true);
  });
});

describe("V38 · a dialog with a field scrolls in the room the keyboard leaves", () => {
  it("puts the dialog inside a scroll view, so its buttons can always be reached", () => {
    render(<ConfirmDialog visible title="Duplicar" body="Ponle un nombre." confirmLabel="Duplicar" onConfirm={vi.fn()} onCancel={vi.fn()}><input aria-label="Nombre" /></ConfirmDialog>);
    const scroll = screen.getByTestId("confirm-dialog-scroll");
    expect(scroll.contains(screen.getByRole("button", { name: "Duplicar" }))).toBe(true);
    expect(scroll.contains(screen.getByLabelText("Nombre"))).toBe(true);
  });
});

describe("V39 · «Enviar invitación por correo» clears the home indicator when it rises from the bottom", () => {
  const sheetStyle = (): string => screen.getByTestId("send-email-sheet").getAttribute("style") ?? "";
  const open = () => renderApp(<SendEmailSheet celebrationId="c-1" target={null} onChoose={vi.fn()} onClose={vi.fn()} onPublish={vi.fn()} onSent={vi.fn()} />, fakeClient({}).client);
  it("on a phone its bottom padding adds the safe area", () => {
    setWindow(390, 844);
    open();
    expect(sheetStyle()).toContain("env(safe-area-inset-bottom)");
    fireEvent.click(screen.getByTestId("audience-all"));
  });
  it("floating in the middle of a wide screen it keeps its even padding", () => {
    setWindow(1280, 900);
    open();
    expect(sheetStyle()).not.toContain("safe-area-inset-bottom");
  });
});

describe("V86-c · each report's button says what it opens, not the invitation's address", () => {
  it("shows «Ver la denuncia» and is named after the report's title, visible words first (WCAG 2.5.3)", () => {
    for (const [translate, visible, named] of [[es, "Ver la denuncia", "Ver la denuncia: Una imagen · Spam"], [en, "View report", "View report: An image · Spam"]] as const) {
      expect(translate("moderation.admin.open")).toBe(visible);
      const name = translate("moderation.admin.openNamed", { target: translate("moderation.admin.target.kinds.IMAGE"), reason: translate("moderation.reasons.SPAM") });
      expect(name).toBe(named);
      expect(name.startsWith(visible)).toBe(true);
      expect(translate("moderation.admin.open", { slug: "ana-y-luis" })).not.toContain("ana-y-luis");
    }
  });
});
