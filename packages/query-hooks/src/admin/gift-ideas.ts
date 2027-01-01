import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ApiClient } from "@rsvp/api-client";
import type { GiftListComponents, ProviderCatalogComponents } from "@rsvp/contracts";

/**
 * Carril D (D-11): the administrator's gift ideas (provider-catalog 3.30.0) and the queue of what hosts write with «Otro» (gift-list 1.31.0). ADMIN only
 * (401 / 403). The queue carries texts and counts: never a celebration, a gift or a person (PF-1).
 */
type Catalog = ProviderCatalogComponents["schemas"];
type Gifts = GiftListComponents["schemas"];
export type AdminGiftIdea = Catalog["AdminGiftIdea"];
export type AdminGiftIdeaInput = Catalog["AdminGiftIdeaCreate"];
export type AdminGiftIdeaPatch = Catalog["AdminGiftIdeaPatch"];
export type OwnCategory = Gifts["OwnCategory"];
export type OwnCategoryList = Gifts["OwnCategoryList"];

export const giftIdeaKeys = { ideas: ["admin", "gift-ideas"] as const, queue: ["admin", "own-categories"] as const } as const;
const IDEAS = "/providers/admin/gift-ideas";
const QUEUE = "/gifts/admin/own-categories";
const FRESH = { staleTime: 5_000, gcTime: 60_000 } as const;
const NAME_MAX = 80;

export function useAdminGiftIdeas(client: ApiClient) {
  return useQuery({ queryKey: giftIdeaKeys.ideas, queryFn: () => client.request<{ readonly items: readonly AdminGiftIdea[] }>(IDEAS), ...FRESH });
}
const create = (client: ApiClient, body: AdminGiftIdeaInput): Promise<AdminGiftIdea> => client.request<AdminGiftIdea, AdminGiftIdeaInput>(IDEAS, { method: "POST", body });

export type SaveGiftIdea = { readonly body: AdminGiftIdeaInput } | { readonly code: string; readonly version: number; readonly body: AdminGiftIdeaPatch };
/** Creates an idea, or changes the fields sent of one, with the version that was read (409 VERSION_CONFLICT when somebody else changed it). */
export function useSaveGiftIdea(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveGiftIdea) => ("code" in input
      ? client.request<AdminGiftIdea, AdminGiftIdeaPatch>(`${IDEAS}/${encodeURIComponent(input.code)}`, { method: "PATCH", body: input.body, headers: { "If-Match": `"${input.version}"` } })
      : create(client, input.body)),
    // A refused edit reads the list again too: the reason is usually that it changed.
    onSettled: () => queryClient.invalidateQueries({ queryKey: giftIdeaKeys.ideas })
  });
}

export function useOwnCategories(client: ApiClient) {
  return useQuery({ queryKey: giftIdeaKeys.queue, queryFn: () => client.request<OwnCategoryList>(`${QUEUE}?status=PENDING`), ...FRESH });
}
const decide = (client: ApiClient, body: Gifts["OwnCategoryDecisionInput"]): Promise<OwnCategory> =>
  client.request<OwnCategory, Gifts["OwnCategoryDecisionInput"]>(`${QUEUE}/decisions`, { method: "POST", body });

/** «Descartar» and its undo. */
export function useDecideOwnCategory(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, decision }: { readonly key: string; readonly decision: "DISMISSED" | "REOPENED" }) => decide(client, { key, decision }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: giftIdeaKeys.queue })
  });
}

export interface ConvertedCategory {
  readonly code: string;
  /** created: a new idea. linked: there was one with that name and it is the one used. inactive: there was one, but it is deactivated: NOTHING was done and the text is still in the queue. */
  readonly result: "created" | "linked" | "inactive";
}
const problemCode = (error: unknown): string | undefined => (error instanceof ApiError ? error.problem?.code : undefined);
/** Turns a deactivated idea on again, with the version just read. */
async function activate(client: ApiClient, code: string): Promise<void> {
  const idea = (await client.request<{ readonly items: readonly AdminGiftIdea[] }>(IDEAS)).items.find((item) => item.code === code);
  if (!idea || idea.active) return;
  await client.request<AdminGiftIdea, AdminGiftIdeaPatch>(`${IDEAS}/${encodeURIComponent(code)}`, { method: "PATCH", body: { active: true }, headers: { "If-Match": `"${idea.version}"` } });
}
/**
 * One touch: the text becomes an idea and leaves the queue. Two services take part, so the second step may fail after the first; repeating it is safe,
 * because an idea with that name answers 409 with its code and the text is linked to it. An idea somebody deactivated is not turned on behind their back:
 * the server refuses to link it (409 GIFT_IDEA_INACTIVE) and the answer is `inactive`, until it is asked again with `activate`.
 */
export function useConvertOwnCategory(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, label, activate: turnOn = false }: Pick<OwnCategory, "key" | "label"> & { readonly activate?: boolean }): Promise<ConvertedCategory> => {
      const idea: ConvertedCategory = await create(client, { names: { "es-BO": label.slice(0, NAME_MAX) } }).then(({ code }) => ({ code, result: "created" as const }), (error: unknown) => {
        const details = error instanceof ApiError && error.problem?.code === "GIFT_IDEA_NAME_TAKEN" ? error.problem["details"] as { readonly code?: unknown } | undefined : undefined;
        if (typeof details?.code !== "string") throw error;
        return { code: details.code, result: "linked" as const };
      });
      if (turnOn && idea.result === "linked") await activate(client, idea.code);
      try { await decide(client, { key, decision: "CONVERTED", giftIdeaCode: idea.code }); } catch (error) {
        if (problemCode(error) === "GIFT_IDEA_INACTIVE") return { code: idea.code, result: "inactive" };
        throw error;
      }
      return idea;
    },
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: giftIdeaKeys.ideas }), queryClient.invalidateQueries({ queryKey: giftIdeaKeys.queue })])
  });
}
