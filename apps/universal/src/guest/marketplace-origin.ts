import { MARKETPLACE_ORIGIN_KEY, parseMarketplaceOrigin, quoteOriginFrom, type MarketplaceOrigin } from "@rsvp/query-hooks";

/**
 * Where the guest came from, for the partner's page and the quote that follow. The public site keeps it in the tab's sessionStorage
 * (`MARKETPLACE_ORIGIN_KEY`); the app has no tab, so it keeps the same JSON in memory, which dies with the app and is validated by the same
 * parser (a UUID, fresh, never from the future). It holds the celebration's public id and address, its type and the instant: never a guest id, a link or a token.
 */
let held: string | null = null;

export function rememberMarketplaceOrigin(origin: { readonly celebrationId: string; readonly eventType?: string | undefined; readonly slug?: string | undefined }, now: number = Date.now()): void {
  held = JSON.stringify({ celebrationId: origin.celebrationId, at: now, ...(origin.eventType ? { eventType: origin.eventType } : {}), ...(origin.slug ? { slug: origin.slug } : {}) });
}
export const readMarketplaceOrigin = (now: number = Date.now()): MarketplaceOrigin | undefined => parseMarketplaceOrigin(held, now);
export const forgetMarketplaceOrigin = (): void => { held = null; };
/** What POST /providers/{id}/quotes takes as `origin` when the guest came from the tab; undefined otherwise. */
export const currentQuoteOrigin = (now: number = Date.now()): ReturnType<typeof quoteOriginFrom> => quoteOriginFrom(readMarketplaceOrigin(now));
/** The storage key the site uses; here only so a test can say both surfaces keep the same record. */
export const ORIGIN_KEY = MARKETPLACE_ORIGIN_KEY;
