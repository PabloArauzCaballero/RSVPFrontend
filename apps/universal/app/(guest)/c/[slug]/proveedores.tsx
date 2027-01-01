import { Redirect, useLocalSearchParams, type Href } from "expo-router";
import { invitationPath } from "../../../../src/guest/invitation-screen";

/**
 * `/c/{slug}/proveedores` was the guest's «Proveedores para mi evento». Providers are for the host now (owner's decision, 2026-12-01): the guest
 * no longer has a marketplace. Old links (a shared address, a deep link, a page cached by the site) land on the invitation instead of a «not found».
 * This static route still has to exist: without it the segment would reach `[section]`, which answers «not found» for anything that is not a section.
 */
export default function OldGuestMarketplaceRoute() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  return <Redirect href={(typeof slug === "string" && slug ? invitationPath(slug, null) : "/") as Href} />;
}
