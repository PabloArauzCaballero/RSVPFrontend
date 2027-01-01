import { MOCK_CELEBRATION_ID, MOCK_SLUG, MOCK_VALID_TOKEN } from "@rsvp/testing/contract-mock";

/** Every screen the visual gate walks. Add a route here when you add a screen: a screen not listed is a screen nobody looks at. */
const C = `?c=${MOCK_CELEBRATION_ID}`;
/**
 * `below`: a part of the screen further down than the first view that the gate must also see (V44: the providers of Inicio, decision 4 of
 * 2026-12-04). The spec brings `testID` into view and takes a second picture named `{name}-{below.name}-{width}`.
 */
export interface VisualScreen { readonly name: string; readonly path: string; readonly below?: { readonly name: string; readonly testID: string } }

/**
 * The browser of every gate run speaks Bolivian Spanish and lives in La Paz, like the people the app is for (V44): the references used to come
 * out in English, so nobody reviewing them read the words the hosts see. Fixed here, not by the machine that runs the gate.
 */
export const VISUAL_CONTEXT = { locale: "es-BO", timezoneId: "America/La_Paz" } as const;

/** The contract mock the gate's Expo servers talk to (`MOCK_PORT` in playwright.config.ts): the requests a screen must see answered (V96). */
export const VISUAL_API = `http://localhost:${process.env["MOCK_PORT"] ?? 28300}`;

export const AUTHED_SCREENS: readonly VisualScreen[] = [
  { name: "host-celebraciones", path: "/celebraciones?lista=1" },
  { name: "host-resumen", path: `/inicio${C}`, below: { name: "proveedores", testID: "home-providers" } },
  { name: "host-invitados", path: `/invitados${C}` },
  { name: "host-invitado-nuevo", path: `/invitados/nuevo${C}` },
  { name: "host-invitados-importar", path: `/invitados/importar${C}` },
  { name: "host-invitados-grupos", path: `/invitados/grupos${C}` },
  { name: "host-reporte-rsvp", path: `/rsvp/reporte${C}` },
  { name: "host-acompanantes", path: `/bandeja/acompanantes${C}` },
  { name: "host-avisos", path: `/notificaciones${C}` },
  { name: "host-preferencias", path: `/preferencias${C}` },
  { name: "host-regalos", path: `/regalos${C}` },
  { name: "host-regalos-bandeja", path: `/bandeja/regalos${C}` },
  { name: "host-regalos-catalogo", path: `/regalos/catalogo${C}` },
  { name: "host-regalos-externo", path: `/regalos/externo${C}` },
  { name: "host-regalos-proveedores", path: `/regalos/proveedores${C}` },
  { name: "host-regalos-detalle", path: `/regalos/g-2${C}` },
  { name: "host-editor-general", path: `/editor/general${C}` },
  { name: "host-editor-galeria", path: `/editor/galeria${C}` },
  { name: "host-editor-traducciones", path: `/editor/traducciones${C}` },
  { name: "host-templates", path: `/templates${C}` },
  { name: "host-vista-previa", path: `/preview${C}` },
  { name: "host-publicar", path: `/publicar${C}` },
  { name: "host-configuracion", path: `/configuracion${C}` },
  { name: "host-modos", path: `/modos${C}` },
  { name: "host-onboarding", path: "/onboarding/1" },
  { name: "admin-resumen", path: "/admin" },
  { name: "admin-templates", path: "/admin/templates" },
  { name: "admin-tipos-evento", path: "/admin/tipos-evento" },
  { name: "admin-categorias", path: "/admin/categorias" },
  { name: "admin-ideas-regalo", path: "/admin/ideas-regalo" },
  { name: "admin-geografia", path: "/admin/geografia" },
  { name: "admin-verificacion", path: "/admin/verificacion" },
  { name: "admin-moderacion", path: "/admin/moderacion" },
  { name: "admin-productos", path: "/admin/productos" },
  { name: "admin-usuarios", path: "/admin/usuarios" },
  { name: "admin-organizaciones", path: "/admin/organizaciones" },
  { name: "admin-metricas", path: "/admin/metricas" },
  { name: "admin-operacion", path: "/admin/operacion" },
  { name: "portal-inicio", path: "/portal" },
  { name: "portal-alta", path: "/portal/alta" },
  { name: "portal-servicios", path: "/portal/servicios" },
  { name: "portal-productos", path: "/portal/productos" },
  { name: "portal-entrega", path: "/portal/entrega" },
  { name: "portal-destinos", path: "/portal/destinos" },
  { name: "portal-agenda", path: "/portal/agenda" },
  { name: "portal-leads", path: "/portal/leads" },
  { name: "portal-metricas", path: "/portal/metricas" },
  { name: "portal-perfil", path: "/portal/perfil" },
  { name: "portal-documentos", path: "/portal/documentos" },
  // R2 · the product sheet: new draft, its photos, versions, delivery, contact with the WhatsApp preview, and the guest's card.
  { name: "portal-producto-nuevo", path: "/portal/productos/nuevo" },
  { name: "portal-producto-fotos", path: "/portal/productos/22222222-2222-4222-8222-222222222222?paso=fotos" },
  { name: "portal-producto-precio", path: "/portal/productos/22222222-2222-4222-8222-222222222222?paso=precio" },
  { name: "portal-producto-entrega", path: "/portal/productos/22222222-2222-4222-8222-222222222222?paso=entrega" },
  { name: "portal-producto-contacto", path: "/portal/productos/22222222-2222-4222-8222-222222222222?paso=contacto" },
  { name: "portal-producto-resumen", path: "/portal/productos/22222222-2222-4222-8222-222222222222?paso=resumen" },
  { name: "guest-rsvp", path: `/c/${MOCK_SLUG}/rsvp/${MOCK_VALID_TOKEN}` },
  { name: "guest-regalos", path: `/c/${MOCK_SLUG}/regalos/${MOCK_VALID_TOKEN}` }
];

export const ANON_SCREENS: readonly VisualScreen[] = [
  { name: "auth-login", path: "/login" },
  { name: "auth-registro", path: "/registro" },
  { name: "auth-recuperar", path: "/recuperar" },
  { name: "guest-rsvp-publico", path: `/c/${MOCK_SLUG}/rsvp` },
  { name: "guest-rsvp-invalido", path: `/c/${MOCK_SLUG}/rsvp/${"x".repeat(43)}` }
];

export const WIDTHS = [390, 768, 1440] as const;

/**
 * Dark scheme: a representative subset (home, guests, gifts, publishing, settings, portal, admin, the invitation a guest opens,
 * sign-in), not every route; the light gate above already walks them all. Two widths: phone and desktop.
 */
const pick = (screens: readonly VisualScreen[], names: readonly string[]): readonly VisualScreen[] => names.map((name) => screens.find((screen) => screen.name === name) ?? (() => { throw new Error(`Unknown visual screen ${name}`); })());
export const DARK_AUTHED_SCREENS = pick(AUTHED_SCREENS, ["host-resumen", "host-invitados", "host-regalos", "host-editor-general", "host-publicar", "host-configuracion", "portal-inicio", "portal-servicios", "portal-producto-resumen", "admin-resumen", "admin-verificacion", "guest-rsvp", "guest-regalos"]);
export const DARK_ANON_SCREENS = pick(ANON_SCREENS, ["auth-login", "auth-registro", "guest-rsvp-publico"]);
export const DARK_WIDTHS = [390, 1440] as const;
