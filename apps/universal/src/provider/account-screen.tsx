import type { ReactNode } from "react";
import { useRouter, type Href } from "expo-router";
import { isOrganizer } from "@rsvp/auth";
import { AccountDeleteScreen, AccountDetailsScreen, AccountDevicesScreen, AccountPasswordScreen } from "../account/profile/account-screens";
import { accountRoutes, type AccountArea } from "../account/profile/area";
import { AccountProfileScreen } from "../account/profile/profile-screen";
import { SettingsGroup, SettingsRow } from "../account/profile/rows";
import { useClaims, useT } from "../platform/providers";
import { PORTAL_ROUTES, portalNav } from "./routes";

/**
 * U1 · The Profile of the provider portal: the host's Profile (the shared one: account, security, language, theme, help, sign-out) plus
 * «Mi ficha de proveedor» (public profile, documents, contact).
 */

function useProviderArea(): { readonly area: AccountArea; readonly organizer: boolean; readonly go: (href: string) => void } {
  const t = useT();
  const router = useRouter();
  const { roles } = useClaims();
  const organizer = isOrganizer(roles);
  return { area: { nav: portalNav(t, { organizer }), current: "account", routes: accountRoutes(PORTAL_ROUTES.account) }, organizer, go: (href) => router.push(href as Href) };
}

export function ProviderProfileScreen(): ReactNode {
  const t = useT();
  const { area, go } = useProviderArea();
  return (
    <AccountProfileScreen area={area} onNavigate={go} slots={{
      roleGroups: [
        <SettingsGroup key="business" title={t("portal.account.business")} testID="profile-business">
          <SettingsRow icon="business" label={t("portal.nav.microsite")} hint={t("portal.account.micrositeHint")} onPress={() => go(PORTAL_ROUTES.microsite)} testID="row-microsite" />
          <SettingsRow icon="upload" label={t("portal.nav.documents")} hint={t("portal.account.documentsHint")} onPress={() => go(PORTAL_ROUTES.documents)} testID="row-documents" />
          <SettingsRow icon="share" label={t("portal.nav.destinations")} hint={t("portal.account.destinationsHint")} onPress={() => go(PORTAL_ROUTES.destinations)} testID="row-destinations" />
        </SettingsGroup>
      ]
    }} />
  );
}

export function ProviderAccountDetailsScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountDetailsScreen area={area} onNavigate={go} />; }
export function ProviderAccountPasswordScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountPasswordScreen area={area} onNavigate={go} />; }
export function ProviderAccountDevicesScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountDevicesScreen area={area} onNavigate={go} />; }
export function ProviderAccountDeleteScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountDeleteScreen area={area} onNavigate={go} />; }
