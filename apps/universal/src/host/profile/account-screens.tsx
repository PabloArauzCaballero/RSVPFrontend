import type { ReactNode } from "react";
import { useT } from "../../platform/providers";
import { AccountDeleteScreen, AccountDetailsScreen, AccountDevicesScreen, AccountPasswordScreen } from "../../account/profile/account-screens";
import { accountRoutes, scopedRoutes, type AccountArea } from "../../account/profile/area";
import { HOST_ROUTES, hostNav, withCelebration } from "../routes";

/**
 * M3 · The host's account screens. Since U1 they are the shared ones (`src/account/profile`), framed by the host's menu: they light the
 * Profile tab, lead back to `/perfil` and carry the open celebration (`?c=`) like the rest of the workspace.
 */

export { profilePatch } from "../../account/profile/account-screens";

interface HostAccountProps { readonly celebrationId?: string; readonly onNavigate: (href: string) => void }

/** The host's frame of the account screens: its menu, «profile» lit, every address with the celebration. */
export function hostAccountArea(t: ReturnType<typeof useT>, celebrationId: string | undefined): AccountArea {
  return { nav: hostNav(t, celebrationId), current: "profile", routes: scopedRoutes(accountRoutes(HOST_ROUTES.profile), (path) => withCelebration(path, celebrationId)) };
}

export function ProfileDetailsScreen({ celebrationId, onNavigate }: HostAccountProps): ReactNode {
  const t = useT();
  return <AccountDetailsScreen area={hostAccountArea(t, celebrationId)} onNavigate={onNavigate} />;
}
export function ProfilePasswordScreen({ celebrationId, onNavigate }: HostAccountProps): ReactNode {
  const t = useT();
  return <AccountPasswordScreen area={hostAccountArea(t, celebrationId)} onNavigate={onNavigate} />;
}
export function ProfileDevicesScreen({ celebrationId, onNavigate }: HostAccountProps): ReactNode {
  const t = useT();
  return <AccountDevicesScreen area={hostAccountArea(t, celebrationId)} onNavigate={onNavigate} />;
}
export function ProfileDeleteScreen({ celebrationId, onNavigate }: HostAccountProps): ReactNode {
  const t = useT();
  return <AccountDeleteScreen area={hostAccountArea(t, celebrationId)} onNavigate={onNavigate} />;
}
