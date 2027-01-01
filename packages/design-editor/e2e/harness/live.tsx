import { useEffect, useRef, useState, type ReactNode } from "react";
import { type design } from "@rsvp/celebration-theme";
import { PREVIEW_PATH, PREVIEW_READY, previewMessage, themeFromTemplate, type PreviewPayload, type TemplateDocument } from "@rsvp/celebration-theme/model";
import { VIEW } from "../../../../apps/seo-web/tests/celebration-fixtures.js";

/**
 * Stands in for the app's `InvitationPreview` (web): the site's REAL preview page in an iframe, fed by postMessage with the draft in
 * memory, with the same handshake as `platform/site-frame.web.tsx`. The site origin is `?site=` (default the local seo-web).
 */
const SITE = new URLSearchParams(window.location.search).get("site") ?? "http://127.0.0.1:3100";
const WIDTH = { mobile: 360, desktop: 1280 } as const;

export function LiveInvitation({ document, canvas }: { readonly document: design.DesignDocumentV2; readonly canvas: "mobile" | "desktop" }): ReactNode {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const measure = (): void => setScale(Math.min(1, (box.current?.getBoundingClientRect().width || WIDTH[canvas]) / WIDTH[canvas]));
    measure();
    const observer = new ResizeObserver(measure);
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, [canvas]);
  const ready = useRef(false);
  const stand: TemplateDocument = { id: "draft", name: "draft", eventTypeTags: [], layout: "classic" as TemplateDocument["layout"], sectionOrder: [], theme: document as unknown as TemplateDocument["theme"] };
  const payload: PreviewPayload = { theme: themeFromTemplate(stand, VIEW.enabledSections), view: VIEW, gallery: [] };
  const latest = useRef(payload);
  latest.current = payload;
  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.source !== frame.current?.contentWindow || event.origin !== SITE) return;
      if ((event.data as { type?: unknown })?.type !== PREVIEW_READY) return;
      ready.current = true;
      frame.current?.contentWindow?.postMessage(previewMessage(latest.current), SITE);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => { if (ready.current) frame.current?.contentWindow?.postMessage(previewMessage(payload), SITE); });
  const width = WIDTH[canvas];
  return (
    <div ref={box} style={{ width: "100%", overflow: "hidden", height: 640 * scale }} data-device={canvas}>
      <iframe ref={frame} title="Vista previa" data-testid={`preview-frame-${canvas}`} src={`${SITE}${PREVIEW_PATH}`} referrerPolicy="no-referrer" style={{ border: 0, width, height: 640, display: "block", transformOrigin: "top left", transform: `scale(${scale})` }} />
    </div>
  );
}
