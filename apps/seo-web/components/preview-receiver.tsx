"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { CelebrationRenderer, fontStylesheet, MapsOpenByDefault, parsePreviewMessage, parsePreviewPayload, PREVIEW_BRIDGE, PREVIEW_READY, type PreviewPayload } from "@rsvp/celebration-theme";
import { createTranslator } from "@rsvp/i18n/server";
import { guestApiBase } from "../lib/guest-client";
import { guestReplyLinks } from "../lib/guest-reply";
import { uiLocale } from "../lib/locale";

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (message: string) => void };
    [PREVIEW_BRIDGE]?: (payload: unknown) => void;
  }
}

/**
 * P10 · The invitation the app is editing, drawn by the same renderer the public page uses. The app sends the look, the view and
 * the photos as one message (web: `postMessage` from the parent window, only from a listed origin; native web view: the host's
 * bridge, present only when `ReactNativeWebView` exists). Anything else is ignored. The preview is inert: its links do not navigate.
 */
export function PreviewReceiver({ origins }: { readonly origins: readonly string[] }) {
  const [payload, setPayload] = useState<PreviewPayload | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.source !== window.parent || !origins.includes(event.origin)) return;
      const next = parsePreviewMessage(event.data);
      if (next) setPayload(next);
    };
    window.addEventListener("message", onMessage);
    if (window.ReactNativeWebView) window[PREVIEW_BRIDGE] = (raw) => { const next = parsePreviewPayload(raw); if (next) setPayload(next); };
    // Tell the app we listen: it answers with the payload (and again whenever the host edits).
    window.ReactNativeWebView?.postMessage(PREVIEW_READY);
    if (window.parent !== window) for (const origin of origins) window.parent.postMessage({ type: PREVIEW_READY }, origin);
    return () => { window.removeEventListener("message", onMessage); if (window[PREVIEW_BRIDGE]) delete window[PREVIEW_BRIDGE]; };
  }, [origins]);

  // L4 · The section the host just changed comes into view each time the editor raises the counter (moving the same section twice
  // follows it twice); typing elsewhere sends the same counter and never pulls the page. At once under reduced motion.
  const section = payload?.focus?.section;
  const seq = payload?.focus?.seq;
  useEffect(() => {
    if (!section) return;
    const target = document.getElementById(section);
    if (!target || typeof target.scrollIntoView !== "function") return;
    const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
  }, [section, seq]);

  // Inert: a preview that navigated would leave the thing the host is looking at.
  const stop = (event: MouseEvent): void => {
    const anchor = (event.target as HTMLElement).closest("a[href]");
    if (anchor && !anchor.getAttribute("href")?.startsWith("#")) event.preventDefault();
  };

  if (!payload) return <p role="status" aria-busy="true" className="celebration-preview-wait" data-testid="preview-waiting">…</p>;
  const { theme, view, gallery } = payload;
  const t = createTranslator(uiLocale(view.locale));
  const fonts = fontStylesheet(theme);
  return (
    <div onClick={stop} data-testid="preview-render">
      {/* An editor frames this page: only the invitation, no site header or footer around it (globals.css, L4). Other previews
          (the admin's templates, the host's «how guests see it») keep them, as the guest will see them. */}
      {payload.chrome === "bare" ? <span hidden data-bare-chrome="" /> : null}
      {fonts ? <link rel="stylesheet" href={fonts} precedence="default" /> : null}
      {/* V-E: the editors ask for the places' maps already open (the host sees the pin); every other preview draws them as guests see them. */}
      <MapsOpenByDefault.Provider value={payload.maps === "open"}>
        {/* V-E: the same reply the guest sees (dock and reply block), from the same helper as the public page. Inert, like every link here. */}
        <CelebrationRenderer theme={theme} view={view} gallery={gallery} t={t} basePath={`/c/${view.slug}`} {...guestReplyLinks(view.slug)} mapConfigUrl={`${guestApiBase().replace(/\/$/, "")}/providers/geo/map-config`} />
      </MapsOpenByDefault.Provider>
    </div>
  );
}
