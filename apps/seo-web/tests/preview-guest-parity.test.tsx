// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PREVIEW_PAYLOAD, themeFromTemplate } from "@rsvp/celebration-theme";
import { PreviewReceiver } from "../components/preview-receiver";
import { PublicCelebration } from "../components/public-celebration";
import { GALLERY, TEMPLATES, VIEW } from "./celebration-fixtures";

const APP = "https://app.test";
const parent = { postMessage: () => undefined };
afterEach(() => { cleanup(); window.sessionStorage.clear(); });

/** What a block of buttons offers: each link's action, its text and where it leads. */
const offer = (root: ParentNode, selector: string): { action?: string; text: string; href: string | null }[] => {
  const block = root.querySelector(selector);
  if (!block) throw new Error(`no ${selector}`);
  return [...block.querySelectorAll<HTMLAnchorElement>("a[data-action]")].map((link) => ({
    action: link.dataset["action"],
    // Only the face a visitor without a credential sees («Busca tu enlace personal»); the other face is aria-hidden.
    text: [...link.querySelectorAll<HTMLElement>(":scope > span:not([aria-hidden='true']), :scope > span[data-face='find']")].map((node) => node.textContent ?? "").join("").trim() || (link.textContent ?? "").trim(),
    href: link.getAttribute("href"),
  }));
};

describe("V-E · «Tu invitación» ofrece los mismos botones que ve el invitado en /c/{slug}", () => {
  it("los botones fijos de abajo y el bloque de la respuesta son los mismos en la vista previa y en la página pública", () => {
    const template = TEMPLATES[0] ?? null;
    const publicPage = render(<PublicCelebration page={{ view: VIEW, template, gallery: GALLERY }} />);
    const guestDock = offer(publicPage.container, "div[data-dock]");
    const guestActions = offer(publicPage.container, "[data-actions-block]");
    cleanup();

    Object.defineProperty(window, "parent", { configurable: true, value: parent });
    const preview = render(<PreviewReceiver origins={[APP]} />);
    act(() => {
      window.dispatchEvent(new MessageEvent("message", {
        data: { type: PREVIEW_PAYLOAD, payload: { theme: themeFromTemplate(template, VIEW.enabledSections), view: VIEW, gallery: GALLERY, chrome: "bare", maps: "open" } },
        origin: APP, source: parent as unknown as MessageEventSource,
      }));
    });

    // The guest's page offers «Busca tu enlace personal» and «Ver regalos»; the editor's preview the very same two.
    expect(guestDock.map((link) => link.action)).toEqual(["rsvp-help", "gifts"]);
    expect(guestDock[0]?.text).toBe("Busca tu enlace personal");
    expect(offer(preview.container, "div[data-dock]")).toEqual(guestDock);
    expect(offer(preview.container, "[data-actions-block]")).toEqual(guestActions);
    // Same adaptive button as the public page (same box whether it later reads «Busca tu enlace personal» or «Confirmar asistencia»).
    for (const link of preview.container.querySelectorAll<HTMLElement>('a[data-action="rsvp-help"]')) expect(link.dataset["credential"]).toBe("absent");
  });
});
