import type { ReactNode } from "react";
import { AccountDeleteScreen, AccountDetailsScreen, AccountDevicesScreen, AccountPasswordScreen } from "../account/profile/account-screens";
import { accountRoutes, type AccountArea } from "../account/profile/area";
import { AccountProfileScreen } from "../account/profile/profile-screen";
import { SettingsGroup, SettingsRow } from "../account/profile/rows";
import { useT } from "../platform/providers";
import { adminOnly } from "./admin-screen";
import { ADMIN_ROUTES, adminNav } from "./routes";

/**
 * U1 · The administrator's Profile: the host's Profile (the shared one: account, security, language, theme, help, sign-out) plus
 * «Administración»: what this account can do and the way to the operational status. Like every admin screen, only ADMIN renders it
 * (`adminOnly`), so nobody else ever triggers its requests, besides the (admin) route guard.
 */

interface AdminAccountProps { readonly onNavigate: (href: string) => void }

function useAdminArea(): AccountArea {
  const t = useT();
  return { nav: adminNav(t), current: "account", routes: accountRoutes(ADMIN_ROUTES.account) };
}

export const AdminProfileScreen = adminOnly(function AdminProfileScreen({ onNavigate }: AdminAccountProps): ReactNode {
  const t = useT();
  return (
    <AccountProfileScreen area={useAdminArea()} onNavigate={onNavigate} slots={{
      roleGroups: (
        <SettingsGroup title={t("admin.account.group")} testID="profile-admin">
          <SettingsRow icon="review" label={t("admin.account.role")} hint={t("admin.account.roleHint")} testID="row-admin-role" />
          <SettingsRow icon="operation" label={t("admin.operations.title")} hint={t("admin.account.operationsHint")} onPress={() => onNavigate(ADMIN_ROUTES.operations)} testID="row-operations" />
        </SettingsGroup>
      )
    }} />
  );
});

export const AdminAccountDetailsScreen = adminOnly(function AdminAccountDetailsScreen({ onNavigate }: AdminAccountProps): ReactNode { return <AccountDetailsScreen area={useAdminArea()} onNavigate={onNavigate} />; });
export const AdminAccountPasswordScreen = adminOnly(function AdminAccountPasswordScreen({ onNavigate }: AdminAccountProps): ReactNode { return <AccountPasswordScreen area={useAdminArea()} onNavigate={onNavigate} />; });
export const AdminAccountDevicesScreen = adminOnly(function AdminAccountDevicesScreen({ onNavigate }: AdminAccountProps): ReactNode { return <AccountDevicesScreen area={useAdminArea()} onNavigate={onNavigate} />; });
export const AdminAccountDeleteScreen = adminOnly(function AdminAccountDeleteScreen({ onNavigate }: AdminAccountProps): ReactNode { return <AccountDeleteScreen area={useAdminArea()} onNavigate={onNavigate} />; });
