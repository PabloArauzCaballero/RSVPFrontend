import type { ReactNode } from "react";
import { useRouter, type Href } from "expo-router";
import { isOrganizer } from "@rsvp/auth";
import { AccountDeleteScreen, AccountDetailsScreen, AccountDevicesScreen, AccountPasswordScreen } from "../account/profile/account-screens";
import { accountRoutes, type AccountArea } from "../account/profile/area";
import { AccountProfileScreen } from "../account/profile/profile-screen";
import { SettingsGroup, SettingsRow } from "../account/profile/rows";
import { HOST_ROUTES } from "../host/routes";
import { useClaims, useT } from "../platform/providers";
import { CLIENT_EVENTS_ROUTE, PORTAL_ROUTES, portalNav } from "./routes";

/**
 * U1 · The Profile of the provider portal: the host's Profile (the shared one: account, security, language, theme, help, sign-out) plus
 * «Mi ficha de proveedor» (public profile, documents, contact). An organizer (PLANNER + PROVIDER, P1) also gets «Organizador»: the events
 * of its clients and its teams, the host screens it keeps through PLANNER. A provider without PLANNER never sees that group, and the
 * host's route guard refuses those addresses to it anyway.
 */

function useProviderArea(): { readonly area: AccountArea; readonly organizer: boolean; readonly go: (href: string) => void } {
  const t = useT();
  const router = useRouter();
  const { roles } = useClaims();
  const organizer = isOrganizer(roles);
  // What deleting removes for a provider (provider-catalog `account-erasure.ts`): its business leaves the directory, its offers are
  // unpublished and its public profile, photos and documents are erased; an organizer also loses the celebrations it owns.
  const copy = { detailsIntro: "portal.account.detailsIntro", deleteIntro: organizer ? "portal.account.deleteIntroOrganizer" : "portal.account.deleteIntro" };
  return { area: { nav: portalNav(t, { organizer }), current: "account", routes: accountRoutes(PORTAL_ROUTES.account), copy }, organizer, go: (href) => router.push(href as Href) };
}

export function ProviderProfileScreen(): ReactNode {
  const t = useT();
  const { area, organizer, go } = useProviderArea();
  return (
    <AccountProfileScreen area={area} onNavigate={go} slots={{
      roleGroups: [
        <SettingsGroup key="business" title={t("portal.account.business")} testID="profile-business">
          <SettingsRow icon="business" label={t("portal.nav.microsite")} hint={t("portal.account.micrositeHint")} onPress={() => go(PORTAL_ROUTES.microsite)} testID="row-microsite" />
          <SettingsRow icon="upload" label={t("portal.nav.documents")} hint={t("portal.account.documentsHint")} onPress={() => go(PORTAL_ROUTES.documents)} testID="row-documents" />
          <SettingsRow icon="archive" label={t("portal.nav.destinations")} hint={t("portal.account.destinationsHint")} onPress={() => go(PORTAL_ROUTES.destinations)} testID="row-destinations" />
        </SettingsGroup>,
        organizer ? (
          <SettingsGroup key="organizer" title={t("portal.account.organizer")} testID="profile-organizer">
            <SettingsRow icon="clientEvents" label={t("portal.dest.clientEvents")} hint={t("portal.account.clientEventsHint")} onPress={() => go(CLIENT_EVENTS_ROUTE)} testID="row-client-events" />
            <SettingsRow icon="people" label={t("host.profile.rows.organizations")} onPress={() => go(HOST_ROUTES.organizations)} testID="row-organizations" />
            <SettingsRow icon="invitation" label={t("host.profile.rows.invitations")} onPress={() => go(HOST_ROUTES.invitations)} testID="row-invitations" />
          </SettingsGroup>
        ) : null
      ]
    }} />
  );
}

export function ProviderAccountDetailsScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountDetailsScreen area={area} onNavigate={go} />; }
export function ProviderAccountPasswordScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountPasswordScreen area={area} onNavigate={go} />; }
export function ProviderAccountDevicesScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountDevicesScreen area={area} onNavigate={go} />; }
export function ProviderAccountDeleteScreen(): ReactNode { const { area, go } = useProviderArea(); return <AccountDeleteScreen area={area} onNavigate={go} />; }
