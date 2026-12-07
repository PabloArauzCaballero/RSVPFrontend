import type { ReactNode } from "react";
import { useHostNotifications } from "@rsvp/query-hooks";
import { AccountProfileScreen } from "../../account/profile/profile-screen";
import { SettingsGroup, SettingsRow } from "../../account/profile/rows";
import { useApiClient, useT } from "../../platform/providers";
import { CELEBRATION_LIST, HOST_ROUTES, withCelebration } from "../routes";
import { hostAccountArea } from "./account-screens";
import { useActiveCelebration } from "../active-celebration";

/**
 * M3 · The host's Profile: the shared Profile (`src/account/profile`, U1) plus what only a host has: the notice inbox of the open
 * celebration on top, its teams and invitations in «Cuenta», its notification channels in «Preferencias» and the «Celebraciones» group.
 * Every route that existed keeps working: the rows only link to them, and the celebration rows carry `?c=` like the rest of the workspace.
 */

export { displayName } from "../../account/profile/profile-screen";

export function ProfileScreen({ celebrationId: chosen, onNavigate }: { readonly celebrationId?: string; readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const client = useApiClient();
  // The route already hands over the host's active celebration (host/active-celebration.tsx); rendered alone, a person with exactly one
  // open celebration still gets its rows.
  const active = useActiveCelebration({ whenAlone: !chosen });
  const celebrationId = chosen ?? active.celebrationId;
  const scoped = (path: string): string => withCelebration(path, celebrationId);
  // The inbox is not a preference: it gets its own row on top, with what is still unread (same query and cache as the inbox screen).
  const inbox = useHostNotifications(client, celebrationId ?? "");
  const unread = inbox.data?.items.filter((item) => !item.readAt).length ?? 0;
  return (
    <AccountProfileScreen area={hostAccountArea(t, celebrationId)} onNavigate={onNavigate} art="hostAccount" slots={{
      top: celebrationId ? (
        <SettingsGroup testID="profile-inbox">
          <SettingsRow icon="archive" label={t("host.profile.rows.inbox")} hint={unread ? t("host.profile.rows.unread", { count: unread }) : undefined} onPress={() => onNavigate(scoped(HOST_ROUTES.notifications))} testID="row-inbox" />
        </SettingsGroup>
      ) : null,
      accountRows: [
        <SettingsRow key="organizations" icon="people" label={t("host.profile.rows.organizations")} onPress={() => onNavigate(HOST_ROUTES.organizations)} testID="row-organizations" />,
        <SettingsRow key="invitations" icon="invitation" label={t("host.profile.rows.invitations")} onPress={() => onNavigate(HOST_ROUTES.invitations)} testID="row-invitations" />
      ],
      preferenceRows: celebrationId ? [
        <SettingsRow key="channels" icon="alerts" label={t("host.profile.rows.channels")} hint={t("host.profile.rows.channelsHint")} onPress={() => onNavigate(scoped(HOST_ROUTES.preferences))} testID="row-channels" />,
        <SettingsRow key="push" icon="device" label={t("host.profile.rows.push")} onPress={() => onNavigate(scoped(HOST_ROUTES.push))} testID="row-push" />
      ] : null,
      roleGroups: (
        <SettingsGroup title={t("host.profile.sections.celebrations")} testID="profile-celebrations">
          <SettingsRow icon="agenda" label={t("host.profile.rows.celebrations")} onPress={() => onNavigate(CELEBRATION_LIST)} testID="row-celebrations" />
          {celebrationId ? <SettingsRow icon="settings" label={t("host.profile.rows.settings")} hint={t("host.profile.rows.settingsHint")} onPress={() => onNavigate(scoped(HOST_ROUTES.settings))} testID="row-settings" /> : null}
          {celebrationId ? <SettingsRow icon="check" label={t("host.profile.rows.modes")} onPress={() => onNavigate(scoped(HOST_ROUTES.modes))} testID="row-modes" /> : null}
          {celebrationId ? <SettingsRow icon="upload" label={t("host.profile.rows.publish")} onPress={() => onNavigate(scoped(HOST_ROUTES.publish))} testID="row-publish" /> : null}
          {celebrationId ? null : <SettingsRow label={t("host.profile.rows.noCelebration")} testID="row-no-celebration" />}
        </SettingsGroup>
      )
    }} />
  );
}
