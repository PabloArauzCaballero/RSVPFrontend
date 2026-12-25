import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { Button, Illustration, Logo, MOTION, tracking, useReducedMotion, useThemedStyles, type IllustrationName, type Palette } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { markWelcomeSeen, WELCOME_SLIDES } from "./welcome-state";

/** The column never stretches: on a wide window the pages keep a phone-like measure, centred on the canvas. */
const MAX_COLUMN = 560;
/** Below this window height (a 360 × 640 phone, a landscape tablet) the drawing and the title step down a size, so each page fits. */
const COMPACT_HEIGHT = 720;
const LAST = WELCOME_SLIDES.length - 1;

/** Web: a scrolling area is a tab stop with a name (WCAG 2.1.1; axe `scrollable-region-focusable`). A phone scrolls it with the finger or the screen reader. */
const PAGER_FOCUS = Platform.OS === "web" ? { tabIndex: 0 as const, role: "region" as const } : {};

export type WelcomeExit = "register" | "login";

export interface WelcomeScreenProps {
  /** «Saltar» and «Ya tengo cuenta» ask for `login`; «Crear mi cuenta» for `register`. The route replaces itself, so Back never returns here. */
  readonly onFinish: (to: WelcomeExit) => void;
}

/**
 * M5 · the welcome a person sees the first time they open the app without a session: five pages, one idea each, with a large
 * drawing of DOne's own set. Swipe (the native pager), the dots, «Siguiente» and «Saltar»; the last page offers «Crear mi cuenta»
 * and «Ya tengo cuenta». It marks itself seen as soon as it opens (`welcome-state.ts`).
 *
 * Motion (rsvp-motion-design): while the pages move, each drawing lags a few px behind its page and settles at full size
 * (`MOTION.pageShift`, `MOTION.pageScale`), driven by the scroll position on the UI thread, so it follows the finger at the
 * display's rate. Only transforms move, and the resting value is the identity: if an animation never ran, every page would still
 * be fully visible and in place. With Reduce Motion nothing moves besides the pages themselves, and the buttons jump instead of scrolling.
 */
export function WelcomeScreen({ onFinish }: WelcomeScreenProps): ReactNode {
  const t = useT();
  const styles = useThemedStyles(createStyles);
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const pageWidth = Math.max(1, Math.min(width, MAX_COLUMN));
  const compact = height < COMPACT_HEIGHT;
  const art = Math.round(Math.max(120, Math.min(pageWidth - spacing[16], height * (compact ? 0.26 : 0.34), 288)));
  const [page, setPage] = useState(0);
  const pageRef = useRef(page);
  pageRef.current = page;
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const announced = useRef(false);
  // A page taller than its room (very large text) scrolls by itself, so on the web it must be reachable with the keyboard too (AN-15).
  const sizes = useRef<Record<number, { readonly room?: number; readonly content?: number }>>({});
  const [tall, setTall] = useState<Readonly<Record<number, boolean>>>({});
  const measure = (index: number, part: { readonly room?: number; readonly content?: number }): void => {
    const size = { ...sizes.current[index], ...part };
    sizes.current[index] = size;
    const over = (size.content ?? 0) > (size.room ?? Infinity) + 1;
    setTall((current) => (Boolean(current[index]) === over ? current : { ...current, [index]: over }));
  };

  useEffect(() => { void markWelcomeSeen(); }, []);

  const onScroll = useAnimatedScrollHandler((event) => { scrollX.value = event.contentOffset.x; });
  useAnimatedReaction(
    () => Math.round(scrollX.value / pageWidth),
    (current, previous) => { if (previous !== null && current !== previous) runOnJS(setPage)(Math.max(0, Math.min(LAST, current))); },
    [pageWidth]
  );

  const goTo = useCallback((next: number) => {
    const target = Math.max(0, Math.min(LAST, next));
    setPage(target);
    scroller.current?.scrollTo({ x: target * pageWidth, y: 0, animated: !reduced });
  }, [pageWidth, reduced, scroller]);

  // A resized window (web) or a rotated phone keeps the page that was on screen.
  useEffect(() => { scroller.current?.scrollTo({ x: pageRef.current * pageWidth, y: 0, animated: false }); }, [pageWidth, scroller]);

  const pageOf = t("welcome.pageOf", { current: page + 1, total: WELCOME_SLIDES.length });
  useEffect(() => {
    if (!announced.current) { announced.current = true; return; }
    try { AccessibilityInfo?.announceForAccessibility?.(pageOf); } catch { /* no screen reader bridge (web, tests) */ }
  }, [pageOf]);

  // Web: the arrow keys turn the pages, as the dots promise.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return undefined;
    const onKey = (event: KeyboardEvent): void => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (step === 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      // With the focus on the pages, the browser would also scroll them a few px on its own and leave one between two.
      event.preventDefault();
      goTo(page + step);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [goTo, page]);

  const last = page === LAST;
  return (
    <View style={styles.root} role="main" accessibilityLabel={t("welcome.label")} testID="welcome">
      <View style={[styles.column, { width: pageWidth }]}>
        <View style={styles.top}>
          <Logo height={24} />
          {last ? null : (
            <Pressable accessibilityRole="button" accessibilityLabel={t("welcome.skipLabel")} onPress={() => onFinish("login")} style={styles.skip} testID="welcome-skip">
              <Text style={styles.skipText}>{t("welcome.skip")}</Text>
            </Pressable>
          )}
        </View>

        <Animated.ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={styles.pager}
          testID="welcome-pager"
          {...PAGER_FOCUS}
          accessibilityLabel={t("welcome.label")}
        >
          {WELCOME_SLIDES.map((slide, index) => {
            const hidden = index !== page;
            return (
              <View
                key={slide.id}
                style={[styles.pageFrame, { width: pageWidth }]}
                testID={`welcome-page-${slide.id}`}
                accessibilityElementsHidden={hidden}
                importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
                aria-hidden={hidden || undefined}
              >
                {/* A page scrolls on its own only when it must (very large text): nothing is ever cut off. */}
                <ScrollView {...(tall[index] && !hidden ? PAGER_FOCUS : {})} {...(tall[index] && !hidden ? { accessibilityLabel: t(`welcome.slides.${slide.id}.title`) } : {})} onLayout={(event) => measure(index, { room: event.nativeEvent.layout.height })} onContentSizeChange={(_width, content) => measure(index, { content })} style={styles.pageScroll} contentContainerStyle={[styles.page, compact ? styles.pageCompact : null]} showsVerticalScrollIndicator={false}>
                  <PageArt index={index} name={slide.illustration} size={art} pageWidth={pageWidth} scrollX={scrollX} still={reduced} />
                  <View style={styles.copy}>
                    <Text role="heading" aria-level={1} accessibilityRole="header" style={[styles.title, compact ? styles.titleCompact : null]}>{t(`welcome.slides.${slide.id}.title`)}</Text>
                    <Text style={styles.body}>{t(`welcome.slides.${slide.id}.body`)}</Text>
                  </View>
                </ScrollView>
              </View>
            );
          })}
        </Animated.ScrollView>

        <View style={styles.dots} accessible accessibilityRole="text" accessibilityLabel={pageOf} testID="welcome-dots">
          {WELCOME_SLIDES.map((slide, index) => <View key={slide.id} style={[styles.dot, index === page ? styles.dotOn : null]} />)}
          {/* Web: a polite live region repeats the position after each change (native announces it above). */}
          <Text aria-live="polite" role="status" style={styles.hidden}>{pageOf}</Text>
        </View>

        <View style={styles.actions}>
          {last ? (
            <>
              <Button block icon="arrow" onPress={() => onFinish("register")} testID="welcome-register">{t("welcome.register")}</Button>
              <Button block variant="secondary" onPress={() => onFinish("login")} testID="welcome-sign-in">{t("welcome.signIn")}</Button>
            </>
          ) : (
            <>
              <Button block icon="arrow" onPress={() => goTo(page + 1)} testID="welcome-next">{t("welcome.next")}</Button>
              {/* Keeps the height of the last page's second button, so the pages above never jump. */}
              <View style={styles.reserve} />
            </>
          )}
        </View>
      </View>
    </View>
  );
}

interface PageArtProps { readonly index: number; readonly name: IllustrationName; readonly size: number; readonly pageWidth: number; readonly scrollX: SharedValue<number>; readonly still: boolean }

/** The drawing of a page. Moving: it lags behind the swipe and grows to full size as its page settles. Still (Reduce Motion): a plain view. */
function PageArt({ index, name, size, pageWidth, scrollX, still }: PageArtProps): ReactNode {
  const moving = useAnimatedStyle(() => {
    const range = [(index - 1) * pageWidth, index * pageWidth, (index + 1) * pageWidth];
    return {
      transform: [
        { translateX: interpolate(scrollX.value, range, [MOTION.pageShift, 0, -MOTION.pageShift], Extrapolation.CLAMP) },
        { scale: interpolate(scrollX.value, range, [MOTION.pageScale, 1, MOTION.pageScale], Extrapolation.CLAMP) }
      ]
    };
  }, [index, pageWidth]);
  const art = <Illustration name={name} size={size} />;
  return still
    ? <View testID={`welcome-art-${index}-still`}>{art}</View>
    : <Animated.View testID={`welcome-art-${index}-moving`} style={moving}>{art}</Animated.View>;
}

function createStyles(palette: Palette) {
  return {
    root: { flex: 1, backgroundColor: palette.canvas, alignItems: "center" },
    column: { flex: 1, maxWidth: MAX_COLUMN, paddingTop: spacing[2], paddingBottom: spacing[4] },
    top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 56, paddingHorizontal: spacing[6] },
    skip: { minHeight: 44, minWidth: 44, paddingHorizontal: spacing[3], marginRight: -spacing[3], alignItems: "center", justifyContent: "center", borderRadius: radius.control },
    skipText: { color: palette.textMuted, fontSize: 15, lineHeight: 20, fontWeight: "500" },
    pager: { flex: 1 },
    page: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: spacing[8], paddingHorizontal: spacing[6], paddingVertical: spacing[4] },
    pageFrame: { flexGrow: 1, alignSelf: "stretch" },
    pageScroll: { flex: 1 },
    pageCompact: { gap: spacing[5], paddingVertical: spacing[2] },
    copy: { alignItems: "center", gap: spacing[3], maxWidth: 420 },
    title: { color: palette.text, fontSize: typography.fontSize["2xl"], lineHeight: typography.lineHeight["2xl"], fontWeight: "600", letterSpacing: tracking(typography.fontSize["2xl"], -0.02), textAlign: "center" },
    titleCompact: { fontSize: typography.fontSize.xl, lineHeight: typography.lineHeight.xl, letterSpacing: tracking(typography.fontSize.xl, -0.02) },
    body: { color: palette.textMuted, fontSize: typography.fontSize.base, lineHeight: typography.lineHeight.base, textAlign: "center" },
    dots: { flexDirection: "row", alignSelf: "center", alignItems: "center", gap: spacing[2], minHeight: 32, paddingHorizontal: spacing[3] },
    dot: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: palette.fieldBorder },
    dotOn: { width: 24, backgroundColor: palette.text },
    hidden: { position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 },
    actions: { gap: spacing[3], paddingHorizontal: spacing[6], paddingTop: spacing[4] },
    reserve: { minHeight: 44 }
  } as const;
}
