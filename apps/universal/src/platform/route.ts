import { useCallback } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRouteCelebration, type RouteArrival } from "../host/active-celebration";
import { useStackNavigate } from "./stack-navigation";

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
  // Paths come from HOST_ROUTES and ADMIN_ROUTES. A screen already open in the stack is brought back only when it shows exactly what
  // the href asks for; otherwise a new instance replaces it (stack-navigation.ts). A destination that asks first («Regalos», «Mi
  // invitación») is reached without `?c=`, so an open copy that already has one is replaced and asks again (CA-3).
  const onNavigate = useStackNavigate();
  return { celebrationId, resolving, onNavigate, onChooseCelebration: choose, params: Object.fromEntries(Object.entries(params).map(([key, value]) => [key, first(value)])) };
}
