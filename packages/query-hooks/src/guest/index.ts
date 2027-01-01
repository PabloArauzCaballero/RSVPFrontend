import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ApiClient } from "@rsvp/api-client";
import { cachePolicy, retryTransient } from "../policy.js";
import { useScreenActive } from "../screen-activity.js";
import { queryKeys } from "../keys.js";
import { invalidation } from "../invalidation.js";
import { forgetSavedGuests } from "../offline/snapshot.js";
import { usePublicCelebration } from "../celebration/index.js";
import { guestAccessApi, hostGuestsApi, hostNotificationsApi } from "./api.js";
import { GUEST_LIST_PAGE, readWholeGuestList } from "./whole-list.js";
import { classifyRsvpError, tokenFingerprint } from "./rsvp-flow.js";
import type { CompanionDecision, PublicCelebrationRef, RegisterGuestInput, RsvpResponse, RsvpState, UnregisteredConfirmation } from "./types.js";

export * from "./import-keys.js";
export * from "./types.js";
export * from "./rsvp-flow.js";
export * from "./api.js";
export * from "./csv.js";
export * from "./email-invitations.js";
export * from "./message-templates.js";
export * from "./whatsapp-invitations.js";
export * from "./whole-list.js";

const refetchAll = (queryClient: ReturnType<typeof useQueryClient>, keys: readonly (readonly unknown[])[]) => Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));


/** GET /celebrations/public/{slug}: the real public read that turns a slug into a celebrationId (never the deprecated slug helper). */
export function useCelebrationBySlug<TView extends PublicCelebrationRef = PublicCelebrationRef>(client: ApiClient, slug: string) {
  return usePublicCelebration<TView>(client, slug);
}

/** GET /rsvp/celebrations/{id}/guest: the allowed companions of this credential (also proves the token is valid). */
export function useGuestResource(client: ApiClient, celebrationId: string | undefined, token: string) {
  return useQuery({
    queryKey: ["guests", "resource", celebrationId ?? "", tokenFingerprint(token)] as const,
    queryFn: ({ signal }) => guestAccessApi(client).resource(celebrationId ?? "", token, signal),
    enabled: Boolean(celebrationId && token), staleTime: 60_000, gcTime: 0, retry: retryTransient
  });
}

/** GET /rsvp/celebrations/{id}/rsvp with the personal token as Bearer. Never cached beyond the session (gcTime 0) and keyed without the token. */
export function useGuestRsvp(client: ApiClient, celebrationId: string | undefined, token: string) {
  return useQuery({
    queryKey: queryKeys.guest.rsvp(celebrationId ?? "", tokenFingerprint(token)),
    queryFn: ({ signal }) => guestAccessApi(client).read(celebrationId ?? "", token, signal),
    enabled: Boolean(celebrationId && token),
    staleTime: 0, gcTime: 0, retry: retryTransient
  });
}

export interface SaveRsvpVariables {
  /** The state the form was opened with: PENDING means the first answer (POST), anything else an edit (PATCH). */
  readonly current: RsvpState;
  readonly input: RsvpResponse;
  /** One key per submit intent, reused on every retry of the same draft so a lost response never duplicates the RSVP. */
  readonly idempotencyKey: string;
}

export function useSaveGuestRsvp(client: ApiClient, celebrationId: string, token: string) {
  const queryClient = useQueryClient();
  const fingerprint = tokenFingerprint(token);
  return useMutation({
    mutationFn: async ({ current, input, idempotencyKey }: SaveRsvpVariables): Promise<RsvpState> => {
      const api = guestAccessApi(client);
      if (current.status !== "PENDING") return api.update(celebrationId, token, input, idempotencyKey);
      try { return await api.create(celebrationId, token, input, idempotencyKey); }
      catch (error) {
        // Answered from another tab/device in the meantime: the create is superseded, apply it as an edit.
        if (classifyRsvpError(error).kind === "exists") return api.update(celebrationId, token, input, idempotencyKey);
        throw error;
      }
    },
    retry: false,
    onSuccess: (state) => { queryClient.setQueryData(queryKeys.guest.rsvp(celebrationId, fingerprint), state); }
  });
}

export interface RegisterUnregisteredVariables { readonly input: UnregisteredConfirmation; readonly idempotencyKey: string }
/** Public registration. The receipt's one-time token is returned to the caller and never persisted by the hook. */
export function useRegisterUnregistered(client: ApiClient, celebrationId: string) {
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: RegisterUnregisteredVariables) => guestAccessApi(client).registerUnregistered(celebrationId, input, idempotencyKey),
    retry: false
  });
}

/* ------------------------------ host surface ------------------------------ */

export interface GuestListFilters { readonly status?: "PENDING" | "CONFIRMED" | "DECLINED"; readonly groupId?: string; readonly search?: string; readonly limit?: number; readonly offset?: number }

const PROJECTION_REFRESH_MS = 2_000;

/**
 * While the next page or filter of the SAME celebration loads, the list keeps showing the previous one (`keepPreviousData`), so it
 * does not flash empty. Never across celebrations: the previous data of another celebration is not a placeholder, it is another
 * host's guests under this one's header (rendimiento móvil, M50).
 */
export function sameCelebrationQuery(celebrationId: string, previousQuery: { readonly queryKey: readonly unknown[] } | undefined): boolean {
  return previousQuery?.queryKey[1] === celebrationId;
}

export function useGuestList(client: ApiClient, celebrationId: string, filters: GuestListFilters = {}) {
  const active = useScreenActive();
  return useQuery({ subscribed: active, queryKey: queryKeys.guest.list(celebrationId, filters), queryFn: ({ signal }) => hostGuestsApi(client).list(celebrationId, filters, signal), enabled: Boolean(celebrationId), placeholderData: (previous, previousQuery) => (sameCelebrationQuery(celebrationId, previousQuery) ? previous : undefined), ...cachePolicy.guest,
    refetchInterval: (query) => !query.state.error && (query.state.data?.freshness?.pendingEvents ?? 0) > 0 ? PROJECTION_REFRESH_MS : false,
    refetchIntervalInBackground: false });
}
/**
 * AN-2 · every guest of the celebration in one answer (`readWholeGuestList`), which the phone also keeps to open and search without internet.
 * While the projection catches up it is read again every 2 s per page, so a long list does not ask more often than a short one.
 */
export function useWholeGuestList(client: ApiClient, celebrationId: string) {
  const active = useScreenActive();
  return useQuery({
    subscribed: active, queryKey: queryKeys.guest.whole(celebrationId), enabled: Boolean(celebrationId), ...cachePolicy.guest,
    queryFn: ({ signal }) => readWholeGuestList((page) => hostGuestsApi(client).list(celebrationId, page, signal)),
    refetchInterval: (query) => !query.state.error && (query.state.data?.freshness?.pendingEvents ?? 0) > 0 ? PROJECTION_REFRESH_MS * Math.max(1, Math.ceil((query.state.data?.total ?? 0) / GUEST_LIST_PAGE)) : false,
    refetchIntervalInBackground: false
  });
}
export function useGuestSummary(client: ApiClient, celebrationId: string) {
  const active = useScreenActive();
  return useQuery({ subscribed: active, queryKey: queryKeys.guest.summary(celebrationId), queryFn: () => hostGuestsApi(client).summary(celebrationId), enabled: Boolean(celebrationId), refetchInterval: (query) => (query.state.data?.freshness?.pendingEvents ?? 0) > 0 ? PROJECTION_REFRESH_MS : 30_000, refetchIntervalInBackground: false, ...cachePolicy.guest });
}
export function useHostRsvps(client: ApiClient, celebrationId: string) {
  return useQuery({ queryKey: queryKeys.guest.rsvps(celebrationId), queryFn: () => hostGuestsApi(client).rsvps(celebrationId, { limit: 1000, offset: 0 }), enabled: Boolean(celebrationId), ...cachePolicy.guest });
}
export function useGuestDetail(client: ApiClient, celebrationId: string, guestId: string) {
  return useQuery({ queryKey: queryKeys.guest.detail(celebrationId, guestId), queryFn: () => hostGuestsApi(client).detail(celebrationId, guestId), enabled: Boolean(celebrationId && guestId), ...cachePolicy.guest });
}
/** After guests are registered or imported, Notification learns its recipients with ONE bulk PUT. Best effort: a failure never undoes the registration. */
function syncRecipientsOnce(client: ApiClient, celebrationId: string): void {
  void hostNotificationsApi(client).syncRecipients(celebrationId).catch(() => undefined);
}
export function useRegisterGuest(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: RegisterGuestInput) => hostGuestsApi(client).register(celebrationId, input), onSuccess: () => { syncRecipientsOnce(client, celebrationId); return refetchAll(queryClient, invalidation.guestsChanged(celebrationId)); } });
}
export interface ImportGuestsVariables { readonly csv: string; /** `createImportKeys().keyFor(csv)`: the same one on every retry of the same list. */ readonly idempotencyKey: string }
export function useImportGuests(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ csv, idempotencyKey }: ImportGuestsVariables) => hostGuestsApi(client).importCsv(celebrationId, csv, idempotencyKey), onSuccess: () => { syncRecipientsOnce(client, celebrationId); return refetchAll(queryClient, invalidation.guestsChanged(celebrationId)); } });
}

/** POST /rsvp/resolve: legacy `/rsvp/{token}` links find their celebration (and slug) from the credential alone. */
export function useResolveGuestCredential(client: ApiClient, token: string) {
  return useQuery({ queryKey: ["guests", "resolve", tokenFingerprint(token)], queryFn: ({ signal }) => guestAccessApi(client).resolve(token, signal), enabled: Boolean(token), retry: false, staleTime: 0, gcTime: 0 });
}

/** GET .../public-settings: asked before the no-account form is shown (never an existence oracle: always 200). */
export function usePublicRegistrationSettings(client: ApiClient, celebrationId: string | undefined) {
  return useQuery({ queryKey: ["guests", "public-settings", celebrationId ?? ""], queryFn: ({ signal }) => guestAccessApi(client).publicSettings(celebrationId ?? "", signal), enabled: Boolean(celebrationId), retry: false, staleTime: 0 });
}
export function useGuestGroups(client: ApiClient, celebrationId: string) {
  return useQuery({ queryKey: queryKeys.guest.groups(celebrationId), queryFn: () => hostGuestsApi(client).groups(celebrationId), enabled: Boolean(celebrationId), ...cachePolicy.guest });
}
export function useChangeGuestGroup(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ guestId, groupId }: { readonly guestId: string; readonly groupId: string | null }) => hostGuestsApi(client).changeGroup(celebrationId, guestId, groupId),
    onSuccess: (_saved, { guestId }) => refetchAll(queryClient, [...invalidation.guestsChanged(celebrationId), queryKeys.guest.detail(celebrationId, guestId)])
  });
}
/**
 * W6-8 · Adds or changes an existing guest's phone. The answer is the guest as now stored (the server normalizes the number), so the detail
 * shows it at once; the list is a projection and is read again (its `whatsappStatus` of the previous number goes away), also after a 404. guest-rsvp itself
 * refreshes Notification's copy of the contacts, so there is no recipients sync here.
 */
export function useChangeGuestPhone(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ guestId, phone }: { readonly guestId: string; readonly phone: string | null }) => hostGuestsApi(client).changePhone(celebrationId, guestId, phone),
    onSuccess: (saved, { guestId }) => {
      queryClient.setQueryData(queryKeys.guest.detail(celebrationId, guestId), saved);
      return refetchAll(queryClient, invalidation.guestsChanged(celebrationId));
    },
    // 404: the guest was erased or never belonged here; the list and the detail are read again so neither keeps showing them.
    onError: (error, { guestId }) => {
      if (error instanceof ApiError && error.status === 404) void refetchAll(queryClient, [...invalidation.guestsChanged(celebrationId), queryKeys.guest.detail(celebrationId, guestId)]);
    }
  });
}
export function useCreateGuestGroup(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (name: string) => hostGuestsApi(client).createGroup(celebrationId, name), onSuccess: () => refetchAll(queryClient, invalidation.guestsChanged(celebrationId)) });
}
/** Issue or replace the guest's link; the response carries the raw token once. Do not put it in a cache: callers keep it in component state. */
export interface IssueGuestTokenInput { readonly guestId: string; /** Replace a working link (the current one stops working). */ readonly rotate?: boolean }
export function useIssueGuestToken(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ guestId, rotate = false }: IssueGuestTokenInput) => hostGuestsApi(client).issueToken(celebrationId, guestId, rotate),
    onSettled: (_data, _error, { guestId }) => queryClient.invalidateQueries({ queryKey: queryKeys.guest.linkStatus(celebrationId, guestId) }),
    gcTime: 0
  });
}
export function useRevokeGuestToken(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (guestId: string) => hostGuestsApi(client).revokeToken(celebrationId, guestId),
    onSettled: (_data, _error, guestId) => queryClient.invalidateQueries({ queryKey: queryKeys.guest.linkStatus(celebrationId, guestId) })
  });
}
/** A11 · whether the guest already has a working personal link (and until when), so the screen never claims there is none. */
export function useGuestLinkStatus(client: ApiClient, celebrationId: string, guestId: string) {
  return useQuery({ queryKey: queryKeys.guest.linkStatus(celebrationId, guestId), queryFn: () => hostGuestsApi(client).linkStatus(celebrationId, guestId), enabled: Boolean(celebrationId && guestId), staleTime: 0, gcTime: cachePolicy.guest.gcTime });
}
export function useCompanionRequests(client: ApiClient, celebrationId: string) {
  return useQuery({ queryKey: queryKeys.guest.companionRequests(celebrationId), queryFn: () => hostGuestsApi(client).companionRequests(celebrationId), enabled: Boolean(celebrationId), ...cachePolicy.guest });
}
export function useResolveCompanionRequest(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, decision }: { readonly requestId: string; readonly decision: CompanionDecision }) => hostGuestsApi(client).decide(celebrationId, requestId, decision),
    // A 409 means someone else decided first: the list must be refreshed either way.
    onSettled: () => refetchAll(queryClient, invalidation.guestsChanged(celebrationId))
  });
}

export function useGuestDefaults(client: ApiClient, celebrationId: string) {
  return useQuery({ queryKey: [...queryKeys.guest.all, celebrationId, "defaults"] as const, queryFn: () => hostGuestsApi(client).defaults(celebrationId), enabled: Boolean(celebrationId), ...cachePolicy.guest });
}
export function useSetGuestDefaults(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (defaultAllowedCompanions: number) => hostGuestsApi(client).setDefaults(celebrationId, defaultAllowedCompanions), onSuccess: (saved) => { queryClient.setQueryData([...queryKeys.guest.all, celebrationId, "defaults"], saved); } });
}
export function useGuestRetention(client: ApiClient, celebrationId: string) {
  return useQuery({ queryKey: [...queryKeys.guest.all, celebrationId, "retention"] as const, queryFn: () => hostGuestsApi(client).retention(celebrationId), enabled: Boolean(celebrationId), ...cachePolicy.guest });
}
export function useConfigureGuestRetention(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (retentionDays: number | null) => hostGuestsApi(client).setRetention(celebrationId, retentionDays), onSuccess: (saved) => { queryClient.setQueryData([...queryKeys.guest.all, celebrationId, "retention"], saved); } });
}
/** Irreversible: the guest, their link and their answers leave this celebration. Lists, summary and requests are refetched. */
export function useEraseGuest(client: ApiClient, celebrationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (guestId: string) => hostGuestsApi(client).erase(celebrationId, guestId),
    // The detail query is left alone on purpose: refetching it would 404 and unmount the screen that is about to navigate away.
    onSuccess: () => { forgetSavedGuests(queryClient, celebrationId); return refetchAll(queryClient, invalidation.guestsChanged(celebrationId)); }
  });
}
