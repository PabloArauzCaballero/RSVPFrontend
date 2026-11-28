"use client";

import { useEffect, useState } from "react";
import { MARKETPLACE_ORIGIN_KEY, parseMarketplaceOrigin } from "@rsvp/query-hooks";

/**
 * On the partner's page: when this tab came from the vendors tab of a celebration (a fresh, well-formed origin in sessionStorage that names the
 * celebration's public address), the way back to that invitation. The page itself stays static and indexable: the server renders nothing and without an origin
 * (a search engine, a shared link, a private window) nothing appears. The address is built here from the stored slug, which is validated as a slug: it
 * never carries a guest, a token or a query beyond the language.
 */
export function BackToInvitation({ label, lang }: { readonly label: string; readonly lang: string }) {
  const [slug, setSlug] = useState<string | undefined>(undefined);
  useEffect(() => {
    try { setSlug(parseMarketplaceOrigin(window.sessionStorage.getItem(MARKETPLACE_ORIGIN_KEY), Date.now())?.slug); } catch { setSlug(undefined); }
  }, []);
  if (!slug) return null;
  return (
    <p className="partner-back">
      <a href={`/c/${encodeURIComponent(slug)}?lang=${encodeURIComponent(lang)}`} data-link-kind="internal" data-testid="partner-back-to-invitation">{label}</a>
    </p>
  );
}
