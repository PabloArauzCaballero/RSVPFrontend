import type { IllustrationName } from "@rsvp/ui";
import type { PortalRoute } from "./routes";

/**
 * C2 · the one drawing of each portal screen, at the right of its title (`Screen` `art`). It gives way to the screen's own empty
 * state or error drawing. «Mis mensajes» (W4) and the shared account screens keep their own design and carry none.
 */
export const PORTAL_ART: Partial<Record<PortalRoute, IllustrationName>> = {
  home: "openSign", services: "productBox", products: "productBox", delivery: "deliveryTruck",
  destinations: "routeMap", agenda: "freeAgenda", quotes: "quoteNote", leads: "newClient", metrics: "growthChart",
  microsite: "provider", documents: "documentStack"
};
