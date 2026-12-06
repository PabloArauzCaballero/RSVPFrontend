import type { Translate } from "@rsvp/i18n";
import type { NavItem } from "./ui";

/** Host workspace URLs (expo-router groups are not part of the path). `?c=` carries the celebration. */
export const HOST_ROUTES = {
  celebrations: "/celebraciones",
  onboarding: "/onboarding",
  editor: "/editor",
  gallery: "/editor/galeria",
  translations: "/editor/traducciones",
  templates: "/templates",
  design: "/diseno",
  preview: "/preview",
  publish: "/publicar",
  settings: "/configuracion",
  modes: "/modos",
  summary: "/inicio",
  // P2 «Proveedores para tu evento». Not /proveedores: that address is the public directory (app/(guest)/proveedores).
  providers: "/evento/proveedores",
  providerQuotes: "/evento/cotizaciones",
  guests: "/invitados",
  guestNew: "/invitados/nuevo",
  guestImport: "/invitados/importar",
  guestGroups: "/invitados/grupos",
  report: "/rsvp/reporte",
  requests: "/bandeja/acompanantes",
  notifications: "/notificaciones",
  preferences: "/preferencias",
  push: "/permisos-push",
  gifts: "/regalos",
  giftCatalog: "/regalos/catalogo",
  giftProviders: "/regalos/proveedores",
  giftExternal: "/regalos/externo",
  giftInbox: "/bandeja/regalos",
  organizations: "/organizaciones",
  invitations: "/invitaciones",
  guestSettings: "/invitados/ajustes",
  /** W6-3 · «Mis mensajes»: the host's WhatsApp templates (per account), reached from Invitados. */
  guestMessages: "/invitados/mensajes",
  profile: "/perfil",
  profileDetails: "/perfil/datos",
  profilePassword: "/perfil/contrasena",
  profileDevices: "/perfil/dispositivos",
  profileDelete: "/perfil/eliminar-cuenta"
} as const;
export type HostRoute = keyof typeof HOST_ROUTES;

export const EDITOR_SECTIONS = ["general", "anfitriones", "lugares", "historia", "itinerario", "secciones"] as const;
export type EditorSection = (typeof EDITOR_SECTIONS)[number];

export const editorSectionLabel: Readonly<Record<EditorSection, string>> = {
  general: "host.editor.sections.general",
  anfitriones: "host.editor.sections.hosts",
  lugares: "host.editor.sections.venues",
  historia: "host.editor.sections.story",
  itinerario: "host.editor.sections.schedule",
  secciones: "host.editor.sections.sections"
};

/** The list of celebrations on purpose: `?lista=1` stops a list of one from jumping into its Inicio again (a reload or a link would otherwise bounce the person back). */
export const CELEBRATION_LIST = `${HOST_ROUTES.celebrations}?lista=1`;

export function withCelebration(path: string, celebrationId: string | undefined): string {
  return celebrationId ? `${path}?c=${encodeURIComponent(celebrationId)}` : path;
}

export const editorPath = (section: EditorSection): string => `${HOST_ROUTES.editor}/${section}`;

/** P2 · the provider's sheet and its quote form, inside the host's app (the slug is the provider's public slug). */
export const hostProviderPath = (slug: string): string => `${HOST_ROUTES.providers}/${encodeURIComponent(slug)}`;
export const hostProviderQuotePath = (slug: string): string => `${hostProviderPath(slug)}/cotizar`;

/** The providers list with its filters in the address, so a category of the Inicio row opens filtered and a reload keeps it. */
export function hostProvidersListPath(celebrationId: string | undefined, filters: { readonly category?: string; readonly city?: string } = {}): string {
  const params = new URLSearchParams();
  if (celebrationId) params.set("c", celebrationId);
  if (filters.category) params.set("categoria", filters.category);
  if (filters.city !== undefined) params.set("ciudad", filters.city || "bolivia");
  const query = params.toString();
  return query ? `${HOST_ROUTES.providers}?${query}` : HOST_ROUTES.providers;
}

export const guestDetailPath = (guestId: string): string => `${HOST_ROUTES.guests}/${encodeURIComponent(guestId)}`;

/**
 * Host navigation in two levels (brief §2): seven destinations (the last one, Profile, holds the account and app settings), each owning the screens that used to be separate menu
 * entries. Every existing route stays where it is; a screen reports its own route key as `current` and the frame
 * works out the destination and the tab. Routes outside the table (guest form, import, groups, guest settings,
 * push permissions, guest detail) keep reporting their parent tab's key.
 */
type HostDestination = "home" | "guests" | "gifts" | "invitation" | "alerts" | "settings" | "profile";
/**
 * `viaAccount`: on a phone the destination is not in the bottom bar; it is a row of the Profile screen, and the Profile tab
 * lights while one of its screens is open. `account`: the Profile destination itself (the last slot of the bottom bar).
 */
const DESTINATIONS: readonly { readonly key: HostDestination; readonly tabs: readonly HostRoute[]; readonly account?: true; readonly viaAccount?: true }[] = [
  { key: "home", tabs: ["summary", "providers", "providerQuotes"] },
  { key: "guests", tabs: ["guests", "report", "requests"] },
  { key: "gifts", tabs: ["gifts", "giftInbox"] },
  { key: "invitation", tabs: ["editor", "gallery", "translations", "templates", "design", "preview"] },
  { key: "alerts", tabs: ["notifications", "preferences"], viaAccount: true },
  // "Ajustes" opens on Configuración (the first tab is the destination's landing); publishing keeps its own tab and header action.
  { key: "settings", tabs: ["settings", "publish", "modes", "celebrations", "organizations"], viaAccount: true },
  // M3: the account and the app's own settings (appearance, language, password, devices, sign-out). Its sub-screens report "profile".
  { key: "profile", tabs: ["profile"], account: true }
];

/** Routes that are not scoped to one celebration (`?c=` would be noise). */
const ACCOUNT_ROUTES: readonly HostRoute[] = ["celebrations", "organizations", "invitations"];

/** The address a screen key opens: the editor has no page of its own, it opens on its first section. */
export const routePath = (key: HostRoute): string => (key === "editor" ? editorPath("general") : HOST_ROUTES[key]);
const tabPath = routePath;

export function hostNav(t: Translate, celebrationId: string | undefined): NavItem[] {
  return DESTINATIONS.map((destination) => {
    const tabs = destination.tabs.map((key) => ({ key, label: t(`host.tabs.${key}`), href: key === "celebrations" ? CELEBRATION_LIST : ACCOUNT_ROUTES.includes(key) ? tabPath(key) : withCelebration(tabPath(key), celebrationId) }));
    return { key: destination.key, label: t(`host.dest.${destination.key}`), href: tabs[0]?.href ?? HOST_ROUTES.summary, tabs, ...(destination.account ? { account: true } : {}), ...(destination.viaAccount ? { viaAccount: true } : {}) };
  });
}
