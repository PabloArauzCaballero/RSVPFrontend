import { act, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { embeddedAccessToken, postToApp, renewFromApp } from "../src/platform/embedded-session";

/**
 * The web editor inside the app builds that still open it in a web view (up to build 29). The app itself draws a native editor
 * from now on (`native-design-editor.test.tsx`); this side stays until the minimum supported build has it.
 */
afterEach(() => { cleanup(); vi.restoreAllMocks(); delete (window as unknown as Record<string, unknown>)["ReactNativeWebView"]; delete (window as unknown as Record<string, unknown>)["__RSVP_APP_TOKEN__"]; });

describe("editor dentro de la app · lado web", () => {
  it("solo usa el token que dejó la app y solo dentro de su vista web", () => {
    (window as unknown as Record<string, unknown>)["__RSVP_APP_TOKEN__"] = "T";
    expect(embeddedAccessToken()).toBeNull(); // a plain browser tab never borrows a session
    (window as unknown as Record<string, unknown>)["ReactNativeWebView"] = { postMessage: vi.fn() };
    expect(embeddedAccessToken()).toBe("T");
    expect((window as unknown as Record<string, unknown>)["__RSVP_APP_TOKEN__"]).toBeUndefined(); // taken once, not left on window
  });
  it("pide a la app una sesión nueva y la recibe; si la app ya no tiene sesión responde 401", async () => {
    const post = vi.fn();
    (window as unknown as Record<string, unknown>)["ReactNativeWebView"] = { postMessage: post };
    const ok = renewFromApp();
    expect(JSON.parse(post.mock.calls[0]?.[0] as string)).toEqual({ type: "rsvp.session.need" });
    act(() => { window.dispatchEvent(new CustomEvent("rsvp:session", { detail: { accessToken: "NEW" } })); });
    await expect(ok).resolves.toMatchObject({ accessToken: "NEW" });
    const none = renewFromApp();
    act(() => { window.dispatchEvent(new CustomEvent("rsvp:session", { detail: { accessToken: null } })); });
    await expect(none).rejects.toMatchObject({ status: 401 });
    expect(post).toHaveBeenCalledWith('{"type":"rsvp.session.lost"}');
    postToApp({ type: "rsvp.editor.dirty", dirty: true });
    expect(post).toHaveBeenLastCalledWith('{"type":"rsvp.editor.dirty","dirty":true}');
  });
});
