// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PREVIEW_PAYLOAD, themeFromTemplate } from "@rsvp/celebration-theme";
import { PreviewReceiver } from "../components/preview-receiver";
import { VIEW } from "./celebration-fixtures";

const APP = "https://app.test";
const payload = () => ({ theme: themeFromTemplate(null, VIEW.enabledSections), view: VIEW, gallery: [] });
const parent = { postMessage: () => undefined };
afterEach(() => { cleanup(); });
const send = (data: unknown): void => { act(() => { window.dispatchEvent(new MessageEvent("message", { data, origin: APP, source: parent as unknown as MessageEventSource })); }); };

describe("L4 · /vista-previa sin la cabecera del sitio solo cuando la enmarca un editor", () => {
  it("un editor (chrome: bare) marca la página para ocultar la cabecera y el pie; las otras vistas previas los conservan", () => {
    Object.defineProperty(window, "parent", { configurable: true, value: parent });
    render(<PreviewReceiver origins={[APP]} />);
    send({ type: PREVIEW_PAYLOAD, payload: payload() });
    // The admin's templates and the host's «how guests see it»: the site header stays, as the guest will see it.
    expect(document.querySelector("[data-bare-chrome]")).toBeNull();
    send({ type: PREVIEW_PAYLOAD, payload: { ...payload(), chrome: "bare" } });
    expect(document.querySelector("[data-bare-chrome]")).toBeTruthy();
  });

  it("la regla que oculta cabecera y pie solo se activa con esa marca", () => {
    const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
    const rule = css.match(/([^{}]*\[data-bare-chrome\][^{}]*)\{([^}]*)\}/);
    expect(rule?.[1]).toMatch(/\.site-header/);
    expect(rule?.[1]).toMatch(/\.site-footer/);
    expect(rule?.[2]).toMatch(/display:\s*none/);
    expect(rule?.[1].split(",").every((selector) => selector.includes("[data-bare-chrome]"))).toBe(true);
  });

  it("en el editor la barra del invitado sigue visible y fija dentro del marco, sin la zona segura de la pantalla (FE #288, decisión del integrador)", () => {
    const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({ selector: (match[1] ?? "").trim(), body: match[2] ?? "" }));
    const bare = rules.filter((rule) => rule.selector.includes("[data-bare-chrome]"));
    // Decision 4: the preview is the invitation as the guest sees it, its bar included. Nothing in the editor's preview hides it or
    // takes it out of its fixed place at the foot of the frame.
    expect(bare.filter((rule) => rule.selector.includes(".cdesign-dock") && /display:\s*none|position:|visibility:/.test(rule.body))).toEqual([]);
    // The frame never touches the screen's edge, so the bar, the room under the page and the scroll padding do not add the
    // home-indicator inset (it belongs to the editor's tool bar), and they keep the theme's room so the content ends above the bar.
    const dock = bare.find((rule) => rule.selector.includes(".cdesign-dock"));
    expect(dock?.body).toMatch(/padding-bottom:\s*\.5rem/);
    expect(bare.find((rule) => /^html body:has\(\[data-bare-chrome\]\)$/.test(rule.selector))?.body).toMatch(/padding-bottom:\s*5\.5rem/);
    expect(bare.find((rule) => rule.body.includes("scroll-padding-bottom"))?.body).toMatch(/scroll-padding-bottom:\s*6rem/);
    for (const rule of bare) expect(rule.body).not.toMatch(/env\(/);
    // Only on the phone's bottom bar: from 900 px the theme's sticky top bar is left as it is.
    expect(css).toMatch(/@media not all and \(min-width: 56\.25rem\) \{ body:has\(\[data-bare-chrome\]\) \.celebration \.cdesign-dock/);
  });
});
