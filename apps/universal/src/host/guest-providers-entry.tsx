import type { ReactNode } from "react";
import { Linking, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import { marketplaceCategoriesPath, marketplacePath, retryTransient } from "@rsvp/query-hooks";
import { guestMarketplaceEnabled } from "../platform/guest-marketplace-flag";
import { useApiClient, useT } from "../platform/providers";
import { publicSiteOrigin } from "../platform/site-origin";
import { ActionButton, Notice, useStyles } from "./ui";

/**
 * «Ver proveedores como mis invitados»: the host opens the same public tab the guests see (`/c/{slug}/proveedores`), on the public site, in the
 * browser: the same way «Abrir mi invitación publicada» works. The address is the celebration's slug and nothing else: no guest link, no token,
 * and none of the host's credentials (the site reads nothing of the visitor). The entry exists only when the deployment turned the tab on
 * (EXPO_PUBLIC_GUEST_MARKETPLACE, the app's half of the site's GUEST_MARKETPLACE) and the catalogue has providers to show; a failed check hides it.
 */

/** The page the guests see, on the public site. */
export const guestProvidersUrl = (slug: string): string => `${publicSiteOrigin()}${marketplacePath(slug)}`;

/** Whether the catalogue has at least one provider for the marketplace (the same question the public site asks before showing its own entry). */
export function useCatalogueHasProviders(client: ApiClient, enabled: boolean) {
  return useQuery({
    queryKey: ["providers", "marketplace", "has-providers"] as const,
    queryFn: async ({ signal }) => ((await client.request<{ readonly items?: readonly unknown[] }>(marketplaceCategoriesPath({}), { auth: false, signal })).items?.length ?? 0) > 0,
    staleTime: 60_000, retry: retryTransient, enabled
  });
}

export function GuestProvidersEntry({ slug, published }: { readonly slug: string; readonly published: boolean }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  // The page 404s until the celebration is published, so there is nothing to show before that.
  const on = published && guestMarketplaceEnabled();
  const has = useCatalogueHasProviders(client, on);
  if (!on || has.data !== true) return null;
  return (
    <Notice>
      <View style={{ gap: 8 }} testID="guest-providers-entry">
        <Text role="heading" aria-level={2} style={styles.itemTitle}>{t("host.preview.guestProviders.title")}</Text>
        <Text style={styles.body}>{t("host.preview.guestProviders.body")}</Text>
        <ActionButton icon="arrow" variant="secondary" label={t("host.preview.guestProviders.open")} onPress={() => { void Linking.openURL(guestProvidersUrl(slug)); }} testID="open-guest-providers" />
      </View>
    </Notice>
  );
}
