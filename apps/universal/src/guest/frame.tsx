import type { PropsWithChildren, ReactNode, RefObject } from "react";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { ActionDock, ArtScope, ButtonAlignContext, Enter, Logo, ScreenArt, fonts, useThemedStyles, type IllustrationName, type Palette } from "@rsvp/ui";
import { LanguageSwitch } from "../auth/auth-ui";
import { BackRow, type ScreenBack } from "../host/ui";
import { scrollTick } from "../platform/scroll-ticks";

/**
 * Frame of every guest screen (mode Persuade): the invitation as a sheet of paper. A bone page, the sheet in white with a
 * 1 px edge, the logo small in ink, the name of the event in a large serif with air around it, who invites and when and
 * where underneath, then the answer. No bands, arcs or colour fields: nothing competes with the name of the event.
 * Guests arrive from a link on a phone, so the column is narrow and centred on wide screens.
 */

/** The one column every guest state uses (the invitation's loading, its offline card, the answer…). */
export const GUEST_COLUMN = 640;
const COLUMN = GUEST_COLUMN;
/** Under this the sheet uses less padding and a smaller title. */
const COMPACT = 520;

const createFrameStyles = (palette: Palette) => StyleSheet.create({
  page: { flexGrow: 1, backgroundColor: palette.canvas },
  inner: { width: "100%", maxWidth: COLUMN, alignSelf: "center", paddingHorizontal: spacing[4], paddingTop: spacing[6], paddingBottom: spacing[16], gap: spacing[8] },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing[2] },
  sheet: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg },
  cover: { gap: spacing[4] },
  headRow: { flexDirection: "row", alignItems: "center", gap: spacing[4] },
  headText: { flex: 1, minWidth: 0 },
  rule: { height: 1, backgroundColor: palette.border },
  heading: { color: palette.text, fontWeight: "500", fontFamily: fonts.display },
  lead: { color: palette.text, fontSize: 18, lineHeight: 28, fontFamily: fonts.sans },
  meta: { color: palette.textMuted, fontSize: 13, lineHeight: 21, fontFamily: fonts.mono },
  body: { gap: spacing[6] },
  art: { alignItems: "center" },
  head: { gap: spacing[2] }
});

/** Where a guest screen goes back to (the answer, the list, the invitation): the same `ScreenBack` as every other screen. */
export type GuestBack = ScreenBack;

export interface GuestFrameProps { readonly heading?: string; readonly lead?: string; /** Date and place, one line. */ readonly meta?: string; /** The page's scroller, for a screen that has to bring the guest back to a message at the top. */ readonly scrollRef?: RefObject<ScrollView | null>; /** The standard way back, at the left under the logo (never a row of links inside the sheet). */ readonly back?: GuestBack; /** C2 · the screen's one decorative drawing, beside the title (at the top of the sheet when there is no title). It gives way to any other illustration on the page (`ArtScope`). */ readonly art?: IllustrationName }

export function GuestFrame({ heading, lead, meta, scrollRef, back, art, children }: PropsWithChildren<GuestFrameProps>): ReactNode {
  const s = useThemedStyles(createFrameStyles);
  const { width } = useWindowDimensions();
  const compact = width < COMPACT;
  const pad = compact ? spacing[6] : spacing[12];
  const size = compact ? 40 : 56;
  return (
    <ArtScope>
    <ActionDock inset={spacing[4]}>
    <ScrollView ref={scrollRef} role="main" tabIndex={0} onScroll={scrollTick} scrollEventThrottle={64} style={s.page} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
      <View style={s.inner} testID="guest-column">
        <View style={s.head}>
          <View style={s.top}><Logo tone="auto" height={26} /></View>
          {back ? <BackRow back={{ ...back, testID: back.testID ?? "guest-back" }} /> : null}
        </View>
        <View style={[s.sheet, { padding: pad, gap: spacing[8] }]}>
          {heading ? (
            <Enter from="down">
              <View style={s.cover}>
                <View style={s.headRow}>
                  <Text accessibilityRole="header" aria-level={1} style={[s.heading, s.headText, { fontSize: size, lineHeight: Math.round(size * 1.08), letterSpacing: -size * 0.03 }]}>{heading}</Text>
                  {art ? <ScreenArt name={art} /> : null}
                </View>
                {lead ? <Text style={s.lead}>{lead}</Text> : null}
                {meta ? <Text style={s.meta}>{meta}</Text> : null}
              </View>
            </Enter>
          ) : null}
          {heading ? <View style={s.rule} /> : null}
          <View style={s.body}>
            {art && !heading ? <View style={s.art}><ScreenArt name={art} /></View> : null}
            <ButtonAlignContext.Provider value="center">{children}</ButtonAlignContext.Provider>
          </View>
        </View>
        <LanguageSwitch />
      </View>
    </ScrollView>
    </ActionDock>
    </ArtScope>
  );
}
