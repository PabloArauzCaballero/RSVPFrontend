import { useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { themeFromTemplate, type CelebrationTheme, type PreviewFocus, type TemplateDocument } from "@rsvp/celebration-theme/model";
import type { design } from "@rsvp/celebration-theme";
import { useMediaAssets, type Celebration, type TranslatedEventType } from "@rsvp/query-hooks";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { previewView } from "./preview-model";
import { PreviewStage } from "./preview-stage";
import { InvitationPreview } from "./invitation-preview";

/** The editor's canvases and the preview's devices are the same two widths: phone and desktop. */
const DEVICE = { mobile: "mobile", desktop: "desktop" } as const;
const LIVE_HEIGHT = 640;

/**
 * The theme of a draft held IN MEMORY. The document is the whole look, so the theme comes straight from it: no template to fetch,
 * nothing to wait for and nothing that can fail before the first paint. Only the identity (which style the celebration carries) is kept.
 */
export function themeFromDraft(document: design.DesignDocumentV2, enabledSections: readonly string[], templateId: string | null): CelebrationTheme {
  const stand: TemplateDocument = { id: templateId ?? "draft", name: "draft", eventTypeTags: [], layout: "classic" as TemplateDocument["layout"], sectionOrder: [], theme: document as unknown as TemplateDocument["theme"] };
  return themeFromTemplate(stand, enabledSections);
}

/**
 * The real invitation (the public site's own renderer, through `InvitationPreview`) with the celebration's own data, drawn from the
 * draft the host is typing, saved or not. The editor hands it the document and the active canvas on every change. It is always an
 * editor's preview, so the site draws the invitation alone (`chrome: "bare"`), without its header and footer, and (V-E) the places'
 * maps start open so the pin is in sight. A thumbnail (`decorative`) asks for no map: it is a picture to choose by.
 *
 * `fill` (V-E, the phone's editor): no device frame at all. The page takes the whole box it is given at the screen's own width, edge
 * to edge, and scrolls inside it: on the phone the host sees the invitation exactly as a guest's phone shows it, not a scaled card.
 */
export function DesignLivePreview({ celebration, eventType, document, canvas, height, decorative = false, focus, fill = false }: { /** Edge to edge in the box it is given, at the screen's width, without a frame (the phone's editor). */ readonly fill?: boolean; /** The section the host just changed and the editor's counter: the preview scrolls to it. */ readonly focus?: PreviewFocus; /** A thumbnail to choose by (template cards): no failure message or retry inside it. */ readonly decorative?: boolean; readonly celebration: Celebration; readonly eventType: TranslatedEventType | undefined; readonly document: design.DesignDocumentV2; readonly canvas: "mobile" | "desktop"; /** The free height of the editor's stage: the frame fills it exactly (no page scroll). Without it, a fixed height. */ readonly height?: number }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const locale = useLocale();
  const media = useMediaAssets(client, celebration.id);
  const sections = eventType?.enabledSections;
  const theme = useMemo(() => themeFromDraft(document, sections ?? [], celebration.templateId), [document, sections, celebration.templateId]);
  const view = useMemo(() => previewView(celebration, eventType, locale), [celebration, eventType, locale]);
  const gallery = useMemo(() => (media.data?.items ?? []).filter((asset) => asset.status === "PROCESSED").map((asset) => ({ id: asset.id, width: asset.width, height: asset.height, isCover: asset.isCover, ...(asset.purpose ? { purpose: asset.purpose } : {}), variants: asset.variants })), [media.data]);
  const maps = decorative ? {} : { maps: "open" as const };
  const label = t("host.preview.frame");
  if (fill) {
    return (
      <View role="region" aria-label={label} testID="preview-fill" style={{ flex: 1, backgroundColor: theme.palette.canvas }}>
        <InvitationPreview theme={theme} view={view} gallery={gallery} title={label} testID={`preview-frame-${DEVICE[canvas]}`} decorative={decorative} bare {...(focus ? { focus } : {})} {...maps} />
      </View>
    );
  }
  return <PreviewStage theme={theme} view={view} gallery={gallery} label={label} device={DEVICE[canvas]} switcher={false} {...(height === undefined ? { height: LIVE_HEIGHT } : { fitHeight: height })} decorative={decorative} bare {...(focus ? { focus } : {})} {...maps} />;
}
