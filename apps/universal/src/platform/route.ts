import { useCallback } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useRouteCelebration } from "../host/active-celebration";

/**
 * Route glue: the celebration of this route, and navigation as a plain callback for the screens.
 * The celebration is the route's own `?c=`; inside the host frame a route opened without it gets the host's active celebration
 * (`host/active-celebration.tsx`), which is also written into its address. Outside the host frame (admin) it is the `?c=` alone.
 */
export function useHostRoute({ activeFallback = true }: { /** `false` for a route that must never borrow the active celebration: onboarding (no `?c=` there means a NEW one) and the account screens (their address carries none). */ readonly activeFallback?: boolean } = {}): { readonly celebrationId: string | undefined; readonly resolving: boolean; readonly onNavigate: (href: string) => void; readonly params: Readonly<Record<string, string | undefined>> } {
  const params = useLocalSearchParams<Record<string, string>>();
  const router = useRouter();
  const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);
  const writeAddress = useCallback((celebrationId: string) => { router.setParams({ c: celebrationId }); }, [router]);
  const { celebrationId, resolving } = useRouteCelebration(first(params["c"]) || undefined, writeAddress, activeFallback);
  // Expo Router accepts any app path as an Href string; paths come from HOST_ROUTES and ADMIN_ROUTES.
  return { celebrationId, resolving, onNavigate: (href) => router.push(href as Href), params: Object.fromEntries(Object.entries(params).map(([key, value]) => [key, first(value)])) };
}
