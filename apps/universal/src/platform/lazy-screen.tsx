import { lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";
import { View } from "react-native";
import { usePathname } from "expo-router";
import { isOrganizer } from "@rsvp/auth";
import { spacing } from "@rsvp/design-tokens";
import { adminNav } from "../admin/routes";
import { hostNav } from "../host/routes";
import { Screen } from "../host/shell";
import { portalNav } from "../provider/routes";
import { LoadingContent } from "./loading-content";
import { loadingProfile } from "./loading-profiles";
import { useClaims, useT } from "./providers";
import { useHostRoute } from "./route";
import { useActiveCelebration } from "../host/active-celebration";
import { ScreenFocusGate } from "./screen-focus";

/**
 * Code splitting by zone (M13). A route file of a zone that most visitors never open (administration, provider portal)
 * loads its screen with `lazyScreen(loadZone, (zone) => zone.Screen)`, where `loadZone` is `() => import("…/zone-screens")`.
 * Metro emits one web chunk per `import()` target, so every route of the zone shares one chunk that is fetched the first
 * time one of them opens; the rest of the app never downloads it. On native the import resolves from the same binary.
 *
 * A failed download (offline, a deploy replaced the chunk) rejects; the route's `ErrorBoundary` shows it with a retry,
 * and the next render asks for the chunk again instead of replaying the cached failure of `React.lazy`.
 */
export function lazyScreen<TZone, TProps extends object>(load: () => Promise<TZone>, pick: (zone: TZone) => ComponentType<TProps>): ComponentType<TProps> {
  const create = (): LazyExoticComponent<ComponentType<TProps>> =>
    lazy(() => load().then((zone) => ({ default: pick(zone) }), (error: unknown) => { current = create(); throw error; }));
  let current = create();
  function LazyScreen(props: TProps): ReactNode {
    const Screen = current;
    return <ScreenFocusGate><Suspense fallback={<ScreenLoading />}><Screen {...props} /></Suspense></ScreenFocusGate>;
  }
  return LazyScreen;
}

/**
 * The same title, navigation and content column as the route, without mounting a screen or requesting its data.
 * `aria-busy` for the whole wait: the placeholder only shows after `MOTION.loadingDelayMs` (no flash on a fast load), and until then the
 * column was empty with nothing saying it was loading, to a screen reader or to the visual gate, which took that blank as the screen (V96).
 */
function ScreenLoading(): ReactNode {
  const t = useT();
  const profile = loadingProfile(usePathname());
  // The loading frame never writes an address (it does not know whether its route borrows the active celebration); its menu does use it.
  const { celebrationId: fromAddress, onNavigate } = useHostRoute({ activeFallback: false });
  const active = useActiveCelebration();
  const celebrationId = fromAddress ?? active.celebrationId;
  const { roles } = useClaims();
  if (!profile) return <View aria-busy style={{ padding: spacing[6] }} testID="screen-loading"><LoadingContent kind="list" /></View>;
  const nav = profile.area === "host" ? hostNav(t, celebrationId)
    : profile.area === "admin" ? adminNav(t)
    // The same menu the screen will publish (an organizer's has «Eventos de mis clientes»), so the frame does not redraw when it lands.
    : profile.area === "portal" ? portalNav(t, { organizer: isOrganizer(roles) }) : [];
  return (
    <View aria-busy style={{ flex: 1 }} testID="screen-loading">
      <Screen title={t(profile.title)} {...(profile.intro ? { intro: t(profile.intro) } : {})} nav={nav} current={profile.current} onNavigate={onNavigate} animate={false}>
        <LoadingContent kind={profile.kind} />
      </Screen>
    </View>
  );
}
