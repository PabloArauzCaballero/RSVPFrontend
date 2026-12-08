import { useCallback } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useRouteCelebration, type RouteArrival } from "../host/active-celebration";

/**
 * Route glue: the celebration of this route, and navigation as a plain callback for the screens.
 * The celebration is the route's own `?c=`; inside the host frame a route opened without it follows its `arrival` rule
 * (`host/active-celebration.tsx`): the active celebration, the in-place choice of a destination that asks first, or none.
 * Outside the host frame (admin) it is the `?c=` alone.
 */
export function useHostRoute({ arrival = "active" }: {
  /**
   * `"choose"`: a route of «Mi invitación» or «Regalos» (`choosesOnArrival` in `host/routes.ts`): opened without `?c=` with two or more
   * celebrations, it asks which one first. `"none"`: a route that must never borrow the active celebration: onboarding (no `?c=` there
   * means a NEW one) and the account screens (their address carries none).
   */
  readonly arrival?: RouteArrival;
} = {}): { readonly celebrationId: string | undefined; readonly resolving: boolean; readonly onNavigate: (href: string) => void; readonly onChooseCelebration: (celebrationId: string) => void; readonly params: Readonly<Record<string, string | undefined>> } {
  const params = useLocalSearchParams<Record<string, string>>();
  const router = useRouter();
  const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);
  const writeAddress = useCallback((celebrationId: string) => { router.setParams({ c: celebrationId }); }, [router]);
  const { celebrationId, resolving, choose } = useRouteCelebration(first(params["c"]) || undefined, writeAddress, arrival);
  // Expo Router accepts any app path as an Href string; paths come from HOST_ROUTES and ADMIN_ROUTES.
  return { celebrationId, resolving, onNavigate: (href) => router.push(href as Href), onChooseCelebration: choose, params: Object.fromEntries(Object.entries(params).map(([key, value]) => [key, first(value)])) };
}
