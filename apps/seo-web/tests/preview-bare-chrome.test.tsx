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

  it("en el editor la barra fija del invitado no se dibuja ni deja hueco; la página del invitado la conserva (iPhone build 38)", () => {
    const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((match) => ({ selector: (match[1] ?? "").trim(), body: match[2] ?? "" }));
    const dock = rules.filter((rule) => rule.selector.includes(".cdesign-dock") && /display:\s*none/.test(rule.body));
    expect(dock).toHaveLength(1);
    // Only an editor's preview carries the mark: /c/{slug} never hides its bar.
    expect(dock[0]?.selector.split(",").every((selector) => selector.includes("[data-bare-chrome]"))).toBe(true);
    // No room is left under the page for a bar that is not there, and focus is not pushed away from the bottom.
    expect(rules.some((rule) => /^html body:has\(\[data-bare-chrome\]\)$/.test(rule.selector) && /padding-bottom:\s*0/.test(rule.body))).toBe(true);
    expect(rules.some((rule) => rule.selector.includes(":has([data-bare-chrome])") && /scroll-padding-bottom:\s*0/.test(rule.body))).toBe(true);
  });
});
