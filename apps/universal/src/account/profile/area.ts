import type { NavItem } from "../../host/shell";

/**
 * U1 · Where an account screen sits. The Profile and its sub-screens (details, password, trusted devices, deletion) are the same for every
 * signed-in role; what changes is the frame they live in: the role's menu (`nav`), the key that lights its Profile tab (`current`) and the
 * addresses of the account screens inside the role's own route group (a provider never leaves `(provider)`, so its route guard still
 * decides who gets in).
 */
export interface AccountRoutes {
  readonly profile: string;
  readonly details: string;
  readonly password: string;
  readonly devices: string;
  readonly delete: string;
}

export interface AccountArea {
  readonly nav: readonly NavItem[];
  /** The route key every account screen reports: the account destination's own key, so its tab lights. */
  readonly current: string;
  readonly routes: AccountRoutes;
  /**
   * i18n keys of the texts that depend on the role. The host's say what deleting removes for a host (celebrations, guests, gifts); a
   * provider must read what happens to its business instead. Absent: the host's texts.
   */
  readonly copy?: { readonly detailsIntro?: string; readonly deleteIntro?: string };
}

/** The account screens of a route group, from the address of its Profile: `/perfil`, `/portal/cuenta`, `/admin/cuenta`. */
export function accountRoutes(base: string): AccountRoutes {
  return { profile: base, details: `${base}/datos`, password: `${base}/contrasena`, devices: `${base}/dispositivos`, delete: `${base}/eliminar-cuenta` };
}

/** Applies `scope` (the host's `?c=`) to every route; the identity for the areas that carry nothing. */
export function scopedRoutes(routes: AccountRoutes, scope: (path: string) => string): AccountRoutes {
  return { profile: scope(routes.profile), details: scope(routes.details), password: scope(routes.password), devices: scope(routes.devices), delete: scope(routes.delete) };
}
