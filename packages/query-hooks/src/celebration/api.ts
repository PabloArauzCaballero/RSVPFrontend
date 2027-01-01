import type { ApiClient } from "@rsvp/api-client";
import type {
  AuditEntry, Celebration, CelebrationAutoTranslations, CelebrationPatch, CreateCelebrationInput, DuplicateCelebrationInput, GiftCountSummary, GuestCountSummary, EventTypeDefinition, Items, MediaAsset, MediaList, MediaQuota, PresignInput, EmbedIntent, ResolvedEmbed, PublicPageStatus, PublishCheck,
  PublicGalleryImage, SettingsPatch, Template, TemplateInput, TranslatedEventType, UploadIntent
} from "./types.js";

/**
 * Every Celebration and Template/Media call the host and admin screens make. Writes send the
 * version the user edited as If-Match, so a concurrent edit answers 409 instead of
 * overwriting someone else's work.
 */

const ifMatch = (version: number): HeadersInit => ({ "if-match": `"${version}"` });
const languageHeader = (locale?: string): HeadersInit => (locale ? { "accept-language": locale } : {});
const BASE = "/celebrations";
const MEDIA = "/media";

export interface Versioned { readonly id: string; readonly version: number }

/** Both batch summaries answer for at most this many celebrations per call (422 above it). */
export const SUMMARY_BATCH = 50;

async function batched<TRow>(client: ApiClient, path: string, ids: readonly string[]): Promise<readonly TRow[]> {
  const groups: string[][] = [];
  for (let start = 0; start < ids.length; start += SUMMARY_BATCH) groups.push(ids.slice(start, start + SUMMARY_BATCH));
  const answers = await Promise.all(groups.map((group) => client.request<Items<TRow>>(`${path}?celebrationIds=${group.map(encodeURIComponent).join(",")}`)));
  return answers.flatMap((answer) => answer.items);
}

export function celebrationApi(client: ApiClient) {
  const mutate = <TBody>(path: string, method: "PATCH" | "PUT" | "POST" | "DELETE", target: Versioned, body?: TBody) =>
    client.request<Celebration, TBody>(path, { method, headers: ifMatch(target.version), ...(body === undefined ? {} : { body }) });
  return {
    list: (options: { readonly archived?: boolean } = {}) => client.request<Items<Celebration>>(`${BASE}?limit=100${options.archived ? "&archived=true" : ""}`),
    /** Confirmed people per celebration (guest-rsvp), one call per 50 ids. An id the actor does not manage is simply absent. */
    guestSummaries: (ids: readonly string[]) => batched<GuestCountSummary>(client, "/guests/celebrations/summary", ids),
    /** Gifts a guest sees per celebration (gift-list), one call per 50 ids. */
    giftSummaries: (ids: readonly string[]) => batched<GiftCountSummary>(client, "/gifts/celebrations/summary", ids),
    /** `idempotencyKey` makes a retry (or a double tap) after a lost answer replay the same copy instead of creating a second one. */
    duplicate: (id: string, input: DuplicateCelebrationInput, idempotencyKey?: string) => client.request<Celebration, DuplicateCelebrationInput>(`${BASE}/${id}/duplicate`, { method: "POST", body: input, ...(idempotencyKey ? { headers: { "idempotency-key": idempotencyKey } } : {}) }),
    get: (id: string) => client.request<Celebration>(`${BASE}/${id}`),
    create: (input: CreateCelebrationInput) => client.request<Celebration, CreateCelebrationInput>(BASE, { method: "POST", body: input }),
    edit: (target: Versioned, patch: CelebrationPatch) => mutate(`${BASE}/${target.id}`, "PATCH", target, patch),
    updateSettings: (target: Versioned, patch: SettingsPatch) => mutate(`${BASE}/${target.id}/settings`, "PUT", target, patch),
    assignType: (target: Versioned, eventTypeCode: string) => mutate(`${BASE}/${target.id}/event-type`, "PUT", target, { eventTypeCode }),
    selectTemplate: (target: Versioned, templateId: string) => mutate(`${BASE}/${target.id}/template`, "PUT", target, { templateId }),
    setCollaborator: (target: Versioned, userId: string, role: "CO_HOST" | "VIEWER") => mutate(`${BASE}/${target.id}/collaborators/${userId}`, "PUT", target, { role }),
    removeCollaborator: (target: Versioned, userId: string) => mutate(`${BASE}/${target.id}/collaborators/${userId}`, "DELETE", target),
    publishCheck: (id: string) => client.request<PublishCheck>(`${BASE}/${id}/publish-check`),
    /** Never cached by the server (no-store): the publish screen polls it while the page is being built or withdrawn. */
    publicPage: (id: string, signal?: AbortSignal) => client.request<PublicPageStatus>(`${BASE}/${id}/public-page`, { signal }),
    /** L3 (1.15.0) · what the engine translated, per language. no-store on the server; 404 when the celebration is not yours. */
    autoTranslations: (id: string, signal?: AbortSignal) => client.request<CelebrationAutoTranslations>(`${BASE}/${id}/auto-translations`, { signal }),
    publish: (target: Versioned) => mutate(`${BASE}/${target.id}/publish`, "POST", target),
    unpublish: (target: Versioned, reason: string | null) => mutate(`${BASE}/${target.id}/unpublish`, "POST", target, { reason }),
    archive: (target: Versioned) => mutate(`${BASE}/${target.id}/archive`, "POST", target),
    unarchive: (target: Versioned) => mutate(`${BASE}/${target.id}/unarchive`, "POST", target),
    audit: (id: string) => client.request<Items<AuditEntry>>(`${BASE}/${id}/audit`),
    eventTypes: (locale?: string) => client.request<Items<TranslatedEventType>>(`${BASE}/event-types`, { auth: false, headers: languageHeader(locale) }),
    eventType: (code: string, locale?: string) => client.request<TranslatedEventType>(`${BASE}/event-types/${code}`, { auth: false, headers: languageHeader(locale) }),
    adminEventTypes: () => client.request<Items<EventTypeDefinition>>(`${BASE}/admin/event-types`),
    upsertEventType: ({ code, ...definition }: EventTypeDefinition) => client.request<EventTypeDefinition, Omit<EventTypeDefinition, "code">>(`${BASE}/admin/event-types/${code}`, { method: "PUT", body: definition }),
    replayPublicProjection: () => client.request<{ readonly applied: number }>(`${BASE}/admin/projections/public/replay`, { method: "POST" })
  } as const;
}

export function templateApi(client: ApiClient) {
  const transition = (template: Versioned, action: "publish" | "archive") =>
    client.request<Template>(`${MEDIA}/templates/${template.id}/${action}`, { method: "POST", headers: ifMatch(template.version) });
  return {
    compatible: (tags: readonly string[]) => client.request<Items<Template>>(`${MEDIA}/templates?eventTypeTags=${encodeURIComponent(tags.join(","))}`, { auth: false }),
    get: (id: string) => client.request<Template>(`${MEDIA}/templates/${id}`, { auth: false }),
    all: () => client.request<Items<Template>>(`${MEDIA}/admin/templates`),
    create: (input: TemplateInput) => client.request<Template, TemplateInput>(`${MEDIA}/templates`, { method: "POST", body: input }),
    edit: (template: Versioned, patch: Partial<TemplateInput>) => client.request<Template, Partial<TemplateInput>>(`${MEDIA}/templates/${template.id}`, { method: "PATCH", body: patch, headers: ifMatch(template.version) }),
    publish: (template: Versioned) => transition(template, "publish"),
    archive: (template: Versioned) => transition(template, "archive")
  } as const;
}

export function mediaApi(client: ApiClient) {
  return {
    presign: (input: PresignInput) =>
      client.request<UploadIntent, PresignInput>(`${MEDIA}/uploads/presign`, { method: "POST", body: input }),
    complete: (assetId: string) => client.request<MediaAsset>(`${MEDIA}/uploads/${assetId}/complete`, { method: "POST" }),
    list: (celebrationId: string, signal?: AbortSignal) => client.request<MediaList>(`${MEDIA}/celebrations/${celebrationId}/assets`, { signal }),
    usage: (celebrationId: string, signal?: AbortSignal) => client.request<MediaQuota>(`${MEDIA}/celebrations/${celebrationId}/media-usage`, { signal }),
    /** POST /media/embeds/resolve: a pasted link to the one embed the invitation may load, or 422 EMBED_NOT_ALLOWED. */
    resolveEmbed: (url: string, intent?: EmbedIntent) => client.request<ResolvedEmbed, { readonly url: string; readonly intent?: EmbedIntent }>(`${MEDIA}/embeds/resolve`, { method: "POST", body: { url, intent } }),
    reorder: (celebrationId: string, assetIds: readonly string[], coverAssetId: string | null) =>
      client.request<Items<MediaAsset>, { readonly assetIds: readonly string[]; readonly coverAssetId: string | null }>(`${MEDIA}/celebrations/${celebrationId}/assets/order`, { method: "PUT", body: { assetIds, coverAssetId } }),
    remove: (assetId: string) => client.request<void>(`${MEDIA}/assets/${assetId}`, { method: "DELETE" }),
    /** GET /media/public/celebrations/{id}/assets: the processed photos of a published celebration, read without a session. */
    publicGallery: (celebrationId: string, signal?: AbortSignal) =>
      client.request<Items<PublicGalleryImage>>(`${MEDIA}/public/celebrations/${encodeURIComponent(celebrationId)}/assets`, { auth: false, signal })
  } as const;
}
