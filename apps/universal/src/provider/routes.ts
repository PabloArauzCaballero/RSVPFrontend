import type { Translate } from "@rsvp/i18n";
import type { NavItem } from "../host/shell";

/** The (provider) route group guards all portal paths. */
export const PORTAL_ROUTES = { home: "/portal", onboarding: "/portal/alta", services: "/portal/servicios", products: "/portal/productos", delivery: "/portal/entrega", destinations: "/portal/destinos", agenda: "/portal/agenda", quotes: "/portal/cotizaciones", leads: "/portal/leads", metrics: "/portal/metricas", microsite: "/portal/perfil", documents: "/portal/documentos" } as const;
export type PortalRoute = keyof typeof PORTAL_ROUTES;
/** R2 · the product sheet editor: inside «Ofertas», not a tab of its own. Its routes are `/portal/productos/nuevo` and `/portal/productos/{id}`. */
export const PRODUCT_NEW_ROUTE = "/portal/productos/nuevo";

const NAV: readonly { readonly key: string; readonly tabs: readonly PortalRoute[] }[] = [
  { key: "overview", tabs: ["home"] },
  { key: "offers", tabs: ["services"] },
  { key: "agenda", tabs: ["agenda"] },
  { key: "clients", tabs: ["quotes", "leads", "metrics"] },
  { key: "profile", tabs: ["microsite", "documents", "destinations"] }
];

/** P1: «Eventos de mis clientes», the celebrations an organizer runs for its clients (the host screens it keeps through PLANNER). */
export const CLIENT_EVENTS_ROUTE = "/celebraciones";

/** The portal's destinations. An organizer (PLANNER + PROVIDER, P1) also gets «Eventos de mis clientes» (last), which opens the host screens. */
export const portalNav = (t: Translate, options: { readonly organizer?: boolean } = {}): NavItem[] => {
  const items: NavItem[] = NAV.map((destination) => {
    const tabs = destination.tabs.map((key) => ({ key, label: t(`portal.nav.${key}`), href: PORTAL_ROUTES[key] }));
    return { key: destination.key, label: t(`portal.dest.${destination.key}`), href: tabs[0]?.href ?? PORTAL_ROUTES.home, tabs };
  });
  if (!options.organizer) return items;
  const label = t("portal.dest.clientEvents");
  // Last, so the phone's bottom bar keeps its four destinations and the organizer finds it under «Más» (and on the portal home).
  return [...items, { key: "clientEvents", label, href: CLIENT_EVENTS_ROUTE, tabs: [{ key: "clientEvents", label, href: CLIENT_EVENTS_ROUTE }] }];
};

/** The three legacy offer links highlight the same tab. */
export function portalActiveRoute(current: PortalRoute): PortalRoute {
  if (current === "products" || current === "delivery") return "services";
  if (current === "onboarding") return "home";
  return current;
}
