import { router, useLocalSearchParams, type Href } from "expo-router";
import { MarketplaceScreen } from "../../../../src/guest/marketplace-screen";

/** A provider's page is pushed (the system «back» returns here); the invitation is navigated to, so going back to it never stacks a second copy. */
const goTo = (path: string): void => { if (path.startsWith("/c/")) router.navigate(path as Href); else router.push(path as Href); };

/**
 * «Proveedores para mi evento» · `/c/{slug}/proveedores`, the same address as the public site's tab. This static route wins over `[section]`
 * (a segment that is not a section would otherwise be answered «not found» there).
 */
export default function GuestMarketplaceRoute() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  return <MarketplaceScreen slug={typeof slug === "string" ? slug : ""} onNavigate={goTo} />;
}
