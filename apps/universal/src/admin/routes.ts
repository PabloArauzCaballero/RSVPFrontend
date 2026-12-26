import type { Translate } from "@rsvp/i18n";
import type { NavItem } from "../host/shell";

export const ADMIN_ROUTES = {
  dashboard: "/admin",
  templates: "/admin/templates",
  eventTypes: "/admin/tipos-evento",
  categories: "/admin/categorias",
  giftIdeas: "/admin/ideas-regalo",
  geography: "/admin/geografia",
  verification: "/admin/verificacion",
  moderation: "/admin/moderacion",
  reports: "/admin/denuncias",
  products: "/admin/productos",
  users: "/admin/usuarios",
  organizations: "/admin/organizaciones",
  partners: "/admin/partners",
  metrics: "/admin/metricas",
  operations: "/admin/operacion",
  // U1 · the shared Profile and its account screens, inside (admin): its route guard keeps deciding who opens them.
  account: "/admin/cuenta",
  accountDetails: "/admin/cuenta/datos",
  accountPassword: "/admin/cuenta/contrasena",
  accountDevices: "/admin/cuenta/dispositivos",
  accountDelete: "/admin/cuenta/eliminar-cuenta"
} as const;
export type AdminRoute = keyof typeof ADMIN_ROUTES;
/** The account screens below the Profile: they light the Profile tab. */
export const ADMIN_ACCOUNT_SCREENS: readonly AdminRoute[] = ["accountDetails", "accountPassword", "accountDevices", "accountDelete"];

/**
 * Four destinations, with each module a tab of its group, and (U1) the Profile: on a phone the bar is the four groups plus «Perfil»,
 * like the host's, in place of «Más».
 */
const ADMIN_GROUPS: readonly { readonly key: string; readonly tabs: readonly AdminRoute[]; readonly account?: true }[] = [
  { key: "review", tabs: ["verification", "moderation", "reports", "products"] },
  { key: "catalog", tabs: ["categories", "giftIdeas", "geography", "eventTypes", "templates"] },
  { key: "people", tabs: ["users", "organizations", "partners"] },
  { key: "operation", tabs: ["dashboard", "metrics", "operations"] },
  { key: "profile", tabs: ["account"], account: true }
];

export function adminNav(t: Translate): NavItem[] {
  return ADMIN_GROUPS.map((group) => {
    const tabs = group.tabs.map((key) => ({ key, label: t(`admin.nav.${key}`), href: ADMIN_ROUTES[key] }));
    return { key: group.key, label: t(`admin.dest.${group.key}`), href: tabs[0]?.href ?? ADMIN_ROUTES.dashboard, tabs, ...(group.account ? { account: true } : {}) };
  });
}

/** The tab a route lights: the account screens light the Profile. */
export const adminActiveRoute = (current: AdminRoute): AdminRoute => (ADMIN_ACCOUNT_SCREENS.includes(current) ? "account" : current);
