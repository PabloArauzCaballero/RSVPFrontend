import type { Translate } from "@rsvp/i18n";
import type { NavItem } from "../host/shell";

/**
 * The (provider) route group guards all portal paths. U1: the account (the shared Profile and its screens) lives inside the group too,
 * under `/portal/cuenta`, so a provider without HOST never needs the host's `/perfil` and its route guard keeps deciding who gets in.
 * `/portal/perfil` stays the public business page (the microsite), as before.
 */
export const PORTAL_ROUTES = {
  home: "/portal", onboarding: "/portal/alta", services: "/portal/servicios", products: "/portal/productos", delivery: "/portal/entrega", destinations: "/portal/destinos", agenda: "/portal/agenda", quotes: "/portal/cotizaciones", leads: "/portal/leads", metrics: "/portal/metricas", microsite: "/portal/perfil", documents: "/portal/documentos", messages: "/portal/mensajes",
  account: "/portal/cuenta", accountDetails: "/portal/cuenta/datos", accountPassword: "/portal/cuenta/contrasena", accountDevices: "/portal/cuenta/dispositivos", accountDelete: "/portal/cuenta/eliminar-cuenta"
} as const;
export type PortalRoute = keyof typeof PORTAL_ROUTES;
/** The account screens below the Profile: they light the Profile tab. */
export const PORTAL_ACCOUNT_SCREENS: readonly PortalRoute[] = ["accountDetails", "accountPassword", "accountDevices", "accountDelete"];
/** R2 · the product sheet editor: inside «Ofertas», not a tab of its own. Its routes are `/portal/productos/nuevo` and `/portal/productos/{id}`. */
export const PRODUCT_NEW_ROUTE = "/portal/productos/nuevo";

/**
 * U1 · Like the host: on a phone the bottom bar is the four destinations of the daily work plus «Perfil» (in place of «Más»).
 * «Mi ficha» (public profile, documents, contact) is `viaAccount`: a group of the Profile on a phone, still a destination of the
 * sidebar from 960 px. `profile` is the account destination (the shared Profile at `/portal/cuenta`).
 */
const NAV: readonly { readonly key: string; readonly tabs: readonly PortalRoute[]; readonly account?: true; readonly viaAccount?: true }[] = [
  { key: "overview", tabs: ["home"] },
  { key: "offers", tabs: ["services"] },
  { key: "agenda", tabs: ["agenda"] },
  { key: "clients", tabs: ["quotes", "leads", "metrics"] },
  { key: "business", tabs: ["microsite", "documents", "destinations", "messages"], viaAccount: true },
  { key: "profile", tabs: ["account"], account: true }
];

/** W4-3: «Mis mensajes» names itself in its own namespace (`providerMessages`); every other tab is `portal.nav.<key>`. */
const TAB_LABEL: Partial<Record<PortalRoute, string>> = { messages: "providerMessages.nav" };

/** P1: «Eventos de mis clientes», the celebrations an organizer runs for its clients (the host screens it keeps through PLANNER). */
export const CLIENT_EVENTS_ROUTE = "/celebraciones";

/**
 * The portal's destinations. An organizer (PLANNER + PROVIDER, P1) also gets «Eventos de mis clientes», which opens the host screens:
 * before the Profile in the sidebar, and on a phone a row of the Profile (`viaAccount`), so the bar keeps the same five slots.
 */
export const portalNav = (t: Translate, options: { readonly organizer?: boolean } = {}): NavItem[] => {
  const items: NavItem[] = NAV.map((destination) => {
    const tabs = destination.tabs.map((key) => ({ key, label: t(TAB_LABEL[key] ?? `portal.nav.${key}`), href: PORTAL_ROUTES[key] }));
    return { key: destination.key, label: t(`portal.dest.${destination.key}`), href: tabs[0]?.href ?? PORTAL_ROUTES.home, tabs, ...(destination.account ? { account: true } : {}), ...(destination.viaAccount ? { viaAccount: true } : {}) };
  });
  if (!options.organizer) return items;
  const label = t("portal.dest.clientEvents");
  const clientEvents: NavItem = { key: "clientEvents", label, href: CLIENT_EVENTS_ROUTE, tabs: [{ key: "clientEvents", label, href: CLIENT_EVENTS_ROUTE }], viaAccount: true };
  return [...items.filter((item) => !item.account), clientEvents, ...items.filter((item) => item.account)];
};

/** The three legacy offer links highlight the same tab; the account screens light the Profile. */
export function portalActiveRoute(current: PortalRoute): PortalRoute {
  if (current === "products" || current === "delivery") return "services";
  if (current === "onboarding") return "home";
  if (PORTAL_ACCOUNT_SCREENS.includes(current)) return "account";
  return current;
}
