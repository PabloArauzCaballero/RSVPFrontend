export const queryKeys = {
  celebration: {
    all: ["celebrations"] as const,
    archived: ["celebrations", "archived"] as const,
    guestCountsAll: ["celebrations", "guest-counts"] as const,
    giftCountsAll: ["celebrations", "gift-counts"] as const,
    guestCounts: (ids: readonly string[]) => ["celebrations", "guest-counts", [...ids].sort().join(",")] as const,
    giftCounts: (ids: readonly string[]) => ["celebrations", "gift-counts", [...ids].sort().join(",")] as const,
    detail: (id: string) => ["celebrations", id] as const,
    public: (slug: string) => ["celebrations", "public", slug] as const,
    /** The same public read in one language: a child of `public(slug)`, so invalidating the slug refreshes every language. */
    publicIn: (slug: string, language: string) => ["celebrations", "public", slug, language] as const,
    publishCheck: (id: string) => ["celebrations", id, "publish-check"] as const,
    publicPage: (id: string) => ["celebrations", id, "public-page"] as const,
    audit: (id: string) => ["celebrations", id, "audit"] as const,
    /** L3: a child of `detail(id)`, so every edit of the celebration (which re-queues the translation) refreshes it. */
    autoTranslations: (id: string) => ["celebrations", id, "auto-translations"] as const
  },
  eventType: { all: ["event-types"] as const, list: (locale: string) => ["event-types", locale] as const, admin: ["event-types", "admin"] as const },
  template: { all: ["templates"] as const, compatible: (tags: string) => ["templates", "compatible", tags] as const, detail: (id: string) => ["templates", id] as const, admin: ["templates", "admin"] as const },
  design: { celebration: (celebrationId: string) => ["designs", "celebration", celebrationId] as const, versions: (designId: string) => ["designs", designId, "versions"] as const },
  media: { list: (celebrationId: string) => ["media", celebrationId] as const, publicGallery: (celebrationId: string) => ["media", "public", celebrationId] as const },
  // The guest token never appears in a key: `rsvp` is keyed by celebration + a non-reversible fingerprint.
  guest: {
    all: ["guests"] as const,
    list: (celebrationId: string, filters?: unknown) => ["guests", celebrationId, "list", filters ?? null] as const,
    /** AN-2 · all the pages in one answer. Under `lists`, so whatever refreshes the list refreshes it too. */
    whole: (celebrationId: string) => ["guests", celebrationId, "list", "whole"] as const,
    lists: (celebrationId: string) => ["guests", celebrationId, "list"] as const,
    detail: (celebrationId: string, guestId: string) => ["guests", celebrationId, "detail", guestId] as const,
    linkStatus: (celebrationId: string, guestId: string) => ["guests", celebrationId, "detail", guestId, "link"] as const,
    summary: (celebrationId: string) => ["guests", celebrationId, "summary"] as const,
    groups: (celebrationId: string) => ["guests", celebrationId, "groups"] as const,
    companionRequests: (celebrationId: string) => ["guests", celebrationId, "companion-requests"] as const,
    rsvps: (celebrationId: string) => ["guests", celebrationId, "rsvps"] as const,
    emailStatus: (celebrationId: string) => ["guests", celebrationId, "email-status"] as const,
    /** Not server data: `sessionImportKeys`. Outside `["guests", …]` so invalidating the guests never touches it. */
    importKeys: (celebrationId: string) => ["guest-import-keys", celebrationId] as const,
    rsvp: (celebrationId: string, fingerprint: string) => ["guests", "rsvp", celebrationId, fingerprint] as const
  },
  identity: { organizations: ["identity", "organizations"] as const, organization: (id: string) => ["identity", "organizations", id] as const, invitations: (id: string) => ["identity", "organizations", id, "invitations"] as const, myInvitations: ["identity", "invitations"] as const, me: ["identity", "me"] as const, devices: ["identity", "devices"] as const },
  gift: { all: ["gifts"] as const, list: (celebrationId: string) => ["gifts", celebrationId] as const },
  provider: { all: ["providers"] as const, calendar: (providerId: string) => ["providers", providerId, "calendar"] as const, search: (params: string) => ["providers", "search", params] as const },
  notification: { all: ["notifications"] as const, preferences: (celebrationId: string) => ["notifications", celebrationId, "preferences"] as const, inbox: (celebrationId: string) => ["notifications", celebrationId, "inbox"] as const, devices: (celebrationId: string) => ["notifications", celebrationId, "devices"] as const }
} as const;
