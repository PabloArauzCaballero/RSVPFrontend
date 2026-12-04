import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import type { CelebrationTheme, GalleryImage, PreviewFocus, PublicCelebrationView } from "@rsvp/celebration-theme/model";
import { radius } from "@rsvp/design-tokens";
import { useT } from "../platform/providers";
import { useColors } from "@rsvp/ui";
import { InvitationPreview } from "./invitation-preview";
import { ChoiceGroup } from "./ui";

/**
 * The invitation as guests see it, framed at a device width and scaled down to fit the space it has. Shared by the
 * guided sign-up, the content editor, the style picker and the preview tab so all of them show the same thing.
 */

export const DEVICE_WIDTHS = { mobile: 360, tablet: 768, desktop: 1280 } as const;
export type Device = keyof typeof DEVICE_WIDTHS;
const DEVICES = Object.keys(DEVICE_WIDTHS) as Device[];
const FRAME_HEIGHT: Readonly<Record<Device, number>> = { mobile: 560, tablet: 520, desktop: 480 };

/** How much a device-wide frame shrinks to fit `available` pixels (never grows past real size). */
export function fitScale(deviceWidth: number, available: number | null): number {
  if (!available || available <= 0) return 1;
  return Math.min(1, available / deviceWidth);
}

export function PreviewFrame({ device, theme, view, gallery = [], label, height, fitHeight, decorative = false, focus, bare = false, maps }: { readonly focus?: PreviewFocus; readonly bare?: boolean; readonly maps?: "open"; /** A picture to choose by: no failure message or retry inside it (see `InvitationPreview`). */ readonly decorative?: boolean; readonly device: Device; readonly theme: CelebrationTheme; readonly view: PublicCelebrationView; readonly gallery?: readonly GalleryImage[]; readonly label: string; readonly height?: number; /** The height the frame takes ON SCREEN (after scaling): it fills a box of that height instead of a fixed one. */ readonly fitHeight?: number }): ReactNode {
  const palette = useColors();
  const [available, setAvailable] = useState<number | null>(null);
  const width = DEVICE_WIDTHS[device];
  const scale = fitScale(width, available);
  const frameHeight = fitHeight !== undefined && fitHeight > 0 ? Math.round(fitHeight / scale) : height ?? FRAME_HEIGHT[device];
  const onLayout = (event: LayoutChangeEvent): void => setAvailable(event.nativeEvent.layout.width);
  return (
    <View onLayout={onLayout} style={{ width: "100%", alignItems: "center" }}>
      <View testID={`preview-${device}`} role="region" aria-label={label} style={{ width: width * scale, height: frameHeight * scale, overflow: "hidden", borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: theme.palette.canvas }}>
        <View style={{ width, height: frameHeight, transform: [{ scale }], transformOrigin: "top left" }}>
          {/* The site's own preview page scrolls inside the frame; the frame is a named region the keyboard and screen readers reach. */}
          <InvitationPreview theme={theme} view={view} gallery={gallery} title={label} testID={`preview-frame-${device}`} decorative={decorative} bare={bare} {...(focus ? { focus } : {})} {...(maps ? { maps } : {})} />
        </View>
      </View>
    </View>
  );
}

export function PreviewStage({ theme, view, gallery, label, device, onDevice, switcher = true, height, fitHeight, decorative = false, focus, bare = false, maps }: { readonly decorative?: boolean; readonly focus?: PreviewFocus; readonly bare?: boolean; readonly maps?: "open"; readonly theme: CelebrationTheme; readonly view: PublicCelebrationView; readonly gallery?: readonly GalleryImage[]; readonly label: string; readonly device?: Device; readonly onDevice?: (device: Device) => void; readonly switcher?: boolean; readonly height?: number; readonly fitHeight?: number }): ReactNode {
  const t = useT();
  const [own, setOwn] = useState<Device>("mobile");
  const current = device ?? own;
  const choose = (next: Device): void => { setOwn(next); onDevice?.(next); };
  return (
    <View style={{ gap: 12 }}>
      {switcher ? <ChoiceGroup label={t("host.preview.device")} value={current} onChange={choose} choices={DEVICES.map((value) => ({ value, label: `${t(`host.preview.devices.${value}`)} · ${DEVICE_WIDTHS[value]} px` }))} /> : null}
      <PreviewFrame device={current} theme={theme} view={view} {...(gallery ? { gallery } : {})} label={label} {...(height ? { height } : {})} {...(fitHeight ? { fitHeight } : {})} decorative={decorative} bare={bare} {...(focus ? { focus } : {})} {...(maps ? { maps } : {})} />
    </View>
  );
}
