import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type MutableRefObject, type PropsWithChildren, type ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent, type ViewStyle } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { ActionDock, ArtScope, Logo, NavIcon, OverlayEnter, PageIntro, PressFeedback, ScreenArt, ScreenTransition, SwitchRow, StickyActions, fonts, useSheetBottom, overlayAnimation, useColors, useThemedStyles, type IllustrationName, type Palette } from "@rsvp/ui";
import { useAuth } from "../auth/auth-context";
import { useConfirmSignOut } from "../auth/sign-out";
import { useT } from "../platform/providers";
import { useThemePreference } from "../platform/theme";
import { ConnectionNotice } from "../offline/connection-notice";
import { scrollTick } from "../platform/scroll-ticks";
import { requestTabFocus, useScreenArrival, useScreenFocused } from "../platform/screen-arrival";

/**
 * Frame of every signed-in screen (host, admin, provider), laid out like a printed invitation: warm paper canvas, ink,
 * hairlines. Wide screens: a light sidebar with the logo, the destinations and sign-out. Narrow screens: a light top bar
 * on the canvas and a bottom bar with the main destinations plus "More" (the rest and sign-out), or, when the area has an account
 * destination (the host's Profile), the main destinations plus Profile, which holds the rest, the theme and sign-out. Only one chrome is mounted at a
 * time, around a content slot that stays put when the width changes.
 *
 * Navigation has two levels (docs/design/upgrade-brief.md §2): few destinations in the sidebar / bottom bar, and
 * `SectionTabs` under the title with the screens of the active destination. Both come from one `NavItem[]`
 * built centrally (`hostNav`, `adminNav`, the portal frame); a screen only says which route key is `current`.
 */

const fontFamily = fonts.sans;
const fontDisplay = fonts.display;
const WIDE = 960;
/** From this width the primary action sits in the header; below it, in the sticky bottom bar. */
// Below the desktop shell the header scrolls away with the page, so the primary action lives in the sticky bar.
export const ACTIONS_IN_HEADER = WIDE;
const SIDEBAR = 248;
const MAX_CONTENT = 960;
const MIN_TOUCH = 44;
const BAR_SLOTS = 5;
/**
 * Below this window height a phone is short (iPhone SE and 8: 667 pt). There the fixed chrome is cut down so a form keeps room (V42):
 * the logo bar is not drawn (the title opens the page) and a drill-down screen hides the bottom bar (its way back is above the title).
 */
export const SHORT_WINDOW = 700;
/** Labels of the bottom bar grow with the system's text size up to this factor, and wrap to a second line instead of ending in «…» (V41). */
const TAB_TEXT_MAX_SCALE = 1.6;
/** Bottom bar geometry: 64 pt tall; dot 2, icon 22 and one 14 pt line, 4 apart. The top pad centres that one-line stack (V41). */
const TAB_HEIGHT = 64;
const TAB_GAP = 4;
const TAB_TOP = (TAB_HEIGHT - (2 + TAB_GAP + 22 + TAB_GAP + 14)) / 2;
const ring = (color: string): object => Platform.select({ web: { outlineColor: color, outlineWidth: 2, outlineOffset: -2 }, default: {} }) as object;

/** A screen inside a destination. `key` is the route key a screen passes as `current`. */
export interface NavTab { readonly key: string; readonly label: string; readonly href: string }
/** A destination of the menu. `tabs` are its screens (already translated); a destination with fewer than two shows no tab bar. */
export interface NavItem {
  readonly key: string; readonly label: string; readonly href: string; readonly tabs?: readonly NavTab[];
  /** The account destination (Profile): the last slot of the phone's bottom bar, in place of "More". It owns sign-out and the theme. */
  readonly account?: boolean;
  /** On a phone this destination is reached from the account screen, not from the bottom bar (the account tab lights for it). */
  readonly viaAccount?: boolean;
}

/** A destination is current when `current` is its own key or the key of one of its tabs. */
export const isCurrentDestination = (item: NavItem, current: string | undefined): boolean => current !== undefined && (item.key === current || Boolean(item.tabs?.some((tab) => tab.key === current)));

/**
 * With an account destination the bar is the destinations that are neither `account` nor `viaAccount`, then the account one:
 * no "More" sheet. The account tab is current for its own screens and for every `viaAccount` destination.
 */
export function accountBar(nav: readonly NavItem[], current: string | undefined): { readonly tabs: readonly NavItem[]; readonly account: NavItem; readonly accountActive: boolean } | null {
  const account = nav.find((item) => item.account);
  if (!account) return null;
  const accountActive = nav.some((item) => (item.account || item.viaAccount) && isCurrentDestination(item, current));
  return { tabs: nav.filter((item) => !item.account && !item.viaAccount).slice(0, BAR_SLOTS - 1), account, accountActive };
}

/** Bottom bar: every destination plus "More" when they fit in five slots; otherwise four and the rest behind "More". */
export function barSplit(count: number, signedIn: boolean): number {
  return count + (signedIn ? 1 : 0) <= BAR_SLOTS ? count : BAR_SLOTS - 1;
}

/** Frame styles of one palette (light or dark): paper canvas, 1 px hairlines, ink text, no shadows. */
const createShellStyles = (palette: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.canvas },
  rootWide: { flexDirection: "row" },
  sidebar: { width: SIDEBAR, flexShrink: 0, backgroundColor: palette.surfaceMuted, borderRightWidth: 1, borderRightColor: palette.border, paddingTop: spacing[8], paddingBottom: spacing[4], paddingHorizontal: spacing[4] },
  sidebarLogo: { paddingHorizontal: spacing[3], paddingBottom: spacing[12] },
  sidebarList: { flex: 1 },
  sidebarItem: { minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[3], borderRadius: radius.md, marginBottom: spacing[1] },
  sidebarItemActive: { backgroundColor: palette.primaryMuted },
  sidebarText: { color: palette.textMuted, fontSize: 15, fontWeight: "500", fontFamily },
  sidebarTextActive: { color: palette.text, fontWeight: "600" },
  signOut: { minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[3], borderRadius: radius.md, borderTopWidth: 1, borderTopColor: palette.border, marginTop: spacing[2] },
  topBar: { height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing[5], backgroundColor: palette.canvas, borderBottomWidth: 1, borderBottomColor: palette.border },
  scroll: { flex: 1 },
  content: { width: "100%", maxWidth: MAX_CONTENT, alignSelf: "center", paddingHorizontal: spacing[4], paddingTop: spacing[5], paddingBottom: spacing[16], gap: spacing[6] },
  contentWide: { paddingHorizontal: spacing[12], paddingTop: spacing[10], gap: spacing[10] },
  /* Wide: the page title on the canvas, aligned to the content column, a hairline under it. */
  band: { borderBottomWidth: 1, borderBottomColor: palette.border },
  bandInner: { width: "100%", maxWidth: MAX_CONTENT, alignSelf: "center", paddingHorizontal: spacing[12], paddingTop: spacing[16], paddingBottom: spacing[8], gap: spacing[3] },
  bandTabs: { width: "100%", maxWidth: MAX_CONTENT, alignSelf: "center", paddingHorizontal: spacing[12] },
  /* Narrow: the title opens the scrolling page, on the canvas. */
  mHeader: { paddingHorizontal: spacing[5], paddingTop: spacing[8], paddingBottom: spacing[3], gap: spacing[3] },
  /* Title (and intro) on the left, menu + primary action on the right, centred on the first title line. */
  headRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing[4] },
  headContext: { marginBottom: spacing[2] },
  headText: { flex: 1, minWidth: 0, gap: spacing[3] },
  headActions: { flexDirection: "row", alignItems: "center", gap: spacing[2], flexShrink: 0, minHeight: 52, marginTop: -4 },
  mContent: { flexGrow: 1 },
  mTabsBar: { marginHorizontal: -spacing[5], marginTop: spacing[2] },
  mTitle: { color: palette.text, fontSize: 32, lineHeight: 36, fontWeight: "500", letterSpacing: -0.9, fontFamily: fontDisplay },
  /* A drill-down screen: the way back sits right under the top bar, so the header starts higher and the title is one step smaller. */
  mHeaderSub: { paddingTop: spacing[2] },
  mTitleSub: { fontSize: 28, lineHeight: 32, letterSpacing: -0.7 },
  back: { alignSelf: "flex-start", minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", marginLeft: -spacing[2], paddingHorizontal: spacing[2], borderRadius: radius.md, maxWidth: "100%" },
  /* React Native does not shrink a Text in a row by default: without these a long parent name runs off an iPhone screen instead of wrapping. */
  backInner: { flexDirection: "row", alignItems: "center", gap: spacing[2], minWidth: 0, flexShrink: 1 },
  backText: { color: palette.text, fontSize: 16, lineHeight: 20, fontWeight: "500", fontFamily, flexShrink: 1 },
  backDisabled: { opacity: 0.5 },
  stack: { flexGrow: 1, gap: spacing[8] },
  stackWide: { gap: spacing[10] },
  mSheet: { flexGrow: 1, paddingHorizontal: spacing[5], paddingTop: spacing[6], paddingBottom: spacing[12], gap: spacing[8] },
  title: { color: palette.text, fontSize: 40, lineHeight: 44, fontWeight: "600", letterSpacing: -1.4, fontFamily: fontDisplay },
  tabBar: { flexDirection: "row", backgroundColor: Platform.OS === "web" ? `${palette.surface}E6` : palette.surface, borderTopWidth: 1, borderTopColor: palette.border, ...(Platform.OS === "web" ? ({ backdropFilter: "saturate(180%) blur(20px)", WebkitBackdropFilter: "saturate(180%) blur(20px)" } as object) : null) },
  /* Five tabs of 44 do not fit under 220 px (a phone at 200 % of zoom): there each one takes its fifth, 39 px at 195, instead of pushing Profile out. From 220 px on it changes nothing. */
  tab: { flex: 1, minWidth: 0, minHeight: TAB_HEIGHT },
  /* Top-aligned (V41): a label on two lines grows downward, so every icon stays on one line across the bar. With one line it sits where it always did. */
  tabInner: { flexGrow: 1, alignItems: "center", justifyContent: "flex-start", gap: TAB_GAP, paddingTop: TAB_TOP, paddingHorizontal: 0 },
  tabDot: { width: 20, height: 2, borderRadius: 1, backgroundColor: "transparent" },
  tabDotActive: { backgroundColor: palette.primary },
  tabText: { color: palette.textMuted, fontSize: 12, lineHeight: 14, fontWeight: "500", fontFamily, textAlign: "center", paddingHorizontal: 2 },
  tabTextActive: { color: palette.text, fontWeight: "600" },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: palette.scrim },
  sheet: { backgroundColor: palette.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderColor: palette.border, padding: spacing[4], gap: spacing[1], maxHeight: "85%" },
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: palette.border, marginBottom: spacing[3] },
  sheetItem: { minHeight: 52, justifyContent: "center", paddingHorizontal: spacing[3], borderRadius: radius.md },
  sheetItemActive: { backgroundColor: palette.surfaceMuted },
  sheetText: { color: palette.text, fontSize: 16, fontWeight: "500", fontFamily },
  sheetTextActive: { color: palette.text, fontWeight: "600" },
  tabs: { flexDirection: "row", gap: spacing[3], paddingRight: spacing[4] },
  /* Narrow: no gap and an 8 px pad per tab, so three tabs fit at 375 px uncut; the row starts 8 px early so the first label lines up with the title. Spare width is shared out evenly. */
  mTabs: { flexDirection: "row", flexGrow: 1 },
  mTabsRow: { flexGrow: 1, paddingHorizontal: spacing[5] - spacing[2] },
  mSectionTab: { flexGrow: 1, alignItems: "center", paddingHorizontal: spacing[2] },
  themeRow: { flexDirection: "row", gap: spacing[1], padding: 3, borderRadius: radius.md, borderWidth: 1, borderColor: palette.border },
  themeOption: { flex: 1, minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignItems: "center", justifyContent: "center", paddingHorizontal: 2, borderRadius: radius.sm },
  themeOptionOn: { backgroundColor: palette.surfaceMuted },
  themeText: { color: palette.textMuted, fontSize: 12, fontWeight: "500", fontFamily },
  themeTextOn: { color: palette.text, fontWeight: "600" },
  sectionTab: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", paddingHorizontal: spacing[4], borderBottomWidth: 2, borderBottomColor: "transparent" },
  sectionTabActive: { borderBottomColor: palette.primary },
  sectionTabText: { color: palette.textMuted, fontSize: 15, fontWeight: "500", fontFamily },
  sectionTabTextActive: { color: palette.text, fontWeight: "600" }
});

const FADE_WIDTH = 24;
const EDGE_SLACK = 4;

/** Edge cue over a horizontal scroller: a solid strip on the canvas with a drawn chevron on the side that has more. Decorative, never takes touches, no gradient. */
function EdgeFade({ side, color }: { readonly side: "left" | "right"; readonly color: string }): ReactNode {
  const palette = useColors();
  return (
    <View aria-hidden pointerEvents="none" testID={`tabs-fade-${side}`} style={{ position: "absolute", top: 0, bottom: 0, width: FADE_WIDTH, [side]: 0, backgroundColor: color, alignItems: "center", justifyContent: "center" } as ViewStyle}>
      <View style={{ width: 7, height: 7, borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: palette.textMuted, transform: [{ rotate: side === "right" ? "45deg" : "-135deg" }] }} />
    </View>
  );
}

/**
 * The screens of the active destination as a tab list (`role=tablist`): 44 px targets, visible focus, horizontal scroll
 * on narrow screens, Left/Right/Home/End move the focus. Selecting a tab navigates to its route. When the list overflows,
 * a fade shows on the side that has more, and the active tab is brought into view.
 */
function SectionTabs({ tabs, current, onNavigate, inset, activeRef }: { readonly tabs: readonly NavTab[]; readonly current?: string; readonly onNavigate?: (href: string) => void; readonly inset: boolean; readonly activeRef: MutableRefObject<View | null> }): ReactNode {
  const s = useThemedStyles(createShellStyles);
  const palette = useColors();
  const tabRing = ring(palette.primary);
  const t = useT();
  const refs = useRef<(View | null)[]>([]);
  const scroller = useRef<ScrollView>(null);
  const spans = useRef<{ x: number; w: number }[]>([]);
  const [metrics, setMetrics] = useState({ x: 0, view: 0, content: 0 });
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.key === current));
  const ground = palette.canvas;
  const hidden = metrics.content - metrics.view; // px outside the viewport
  const moreLeft = metrics.x >= EDGE_SLACK;
  const moreRight = hidden - metrics.x >= EDGE_SLACK;
  const reveal = (): void => {
    const span = spans.current[activeIndex];
    if (!span || metrics.view === 0) return;
    const pad = FADE_WIDTH + 8;
    if (span.x < metrics.x + pad) scroller.current?.scrollTo({ x: Math.max(0, span.x - pad), animated: false });
    else if (span.x + span.w > metrics.x + metrics.view - pad) scroller.current?.scrollTo({ x: span.x + span.w - metrics.view + pad, animated: false });
  };
  // Only when the active tab or the width changes: scrolling by hand must not fight this.
  useEffect(reveal, [activeIndex, metrics.view, metrics.content]);
  const onKey = (event: { key: string; preventDefault: () => void }, index: number): void => {
    const last = tabs.length - 1;
    const next = event.key === "ArrowRight" ? (index === last ? 0 : index + 1) : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1) : event.key === "Home" ? 0 : event.key === "End" ? last : -1;
    if (next < 0) return;
    event.preventDefault();
    refs.current[next]?.focus();
  };
  return (
    <View>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(event) => { const x = event.nativeEvent.contentOffset.x; setMetrics((m) => (Math.abs(m.x - x) < 2 ? m : { ...m, x })); }}
        onLayout={(event: LayoutChangeEvent) => { const view = event.nativeEvent.layout.width; setMetrics((m) => (m.view === view ? m : { ...m, view })); }}
        onContentSizeChange={(content) => setMetrics((m) => (m.content === content ? m : { ...m, content }))}
        contentContainerStyle={inset ? s.mTabsRow : undefined}
      >
        <View role="tablist" aria-label={t("host.tabs.label")} style={inset ? s.mTabs : s.tabs}>
          {tabs.map((tab, index) => {
            const active = index === activeIndex;
            const box = [s.sectionTab, inset && s.mSectionTab, active && s.sectionTabActive];
            const text = [s.sectionTabText, active && s.sectionTabTextActive];
            return (
              <Pressable key={tab.key} ref={(node) => { refs.current[index] = node; if (active) activeRef.current = node; }} onLayout={(event) => { const { x, width } = event.nativeEvent.layout; spans.current[index] = { x, w: width }; }} role="tab" aria-selected={active} aria-current={active ? "page" : undefined} onPress={() => { requestTabFocus(tab.key); onNavigate?.(tab.href); }} {...({ onKeyDown: (event: { key: string; preventDefault: () => void }) => onKey(event, index) } as object)} style={[...box, tabRing]}>
                <Text numberOfLines={1} style={text}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {moreLeft ? <EdgeFade side="left" color={ground} /> : null}
      {moreRight ? <EdgeFade side="right" color={ground} /> : null}
    </View>
  );
}

/** Dark mode as one switch (the full System · Light · Dark choice, with its explanation, lives in Settings). */
function ThemeSwitch(): ReactNode {
  const t = useT();
  const { scheme, setPreference } = useThemePreference();
  return (
    <View style={{ paddingHorizontal: spacing[3] }}>
      <SwitchRow label={t("theme.darkMode")} value={scheme === "dark"} testID="theme-switch-dark" onChange={(on) => setPreference(on ? "dark" : "light")} />
    </View>
  );
}

function Sidebar({ nav, current, onNavigate }: { readonly nav: readonly NavItem[]; readonly current?: string; readonly onNavigate?: (href: string) => void }): ReactNode {
  const confirmSignOut = useConfirmSignOut();
  const s = useThemedStyles(createShellStyles);
  const t = useT();
  const auth = useAuth();
  const palette = useColors();
  const ringColor = ring(palette.primary);
  return (
    <View style={s.sidebar}>
      <View style={s.sidebarLogo}><Logo tone="auto" height={28} /></View>
      <ScrollView role="navigation" aria-label={t("host.nav.label")} style={s.sidebarList}>
        {nav.map((item) => {
          const active = isCurrentDestination(item, current);
          return (
            <Pressable key={item.key} role="link" aria-current={active ? "page" : undefined} onPress={() => onNavigate?.(item.href)} style={[s.sidebarItem, active && s.sidebarItemActive, ringColor]}>
              <NavIcon name={item.key} size={20} color={active ? palette.text : palette.textMuted} />
              <Text style={[s.sidebarText, active && s.sidebarTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {nav.some((item) => item.account) ? null : <View style={{ marginTop: spacing[2] }}><ThemeSwitch /></View>}
      {auth.state.status === "authenticated" && !(current && FOCUSED_FLOWS.includes(current)) ? (
        <Pressable role="button" accessibilityLabel={t("common.signOut")} onPress={() => confirmSignOut()} style={[s.signOut, ringColor]}>
          <NavIcon name="logout" size={20} color={palette.textMuted} />
          <Text style={s.sidebarText}>{t("common.signOut")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function MobileTopBar(): ReactNode {
  const s = useThemedStyles(createShellStyles);
  return <View style={s.topBar}><Logo tone="auto" height={24} /></View>;
}

/** Bottom bar and the "more" sheet. A separate component so a persistent frame keeps its state (the sheet open or not) while the content swaps. */
function MobileNav({ nav, current, onNavigate }: { readonly nav: readonly NavItem[]; readonly current?: string; readonly onNavigate?: (href: string) => void }): ReactNode {
  const confirmSignOut = useConfirmSignOut();
  const moreButton = useRef<View>(null);
  const s = useThemedStyles(createShellStyles);
  const sheetBottom = useSheetBottom();
  const palette = useColors();
  const tabRing = ring(palette.primary);
  const t = useT();
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const signedIn = auth.state.status === "authenticated";
  const split = barSplit(nav.length, signedIn);
  const overflow = split < nav.length;
  const tabs = nav.slice(0, split);
  const rest = nav.slice(split);
  const hiddenActive = rest.some((item) => isCurrentDestination(item, current));
  const go = (href: string): void => { setOpen(false); onNavigate?.(href); };
  const withAccount = accountBar(nav, current);
  if (withAccount) {
    const { account, accountActive } = withAccount;
    return (
      <View role="navigation" aria-label={t("host.nav.label")} style={s.tabBar}>
        {[...withAccount.tabs, account].map((item) => {
          const active = item === account ? accountActive : isCurrentDestination(item, current);
          return (
            <PressFeedback key={item.key} accessibilityRole="link" aria-current={active ? "page" : undefined} onPress={() => go(item.href)} style={[s.tab, tabRing]} testID={item === account ? "tab-account" : undefined}>
              <View style={s.tabInner}>
                <View style={[s.tabDot, active && s.tabDotActive]} />
                <NavIcon name={item.key} size={22} color={active ? palette.text : palette.textMuted} />
                <Text numberOfLines={2} maxFontSizeMultiplier={TAB_TEXT_MAX_SCALE} style={[s.tabText, active && s.tabTextActive]}>{item.label}</Text>
              </View>
            </PressFeedback>
          );
        })}
      </View>
    );
  }
  return (
    <>
      {nav.length ? (
        <View role="navigation" aria-label={t("host.nav.label")} style={s.tabBar}>
          {tabs.map((item) => {
            const active = isCurrentDestination(item, current);
            return (
              <PressFeedback key={item.key} accessibilityRole="link" aria-current={active ? "page" : undefined} onPress={() => go(item.href)} style={[s.tab, tabRing]}>
                <View style={s.tabInner}>
                  <View style={[s.tabDot, active && s.tabDotActive]} />
                  <NavIcon name={item.key} size={22} color={active ? palette.text : palette.textMuted} />
                  <Text numberOfLines={2} maxFontSizeMultiplier={TAB_TEXT_MAX_SCALE} style={[s.tabText, active && s.tabTextActive]}>{item.label}</Text>
                </View>
              </PressFeedback>
            );
          })}
          {overflow || signedIn ? (
            <PressFeedback ref={moreButton} accessibilityRole="button" aria-current={hiddenActive ? "true" : undefined} aria-expanded={open} accessibilityLabel={t("common.more")} onPress={() => setOpen(true)} style={[s.tab, tabRing]}>
              <View style={s.tabInner}>
                <View style={[s.tabDot, hiddenActive && s.tabDotActive]} />
                <NavIcon name="more" size={22} color={hiddenActive ? palette.text : palette.textMuted} />
                <Text numberOfLines={2} maxFontSizeMultiplier={TAB_TEXT_MAX_SCALE} style={[s.tabText, hiddenActive && s.tabTextActive]}>{t("common.more")}</Text>
              </View>
            </PressFeedback>
          ) : null}
        </View>
      ) : null}
      <Modal visible={open} accessibilityLabel={t("common.more")} transparent animationType={overlayAnimation("slide")} onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityLabel={t("common.close")} style={s.overlay} onPress={() => setOpen(false)}>
          <OverlayEnter from="down"><Pressable accessibilityViewIsModal style={[s.sheet, { paddingBottom: sheetBottom }]} onPress={(event) => event.stopPropagation()}>
            <View style={s.grabber} />
            <ScrollView>
              {rest.map((item) => {
                const active = isCurrentDestination(item, current);
                return (
                  <Pressable key={item.key} role="link" aria-current={active ? "page" : undefined} onPress={() => go(item.href)} style={[s.sheetItem, active && s.sheetItemActive]}>
                    <Text style={[s.sheetText, active && s.sheetTextActive]}>{item.label}</Text>
                  </Pressable>
                );
              })}
              <View style={{ paddingHorizontal: spacing[3], paddingVertical: spacing[2] }}><ThemeSwitch /></View>
              {signedIn ? (
                <Pressable role="button" accessibilityLabel={t("common.signOut")} onPress={() => { setOpen(false); confirmSignOut(() => moreButton.current?.focus()); }} style={s.sheetItem}>
                  <Text style={s.sheetText}>{t("common.signOut")}</Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </Pressable></OverlayEnter>
        </Pressable>
      </Modal>
    </>
  );
}

/** Screens that are a focused flow: the top bar shows the logo only, so «Cerrar sesión» never sits in the middle of the steps. */
export const FOCUSED_FLOWS: readonly string[] = ["onboarding"];

/**
 * Screens without sections (onboarding, access denied, account screens): the logo and sign-out, nothing else. In a focused flow
 * (`FOCUSED_FLOWS`) only the logo: the flow offers its own way out where it does not interrupt (the first step of onboarding).
 */
function BareTopBar({ current }: { readonly current: string | undefined }): ReactNode {
  const confirmSignOut = useConfirmSignOut();
  const s = useThemedStyles(createShellStyles);
  const palette = useColors();
  const t = useT();
  const auth = useAuth();
  return (
    <View style={s.topBar}>
      <Logo tone="auto" height={24} />
      {auth.state.status === "authenticated" && !(current && FOCUSED_FLOWS.includes(current)) ? (
        <Pressable role="button" accessibilityLabel={t("common.signOut")} onPress={() => confirmSignOut()} style={[{ minHeight: MIN_TOUCH, justifyContent: "center" }, ring(palette.primary)]}>
          <Text style={s.sidebarText}>{t("common.signOut")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * What the persistent frame draws: the destinations and which one is current. A screen reports them (`Screen` does it in a layout
 * effect, before paint) and the frame, mounted once in the group layout, redraws only its highlight: the sidebar, the top bar and
 * the bottom bar never unmount while the person moves between screens. `onNavigate` is kept as "the latest one" so a screen that
 * builds a new callback every render does not republish.
 */
export class ShellStore {
  private state: { readonly nav: readonly NavItem[]; readonly current: string | undefined; readonly drill: boolean } = { nav: [], current: undefined, drill: false };
  private signature = "";
  private latest: ((href: string) => void) | undefined;
  private readonly listeners = new Set<() => void>();
  /** Counts publishes that changed what the frame draws (the tests assert that a tab change republishes without remounting). */
  publishes = 0;
  readonly subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  readonly snapshot = (): typeof this.state => this.state;
  readonly navigate = (href: string): void => { this.latest?.(href); };
  /** `drill`: the screen in front is a drill-down (it has a way back), so a short phone hides the bottom bar for it (V42). */
  publish(nav: readonly NavItem[], current: string | undefined, onNavigate: ((href: string) => void) | undefined, drill = false): void {
    this.latest = onNavigate;
    // Everything the frame draws, tabs' labels and addresses included: `NavItem` is plain data.
    const signature = JSON.stringify([current ?? null, nav, drill]);
    if (signature === this.signature) return;
    this.signature = signature;
    this.state = { nav, current, drill };
    this.publishes += 1;
    this.listeners.forEach((listener) => listener());
  }
}

/**
 * Reports what a screen draws to the frame, but only while that screen is the focused one. The `Stack` keeps earlier screens mounted
 * (and they re-render on their own queries), so an unfocused screen must never overwrite the highlight of the one in front. Runs in a
 * layout effect: the highlight is right in the first frame.
 */
function ShellPublisher({ store, focused, nav, current, onNavigate, drill }: { readonly store: ShellStore; readonly focused: boolean; readonly nav: readonly NavItem[]; readonly current: string | undefined; readonly onNavigate: ((href: string) => void) | undefined; readonly drill: boolean }): null {
  useLayoutEffect(() => { if (focused) store.publish(nav, current, onNavigate, drill); });
  return null;
}

const ShellFrameContext = createContext<ShellStore | null>(null);
/** The store of the persistent frame this screen sits in, or `null` when it draws its own (guest and account screens, tests). */
export const useShellStore = (): ShellStore | null => useContext(ShellFrameContext);

/**
 * The menus around a content slot, one tree for every case: the slot is always the second child of the root, so a screen that
 * has no menu (onboarding), a resize across the breakpoint or a new menu never remounts what is inside it (the `Stack`, or the
 * screen with what the person typed).
 */
function ShellChrome({ nav, current, onNavigate, drill, testID, children }: PropsWithChildren<{ readonly nav: readonly NavItem[]; readonly current: string | undefined; readonly onNavigate: ((href: string) => void) | undefined; readonly drill: boolean; readonly testID?: string }>): ReactNode {
  const s = useThemedStyles(createShellStyles);
  const { width, height } = useWindowDimensions();
  const hasNav = nav.length > 0;
  const wide = width >= WIDE;
  // A short phone (SE, 8): the logo bar and, on a drill-down, the bottom bar give their room to the form (V42). Sign-out never hides (BareTopBar).
  // A height of 0 is an unknown window (a first static render, a test without layout), never a short one.
  const short = !wide && Boolean(height) && height < SHORT_WINDOW;
  const chrome = !hasNav ? <BareTopBar current={current} /> : wide ? <Sidebar nav={nav} current={current} onNavigate={onNavigate} /> : short ? null : <MobileTopBar />;
  return (
    <View style={[s.root, hasNav && wide && s.rootWide]} testID={testID}>
      {chrome}
      <View style={s.scroll}><ConnectionNotice />{children}</View>
      {hasNav && !wide && !(short && drill) ? <MobileNav nav={nav} current={current} onNavigate={onNavigate} /> : null}
    </View>
  );
}

/**
 * The frame of every signed-in area, mounted once by the group layout (`(host)`, `(provider)`, `(admin)`) around the `Stack`.
 * Moving between screens swaps only the content area: the nav keeps its state, scroll position of the menu and focus, and
 * nothing blanks while the next screen loads. Wide: sidebar beside the content. Narrow: top bar, content, bottom bar.
 */
export function PersistentShell({ store, children }: PropsWithChildren<{ readonly store?: ShellStore }>): ReactNode {
  const [own] = useState(() => store ?? new ShellStore());
  const { nav, current, drill } = useSyncExternalStore(own.subscribe, own.snapshot, own.snapshot);
  return (
    <ShellChrome nav={nav} current={current} onNavigate={own.navigate} drill={drill} testID="persistent-shell">
      <ShellFrameContext.Provider value={own}>{children}</ShellFrameContext.Provider>
    </ShellChrome>
  );
}

interface ScreenActionsSlot { readonly inHeader: boolean; readonly publish: (actions: ReactNode, status: ReactNode) => void }
const ScreenActionsContext = createContext<ScreenActionsSlot | null>(null);

/**
 * The way back of a drill-down screen (a form, a detail, an account page, a guest page). The ONE shape every surface uses (host, portal,
 * account, guest): `label` is the short name of the screen it returns to («Quién viene», «Perfil»), `accessibilityLabel` is required and
 * says it in full for a screen reader («Volver a la lista»), so VoiceOver never announces a bare place name as one more link.
 */
export interface ScreenBack { readonly label: string; readonly accessibilityLabel: string; readonly onPress: () => void; /** Defaults to `screen-back`. */ readonly testID?: string; /** While a request that leaving would orphan is in flight (creating a draft). */ readonly disabled?: boolean }

/** Compared without case or accents: «Quién viene» is inside «Volver a quien viene». */
const fold = (text: string): string => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();

/**
 * The name a screen reader says for the way back (V4-c, WCAG 2.5.3 «Label in Name»): it starts with the words on screen, so a person who
 * says «Quién viene» to Voice Control reaches it. The fuller `accessibilityLabel` follows («Quién viene, volver a la lista»); when it already
 * holds the visible words it is said as is.
 */
export function backName(back: Pick<ScreenBack, "label" | "accessibilityLabel">): string {
  const label = back.label.trim();
  const full = back.accessibilityLabel.trim();
  if (!label) return full;
  if (!full || fold(full).includes(fold(label))) return full || label;
  return `${label}, ${full.charAt(0).toLocaleLowerCase()}${full.slice(1)}`;
}

/**
 * The standard back control: a drawn chevron and the parent's name, at the left above the title. 44 pt tall and at least 44 pt wide,
 * with the focus ring of the app. A long name wraps to a second line and only then ends in «…» (the row and the text shrink, so on a
 * phone it never runs off the screen). `Screen` draws it from its `back` prop and `GuestFrame` from its own: never build another one.
 */
export function BackRow({ back }: { readonly back: ScreenBack }): ReactNode {
  const s = useThemedStyles(createShellStyles);
  const palette = useColors();
  const disabled = back.disabled ?? false;
  return (
    <PressFeedback accessibilityRole="link" accessibilityLabel={backName(back)} accessibilityState={{ disabled }} aria-disabled={disabled} disabled={disabled} onPress={back.onPress} testID={back.testID ?? "screen-back"} style={[s.back, disabled && s.backDisabled, ring(palette.primary)]}>
      <View style={s.backInner}>
        <NavIcon name="back" size={20} color={palette.text} />
        <Text numberOfLines={2} style={s.backText}>{back.label}</Text>
      </View>
    </PressFeedback>
  );
}

/**
 * The primary action of a form that lives below `Screen` (the form owns the state the buttons need, so it cannot be passed as `actions`).
 * From `ACTIONS_IN_HEADER` the buttons are published to the enclosing `Screen` and drawn in its header (nothing is drawn where this sits);
 * below it they are the `StickyActions` bar (fixed at the bottom edge, as everywhere). Outside a `Screen` it is the plain bar.
 */
/**
 * Whether the enclosing `Screen` draws `ScreenActions` in its header (from `ACTIONS_IN_HEADER`) or in the fixed bar below. A form that places
 * a secondary button by that answer (V63: «Atrás» beside the primary action in the header, in the flow of the step on a phone) reads it here,
 * never from its own copy of the width. Outside a `Screen` the actions are the plain bar, so it is `false`.
 */
export function useScreenActionsInHeader(): boolean {
  return useContext(ScreenActionsContext)?.inHeader ?? false;
}

/** At most this part of the window: with very large text a long message would push the button (and its own end) out of reach. */
const STATUS_MAX_SHARE = 0.4;
/** What came of the action, inside the fixed bar: it scrolls on its own when it does not fit. */
function BarStatus({ children }: PropsWithChildren): ReactNode {
  const { height } = useWindowDimensions();
  const max = Math.round(height * STATUS_MAX_SHARE);
  const [overflows, setOverflows] = useState(false);
  return <ScrollView style={{ maxHeight: max, flexGrow: 0 }} onContentSizeChange={(_width, content) => setOverflows(content > max)} {...(overflows ? { tabIndex: 0 as const } : {})} testID="bar-status">{children}</ScrollView>;
}

export function ScreenActions({ children, label, summary, status, ground, testID }: PropsWithChildren<{ readonly label: string; readonly summary?: ReactNode; /** What came of the action (it could not be saved, it was saved): stays beside the button, in the bar or in the header, wherever the page is scrolled. */ readonly status?: ReactNode; readonly ground?: "canvas" | "surface"; readonly testID?: string }>): ReactNode {
  const slot = useContext(ScreenActionsContext);
  const inHeader = slot?.inHeader ?? false;
  // Every render republishes (like the dock does), so busy/disabled never lag behind the form.
  useLayoutEffect(() => { if (slot && inHeader) slot.publish(children, status ?? null); });
  // Withdraw only on unmount: a width change replaces `slot`, and a cleanup keyed on it would run after the new publish and erase it.
  const latest = useRef(slot);
  latest.current = slot;
  useEffect(() => () => { latest.current?.publish(null, null); }, []);
  if (inHeader) return null;
  const above = status || summary ? <>{status ? <BarStatus>{status}</BarStatus> : null}{summary}</> : null;
  return <StickyActions label={label} {...(testID ? { testID } : {})} {...(above ? { summary: above } : {})} {...(ground ? { ground } : {})}>{children}</StickyActions>;
}

/**
 * `intro` is the optional warm line under the title (`PageIntro`). The tab bar of the active destination appears
 * under the title when `nav` has one with two or more tabs; a screen never builds its own.
 * `actions` is the screen's single primary action (one button) and `menu` its secondary actions (`OverflowMenu`).
 * From 960 px (`ACTIONS_IN_HEADER`, a wide tablet or desktop, on every platform) both sit at the right of the header, aligned with the title (`menu` then `actions`). Below 960 px
 * `menu` stays at the top right and `actions` moves to a `StickyActions` bar fixed at the bottom edge (docked under the scroll area on native, sticky on web).
 * A form that keeps its own state states its primary action with `ScreenActions` instead of `StickyActions`: it lands in the header from 960 px and in the bar below it.
 * `status` is the one line that says where the work stands (see the prop).
 * `art` is the screen's one drawing, at the right of the title (C2, docs/design/identidad-visual.md §8); it gives way to any other
 * illustration on the page (an empty state, an error), so a screen never shows two.
 */
export function Screen({ title, intro, back, context, nav, current, onNavigate, actions, menu, status: ownStatus, art, animate = true, children }: PropsWithChildren<{ readonly title: string; /** What the screen is about, above the title (the host's celebration switcher): part of the header on every width. */ readonly context?: ReactNode; /** The screen's one decorative drawing, beside the title. */ readonly art?: IllustrationName | undefined; readonly intro?: string; /** A drill-down screen: the standard way back above the title. The destination's section tabs stay where it has them, so the person still sees where they are. */ readonly back?: ScreenBack; readonly nav?: readonly NavItem[]; readonly current?: string; readonly onNavigate?: (href: string) => void; readonly actions?: ReactNode; readonly menu?: ReactNode; /** What came of the screen's action or where the work stands ("unsaved changes", "saved", why it could not be saved). Always in view: in the bar fixed at the bottom below 960 px (alone when the screen has no action there) and in the fixed header from 960 px. */ readonly status?: ReactNode; readonly animate?: boolean }>): ReactNode {
  const t = useT();
  const s = useThemedStyles(createShellStyles);
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const items = nav ?? [];
  const shell = useShellStore();
  const destination = items.find((item) => isCurrentDestination(item, current));
  const { focused, route } = useScreenFocused();
  const headingRef = useRef<Text>(null);
  const activeTabRef = useRef<View>(null);
  useScreenArrival(focused, route, title, current, wide, { heading: headingRef, tab: activeTabRef });
  const publisher = shell ? <ShellPublisher store={shell} focused={focused} nav={items} current={current} onNavigate={onNavigate} drill={Boolean(back)} /> : null;
  const sectionTabs = destination?.tabs;
  // A change of destination fades in with a short rise, sibling tabs only fade; scroll returns to the top (docs/design/motion.md). Focus is
  // decided above, by the navigator's focus: this transition only sees mounts, and going back mounts nothing.
  const actionsInHeader = width >= ACTIONS_IN_HEADER;
  const [formActions, setFormActions] = useState<ReactNode>(null);
  const [formStatus, setFormStatus] = useState<ReactNode>(null);
  const slot = useMemo<ScreenActionsSlot>(() => ({ inHeader: actionsInHeader, publish: (next, result) => { setFormActions(next); setFormStatus(result); } }), [actionsInHeader]);
  const status = formStatus ?? ownStatus;
  // The transition wraps the children in its own box, so the column's gap would stop at it: the stack re-applies it, and a screen's blocks (a notice, then a card) never touch.
  const stack = <View testID="screen-stack" style={[s.stack, wide && s.stackWide]}>{children}</View>;
  const content = animate ? <ScreenTransition routeKey={current ?? title} groupKey={destination?.key} focusHeading={false}>{stack}</ScreenTransition> : stack;
  const headerActions = menu || ((actions || formActions) && actionsInHeader) ? <View style={s.headActions}>{menu}{actionsInHeader ? (formActions ?? actions) : null}</View> : null;
  const stickyActions = (actions || status) && !actionsInHeader ? <StickyActions label={t("common.actions")} testID="screen-sticky-actions" priority={0} {...(status ? { summary: <BarStatus>{status}</BarStatus> } : {})}>{actions}</StickyActions> : null;
  const tabs = sectionTabs && sectionTabs.length > 1 ? sectionTabs : undefined;
  const heading = <Text ref={headingRef} accessibilityRole="header" aria-level={1} style={wide ? s.title : [s.mTitle, back && s.mTitleSub]}>{title}</Text>;
  // The intro runs the full width under the title row: beside the menu button it wrapped into a narrow column on a phone.
  const headRow = (
    <>
      {back ? <BackRow back={back} /> : null}
      {context ? <View style={s.headContext}>{context}</View> : null}
      <View style={s.headRow}>
        <View style={s.headText}>{heading}</View>
        {art ? <ScreenArt name={art} /> : null}
        {headerActions}
      </View>
      {intro ? <PageIntro>{intro}</PageIntro> : null}
    </>
  );
  const sectionTabBar = tabs ? <View style={wide ? s.bandTabs : s.mTabsBar}><SectionTabs tabs={tabs} current={current} onNavigate={onNavigate} inset={!wide} activeRef={activeTabRef} /></View> : null;
  // One tree for both widths: the header moves from the scrolling page (narrow) to a fixed band (wide), and the content keeps its
  // place, so crossing the breakpoint never remounts it (what the person typed, its scroll and focus stay).
  // On a phone the action is fixed at the bottom (MV-D1): the dock draws the `StickyActions` bar under the scroll area, so the
  // scroll never wraps the bar and the content ends above it. The dock is always in the tree (a transparent pass-through on web and
  // when no bar is published, as from 768 px), so crossing the breakpoint keeps the same nodes and never remounts the content.
  const main = (
    <View style={s.scroll}>
      {wide ? <View style={s.band}><View style={s.bandInner}>{headRow}{/* The band stays while the page scrolls, and so does what came of its button. */}{status ? <View testID="screen-status">{status}</View> : null}</View>{sectionTabBar}</View> : null}
      <ActionDock inset={spacing[5]}>
        {/* iOS: the content insets follow the keyboard, so the focused field (a form at the end of a screen, «Pedir cotización») scrolls above it instead of under it. */}
        <ScrollView role="main" tabIndex={0} onScroll={scrollTick} scrollEventThrottle={64} style={s.scroll} contentContainerStyle={wide ? [s.content, s.contentWide] : s.mContent} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
          {wide ? null : <View style={[s.mHeader, back && s.mHeaderSub]}>{headRow}{sectionTabBar}</View>}
          <View style={wide ? undefined : s.mSheet}>{content}{stickyActions}</View>
        </ScrollView>
      </ActionDock>
    </View>
  );
  const framed = <ArtScope><ScreenActionsContext.Provider value={slot}>{main}</ScreenActionsContext.Provider></ArtScope>;
  if (shell) return <>{publisher}{framed}</>;
  return <ShellChrome nav={items} current={current} onNavigate={onNavigate} drill={Boolean(back)}>{framed}</ShellChrome>;
}
