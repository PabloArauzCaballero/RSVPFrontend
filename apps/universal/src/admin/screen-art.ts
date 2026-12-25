import type { IllustrationName } from "@rsvp/ui";
import type { AdminRoute } from "./routes";

/**
 * C2 · the one drawing of each administration screen, at the right of its title (`Screen` `art`). It gives way to the screen's
 * own empty state («nada pendiente», «sin resultados»). The account screens keep the shared design and carry none.
 */
export const ADMIN_ART: Partial<Record<AdminRoute, IllustrationName>> = {
  dashboard: "adminPanel", templates: "cardFan", eventTypes: "shapesGrid", categories: "tagPair", giftIdeas: "hostGifts", geography: "globePin",
  verification: "verifying", moderation: "shieldCheck", reports: "flagReport", products: "productBox", users: "peopleGroup",
  organizations: "orgBuilding", partners: "provider", metrics: "growthChart", operations: "gaugeDial"
};
