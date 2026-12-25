import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import { cachePolicy, retryTransient } from "../policy.js";
import { queryKeys } from "../keys.js";
import { invalidation } from "../invalidation.js";
import { shownBy } from "../offline/connection.js";
import { celebrationApi, mediaApi, templateApi, type Versioned } from "./api.js";
import { uploadToPresignedUrl } from "../media/upload.js";
import { isProcessingStuck, processingAge } from "./processing-age.js";
import type { EmbedIntent, Celebration, CelebrationAutoTranslations, CelebrationPatch, CreateCelebrationInput, DuplicateCelebrationInput, EventTypeDefinition, MediaAsset, MediaPurpose, SettingsPatch, TemplateInput } from "./types.js";

export * from "./types.js";
export * from "./api.js";
export * from "./use-publish.js";

function useInvalidate(): (keys: readonly QueryKey[]) => Promise<void> {
  const queryClient = useQueryClient();
  return async (keys) => { await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))); };
}

/**
 * `fromList` (AN-13): while its own answer comes, the celebration as «Mis celebraciones» already has it (the contract gives the same shape), so what
 * depends on it is asked at once instead of one answer later. Only for a screen that shows: a form waits for the answer, which has the latest version.
 */
export function useCelebration<T = Celebration>(client: ApiClient, id: string, { fromList = false }: { readonly fromList?: boolean } = {}) {
  const queryClient = useQueryClient();
  const listed = (): Celebration | undefined => queryClient.getQueryData<{ readonly items?: readonly Celebration[] }>(queryKeys.celebration.all)?.items?.find((item) => item.id === id);
  return useQuery<T>({
    queryKey: queryKeys.celebration.detail(id), queryFn: () => client.request<T>(`/celebrations/${id}`), ...cachePolicy.celebration, enabled: Boolean(id),
    // `T` is the celebration as the caller names it; React Query cannot know that it is never a function.
    ...(fromList ? { placeholderData: listed as () => undefined } : {})
  });
}
export function usePublicCelebration<T>(client: ApiClient, slug: string) {
  return useQuery({ queryKey: queryKeys.celebration.public(slug), queryFn: () => client.request<T>(`/celebrations/public/${slug}`, { auth: false }), ...cachePolicy.celebration, enabled: Boolean(slug) });
}
/** One language tag (es-BO, pt-BR…): it also goes as `?lang=` (1.15.0), which wins over Accept-Language; a language the celebration lacks falls back on the server. */
const SINGLE_LANGUAGE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
export function publicInvitationPath(slug: string, language: string): string {
  const path = `/celebrations/public/${encodeURIComponent(slug)}`;
  return SINGLE_LANGUAGE.test(language) ? `${path}?lang=${encodeURIComponent(language)}` : path;
}
/**
 * GET /celebrations/public/{slug} in the language the guest reads (Accept-Language), as the public site loads it.
 * A 404 is the answer for an unpublished or unknown slug, so it is not retried.
 */
export function usePublicInvitation<T>(client: ApiClient, slug: string, language: string) {
  return useQuery({
    queryKey: queryKeys.celebration.publicIn(slug, language),
    queryFn: ({ signal }) => client.request<T>(publicInvitationPath(slug, language), { auth: false, signal, headers: language ? { "accept-language": language } : {} }),
    ...cachePolicy.celebration, enabled: Boolean(slug), retry: retryTransient
  });
}
/** While a language is being translated the server answers again within seconds; READY, UNAVAILABLE and ORIGINAL do not change by themselves. */
export const AUTO_TRANSLATION_POLL_MS = 5_000;
export const isTranslating = (data: CelebrationAutoTranslations | undefined): boolean => Array.isArray(data?.locales) && data.locales.some((entry) => entry.status === "TRANSLATING");
/**
 * L3 · the automatic translation of a celebration (GET /celebrations/{id}/auto-translations, 1.15.0). Polls only while a language is TRANSLATING.
 * Only informs the screen: a failure (an older server without the route answers 404) is not retried and callers render without it.
 */
export function useAutoTranslations(client: ApiClient, celebrationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.celebration.autoTranslations(celebrationId ?? ""),
    queryFn: ({ signal }) => celebrationApi(client).autoTranslations(celebrationId ?? "", signal),
    enabled: Boolean(celebrationId), staleTime: 0, gcTime: cachePolicy.celebration.gcTime, retry: false,
    refetchInterval: (query) => (isTranslating(query.state.data) ? AUTO_TRANSLATION_POLL_MS : false)
  });
}
/** Photos of a published celebration. Only dresses the page: callers render without it when it fails. */
export function usePublicGallery(client: ApiClient, celebrationId: string | undefined) {
  return useQuery({ queryKey: queryKeys.media.publicGallery(celebrationId ?? ""), queryFn: ({ signal }) => mediaApi(client).publicGallery(celebrationId ?? "", signal), ...cachePolicy.celebration, enabled: Boolean(celebrationId), retry: false });
}

export function useMyCelebrations(client: ApiClient, options: { readonly enabled?: boolean } = {}) {
  return useQuery({ queryKey: queryKeys.celebration.all, queryFn: () => celebrationApi(client).list(), ...cachePolicy.celebration, enabled: options.enabled ?? true });
}
/** The celebrations the host archived (GET /celebrations?archived=true): the view that lets them bring one back. */
export function useArchivedCelebrations(client: ApiClient, options: { readonly enabled?: boolean } = {}) {
  return useQuery({ queryKey: queryKeys.celebration.archived, queryFn: () => celebrationApi(client).list({ archived: true }), ...cachePolicy.celebration, enabled: options.enabled ?? true });
}
/** Confirmed people per celebration. The table still shows its rows when this fails: the number just reads as unknown. */
export function useCelebrationGuestCounts(client: ApiClient, ids: readonly string[]) {
  return useQuery({ queryKey: queryKeys.celebration.guestCounts(ids), queryFn: () => celebrationApi(client).guestSummaries(ids), ...cachePolicy.celebration, enabled: ids.length > 0, retry: false, placeholderData: keepPreviousData });
}
/** Gifts per celebration, same rule: a failure leaves the rows and an unknown number. */
export function useCelebrationGiftCounts(client: ApiClient, ids: readonly string[]) {
  return useQuery({ queryKey: queryKeys.celebration.giftCounts(ids), queryFn: () => celebrationApi(client).giftSummaries(ids), ...cachePolicy.celebration, enabled: ids.length > 0, retry: false, placeholderData: keepPreviousData });
}
/** Reuses a celebration as the base of a new draft. The new one appears in the list, so the lists refetch. */
export function useDuplicateCelebration(client: ApiClient) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ id, input, idempotencyKey }: { readonly id: string; readonly input: DuplicateCelebrationInput; readonly idempotencyKey?: string }) => celebrationApi(client).duplicate(id, input, idempotencyKey), onSuccess: () => invalidate(invalidation.celebrationCreated()) });
}
/** Archives or brings back a celebration from the table: both lists (active and archived) change, so the whole celebrations family refetches. */
export function useSetArchived(client: ApiClient) {
  const invalidate = useInvalidate();
  return useMutation({
    ...shownBy(queryKeys.celebration.archived),
    mutationFn: ({ target, archived }: { readonly target: Versioned; readonly archived: boolean }) => (archived ? celebrationApi(client).archive(target) : celebrationApi(client).unarchive(target)),
    onSuccess: (_celebration, { target }) => invalidate(invalidation.celebrationChanged(target.id))
  });
}
export function useCreateCelebration<TResponse = Celebration, TInput = CreateCelebrationInput>(client: ApiClient) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (input: TInput) => client.request<TResponse, TInput>("/celebrations", { method: "POST", body: input }), onSuccess: () => invalidate(invalidation.celebrationCreated()) });
}

/** Content editor save. A 409 means someone else saved first; the form keeps what the user typed. */
export function useEditCelebration(client: ApiClient, id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ target, patch }: { readonly target: Versioned; readonly patch: CelebrationPatch }) => celebrationApi(client).edit(target, patch), onSuccess: () => invalidate(invalidation.celebrationChanged(id)) });
}
export function useUpdateSettings(client: ApiClient, id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ target, patch }: { readonly target: Versioned; readonly patch: SettingsPatch }) => celebrationApi(client).updateSettings(target, patch), onSuccess: () => invalidate(invalidation.celebrationChanged(id)) });
}
export function useAssignEventType(client: ApiClient, id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ target, code }: { readonly target: Versioned; readonly code: string }) => celebrationApi(client).assignType(target, code), onSuccess: () => invalidate(invalidation.celebrationChanged(id)) });
}
export function useSelectTemplate(client: ApiClient, id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ target, templateId }: { readonly target: Versioned; readonly templateId: string }) => celebrationApi(client).selectTemplate(target, templateId), onSuccess: () => invalidate(invalidation.celebrationChanged(id)) });
}
/** Grants or changes a collaborator's role (CO_HOST edits, VIEWER only reads). Sends the version as If-Match. */
export function useSetCollaborator(client: ApiClient, id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ target, userId, role }: { readonly target: Versioned; readonly userId: string; readonly role: "CO_HOST" | "VIEWER" }) => celebrationApi(client).setCollaborator(target, userId, role), onSuccess: () => invalidate(invalidation.celebrationChanged(id)) });
}
export function useRemoveCollaborator(client: ApiClient, id: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ target, userId }: { readonly target: Versioned; readonly userId: string }) => celebrationApi(client).removeCollaborator(target, userId), onSuccess: () => invalidate(invalidation.celebrationChanged(id)) });
}
export function useAuditLog(client: ApiClient, id: string) {
  return useQuery({ queryKey: queryKeys.celebration.audit(id), queryFn: () => celebrationApi(client).audit(id), ...cachePolicy.celebration, enabled: Boolean(id) });
}

export function useEventTypes(client: ApiClient, locale: string) {
  return useQuery({ queryKey: queryKeys.eventType.list(locale), queryFn: () => celebrationApi(client).eventTypes(locale), ...cachePolicy.provider });
}
export function useAdminEventTypes(client: ApiClient) {
  return useQuery({ queryKey: queryKeys.eventType.admin, queryFn: () => celebrationApi(client).adminEventTypes(), ...cachePolicy.celebration });
}
export function useUpsertEventType(client: ApiClient) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (definition: EventTypeDefinition) => celebrationApi(client).upsertEventType(definition), onSuccess: () => invalidate(invalidation.eventTypesChanged()) });
}

export function useCompatibleTemplates(client: ApiClient, tags: readonly string[]) {
  const key = [...tags].sort().join(",");
  return useQuery({ queryKey: queryKeys.template.compatible(key), queryFn: () => templateApi(client).compatible(tags), ...cachePolicy.provider, enabled: Boolean(tags.length) });
}
export function useTemplate(client: ApiClient, id: string | null) {
  return useQuery({ queryKey: queryKeys.template.detail(id ?? ""), queryFn: () => templateApi(client).get(id ?? ""), ...cachePolicy.provider, enabled: Boolean(id) });
}
export function useAdminTemplates(client: ApiClient) {
  return useQuery({ queryKey: queryKeys.template.admin, queryFn: () => templateApi(client).all(), ...cachePolicy.celebration });
}
export function useSaveTemplate(client: ApiClient) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ target, input }: { readonly target?: Versioned; readonly input: TemplateInput }) => (target ? templateApi(client).edit(target, input) : templateApi(client).create(input)),
    onSuccess: () => invalidate(invalidation.templatesChanged())
  });
}
export function useTemplateTransition(client: ApiClient) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ target, action }: { readonly target: Versioned; readonly action: "publish" | "archive" }) => (action === "publish" ? templateApi(client).publish(target) : templateApi(client).archive(target)),
    onSuccess: () => invalidate(invalidation.templatesChanged())
  });
}

export const MEDIA_PROCESSING_INTERVAL_MS = 2_000;
export const MEDIA_PROCESSING_SLOW_INTERVAL_MS = 5_000;
export const MEDIA_PROCESSING_SLOW_AFTER_MS = 60_000;
export { MEDIA_PROCESSING_ABANDONED_MS, MEDIA_PROCESSING_STALE_MS } from "./processing-age.js";
const MEDIA_URL_STABLE_MS = 5 * 60_000;

function mediaUrlKey(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return url;
  }
}

const stableUrlObservedAt = new Map<string, number>();

/** Whether a photo in PROCESSING counts as stuck, as of the latest server answer (see processing-age.ts). */
export function isMediaProcessingStuck(celebrationId: string, asset: Pick<MediaAsset, "id"> & { readonly createdAt?: unknown }, wallNow = Date.now()): boolean {
  return isProcessingStuck(processingAge.ageMs(celebrationId, asset.id), asset.createdAt, wallNow);
}

/** The photos of the gallery and its cover. Backgrounds, logos and the rest share the list but are not gallery photos, and
 * reordering refuses them (the server asks for exactly the gallery ones). An older server sends no purpose: those are photos. */
export function isGalleryAsset(asset: Pick<MediaAsset, "purpose">): boolean {
  return asset.purpose === undefined || asset.purpose === "gallery" || asset.purpose === "cover";
}

export function useMediaAssets(client: ApiClient, celebrationId: string) {
  return useQuery({
    queryKey: queryKeys.media.list(celebrationId),
    queryFn: async ({ signal }) => {
      const list = await mediaApi(client).list(celebrationId, signal);
      processingAge.observe(celebrationId, (list.items ?? []).filter((asset) => asset.status === "PROCESSING").map((asset) => asset.id));
      return list;
    },
    ...cachePolicy.celebration, enabled: Boolean(celebrationId),
    // Presigned GET URLs rotate their signature on every poll; keep the loaded URL stable while the object path is unchanged
    // so existing photos never reload or flicker while another upload is still PROCESSING.
    structuralSharing: (prev, next) => {
      const list = next as { readonly items?: readonly MediaAsset[] } | undefined;
      if (!list?.items) return next;
      const previous = prev as { readonly items?: readonly MediaAsset[] } | undefined;
      const prevById = new Map((previous?.items ?? []).map((asset) => [asset.id, asset]));
      const now = Date.now();
      const prefix = `${celebrationId}:`;
      const activeKeys = new Set<string>();
      const items = list.items.map((asset) => {
        if (asset.status !== "PROCESSED" || !asset.variants) return asset;
        const prevAsset = prevById.get(asset.id);
        let changed = false;
        const stabilized: Record<string, string> = {};
        for (const [name, url] of Object.entries(asset.variants)) {
          if (!url) continue;
          const cacheKey = `${prefix}${asset.id}:${name}`;
          activeKeys.add(cacheKey);
          const prevUrl = prevAsset?.variants?.[name as keyof MediaAsset["variants"]];
          const observedAt = stableUrlObservedAt.get(cacheKey);
          if (prevUrl && mediaUrlKey(prevUrl) === mediaUrlKey(url) && observedAt !== undefined && now - observedAt < MEDIA_URL_STABLE_MS) {
            stabilized[name] = prevUrl;
            if (prevUrl !== url) changed = true;
          } else {
            stableUrlObservedAt.set(cacheKey, now);
            stabilized[name] = url;
          }
        }
        return changed ? { ...asset, variants: stabilized } : asset;
      });
      for (const cacheKey of stableUrlObservedAt.keys()) {
        if (cacheKey.startsWith(prefix) && !activeKeys.has(cacheKey)) stableUrlObservedAt.delete(cacheKey);
      }
      return { ...list, items };
    },
    // /complete returns 202 PROCESSING. Poll quickly at first, back off after 1 min, and stop once all processing assets are stale
    // so a stuck backend job can never trap the client in an infinite refresh loop.
    refetchInterval: (query) => {
      if (query.state.error) return false;
      const processing = (query.state.data?.items ?? []).filter((asset) => asset.status === "PROCESSING");
      const waiting = processing.filter((asset) => !isMediaProcessingStuck(celebrationId, asset));
      if (waiting.length === 0) return false;
      const newestAge = Math.min(...waiting.map((asset) => processingAge.ageMs(celebrationId, asset.id)));
      return newestAge >= MEDIA_PROCESSING_SLOW_AFTER_MS ? MEDIA_PROCESSING_SLOW_INTERVAL_MS : MEDIA_PROCESSING_INTERVAL_MS;
    },
    refetchIntervalInBackground: false
  });
}

export interface UploadInput {
  readonly file: Blob;
  readonly filename: string;
  readonly onProgress: (fraction: number) => void;
  readonly purpose?: MediaPurpose;
  readonly rightsNoticeVersion?: string | null;
  readonly signal?: AbortSignal;
  /** The type and size the picker reported, when the Blob does not carry them (a browser leaves the type of a HEIC empty). */
  readonly contentType?: string;
  readonly size?: number;
}

/** presign (validated by the server first) → PUT to object storage → complete (variants). */
export function useUploadMedia(client: ApiClient, celebrationId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ file, filename, onProgress, purpose, rightsNoticeVersion, contentType, size }: UploadInput): Promise<MediaAsset> => {
      const media = mediaApi(client);
      const intent = await media.presign({ celebrationId, filename, contentType: contentType || file.type, sizeBytes: size ?? file.size, ...(purpose ? { purpose } : {}), ...(rightsNoticeVersion ? { rightsNoticeVersion } : {}) });
      await uploadToPresignedUrl(intent, file, onProgress);
      return media.complete(intent.assetId);
    },
    onSuccess: () => invalidate(invalidation.mediaChanged(celebrationId))
  });
}
/** Quota used and left by the celebration (100 files / 500 MiB by default). The list also carries it as `usage`. */
export function useMediaUsage(client: ApiClient, celebrationId: string) {
  return useQuery({ queryKey: [...queryKeys.media.list(celebrationId), "usage"] as const, queryFn: ({ signal }) => mediaApi(client).usage(celebrationId, signal), ...cachePolicy.celebration, enabled: Boolean(celebrationId) });
}
/** Turns a pasted link into the embed the invitation may load. A 422 means the link is off the allowlist. */
export function useResolveEmbed(client: ApiClient) {
  return useMutation({ mutationFn: ({ url, intent }: { readonly url: string; readonly intent?: EmbedIntent }) => mediaApi(client).resolveEmbed(url, intent) });
}
export function useReorderMedia(client: ApiClient, celebrationId: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: ({ assetIds, coverAssetId }: { readonly assetIds: readonly string[]; readonly coverAssetId: string | null }) => mediaApi(client).reorder(celebrationId, assetIds, coverAssetId), onSuccess: () => invalidate(invalidation.mediaChanged(celebrationId)) });
}
export function useDeleteMedia(client: ApiClient, celebrationId: string) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (assetId: string) => mediaApi(client).remove(assetId), onSuccess: () => invalidate(invalidation.mediaChanged(celebrationId)) });
}
