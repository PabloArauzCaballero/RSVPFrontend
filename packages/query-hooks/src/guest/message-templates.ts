import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContractClient, type ApiClient } from "@rsvp/api-client";
import type { GuestRsvpComponents, GuestRsvpPaths } from "@rsvp/contracts";
import { cachePolicy, retryTransient } from "../policy.js";

/**
 * W6-3 (plan WhatsApp 04-12 §2.2 and §2.5, guest-rsvp 1.16.0): the host's own WhatsApp templates, per account (P-4), and DOne's library of
 * the HOST_* cases. Reached through Kong's `/guests` prefix like every host call of guest-rsvp.
 *
 * - The templates are the host's own words (no guest data), so they live in the ordinary memory cache. Nothing here is persisted.
 * - A replace sends the version read in `If-Match`: 412 TEMPLATE_VERSION_MISMATCH means it changed elsewhere, and the screen reloads it.
 * - A host's template may carry contact details (§2.2): the host writes from their own WhatsApp. Only the case's variables are allowed
 *   (422 UNKNOWN_TEMPLATE_VARIABLE with `allowed`).
 */

type Schemas = GuestRsvpComponents["schemas"];
export type HostMessageCase = Schemas["HostMessageCase"];
export type HostMessageTemplate = Schemas["HostMessageTemplate"];
export type HostMessageTemplateList = Schemas["HostMessageTemplateList"];
export type HostLibraryTemplate = Schemas["HostLibraryTemplate"];
export type HostMessageTemplateInput = Schemas["HostMessageTemplateInput"];
export type HostMessageTemplateReplace = Schemas["HostMessageTemplateReplace"];
export type HostMessageTemplateDefaults = Schemas["HostMessageTemplateDefaults"];
export type MessageTemplateRef = Schemas["TemplateRef"];
export type LocalizedMessageTexts = Schemas["LocalizedTexts"];
export type HostMessageLocale = Schemas["MessageLocale"];

export const HOST_MESSAGE_CASES: readonly HostMessageCase[] = ["HOST_INVITATION", "HOST_REMINDER", "HOST_THANKS"];
/** At most 10 own templates per case and account (the server answers 422 TEMPLATE_LIMIT past it). */
export const HOST_TEMPLATE_LIMIT = 10;
export const HOST_TEMPLATE_NAME_MAX = 60;

const HOST_PREFIX = "/guests";

export function hostMessagesApi(client: ApiClient) {
  const api = createContractClient<GuestRsvpPaths>(client, HOST_PREFIX);
  return {
    list: (messageCase?: HostMessageCase, signal?: AbortSignal) => api.get("/me/message-templates", { query: messageCase ? { case: messageCase } : {}, signal }),
    library: (messageCase?: HostMessageCase, signal?: AbortSignal) => api.get("/message-library", { query: messageCase ? { case: messageCase } : {}, signal }),
    create: (body: HostMessageTemplateInput) => api.post("/me/message-templates", { body }),
    /** `If-Match` carries the version read: a stale one is 412 and nothing changes. */
    replace: (templateId: string, version: number, body: HostMessageTemplateReplace) => api.put("/me/message-templates/{templateId}", { path: { templateId }, body, headers: { "if-match": `"${version}"` } }),
    remove: (templateId: string) => api.delete("/me/message-templates/{templateId}", { path: { templateId } }),
    /** null goes back to DOne's default of the case. */
    setDefault: (messageCase: HostMessageCase, templateRef: MessageTemplateRef | null) => api.put("/me/message-templates/defaults/{case}", { path: { case: messageCase }, body: { templateRef } })
  } as const;
}

export const hostMessageKeys = {
  all: ["guests", "me", "message-templates"] as const
} as const;

/** GET /me/message-templates: own templates of every HOST_* case, the default per case and DOne's library (one call, filtered on screen). */
export function useHostMessageTemplates(client: ApiClient, enabled = true) {
  return useQuery({ queryKey: hostMessageKeys.all, queryFn: ({ signal }) => hostMessagesApi(client).list(undefined, signal), enabled, ...cachePolicy.guest, retry: retryTransient });
}

function useTemplateMutation<TVariables, TResult>(client: ApiClient, run: (api: ReturnType<typeof hostMessagesApi>, variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: TVariables) => run(hostMessagesApi(client), variables),
    retry: false,
    // Whatever happened (a 412 included), the list is read again so the screen shows the server's truth.
    onSettled: () => queryClient.invalidateQueries({ queryKey: hostMessageKeys.all })
  });
}

export function useCreateHostMessageTemplate(client: ApiClient) {
  return useTemplateMutation(client, (api, input: HostMessageTemplateInput) => api.create(input));
}

export interface ReplaceHostMessageTemplateVariables { readonly templateId: string; readonly version: number; readonly body: HostMessageTemplateReplace }
export function useReplaceHostMessageTemplate(client: ApiClient) {
  return useTemplateMutation(client, (api, { templateId, version, body }: ReplaceHostMessageTemplateVariables) => api.replace(templateId, version, body));
}

export function useDeleteHostMessageTemplate(client: ApiClient) {
  return useTemplateMutation(client, (api, templateId: string) => api.remove(templateId));
}

export interface SetHostMessageDefaultVariables { readonly messageCase: HostMessageCase; readonly templateRef: MessageTemplateRef | null }
export function useSetHostMessageDefault(client: ApiClient) {
  return useTemplateMutation(client, (api, { messageCase, templateRef }: SetHostMessageDefaultVariables) => api.setDefault(messageCase, templateRef));
}

/** Problem codes the screen explains in its own words. */
export const HOST_TEMPLATE_PROBLEMS = { stale: "TEMPLATE_VERSION_MISMATCH", limit: "TEMPLATE_LIMIT", unknownVariable: "UNKNOWN_TEMPLATE_VARIABLE", unknownTemplate: "UNKNOWN_TEMPLATE" } as const;
