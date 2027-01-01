"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import type { ProviderCatalogComponents } from "@rsvp/contracts";
import { providerApi } from "../domains.js";
import { ifMatch } from "./product-sheet.js";

/**
 * W4-3 (plan WhatsApp 04-12 §2.2 and §2.5, provider-catalog 3.19.0): the provider's own WhatsApp templates, its default per case and
 * DOne's library. Every type comes from the generated contract, so a field the backend renames fails `tsc` here and not in a screen.
 *
 * - A template is changed with `If-Match` = the version that was loaded; a stale version is 412 TEMPLATE_VERSION_CONFLICT, and the screen
 *   says somebody else changed it and offers to reload. Nothing is retried blind.
 * - Privacy (PF-1): texts carry `{variables}` only; nobody's data travels here.
 */
type Schemas = ProviderCatalogComponents["schemas"];
export type ProviderMessageCase = Schemas["MessageCase"];
export type MessageTemplateTexts = Schemas["MessageTemplateTexts"];
export type OwnMessageTemplate = Schemas["OwnMessageTemplate"];
export type LibraryMessageTemplate = Schemas["LibraryMessageTemplate"];
export type MessageTemplateList = Schemas["MessageTemplateList"];
export type MessageTemplateInput = Schemas["MessageTemplateInput"];
export type MessageTemplateReplace = Schemas["MessageTemplateReplace"];
export type MessageTemplateDefault = Schemas["MessageTemplateDefault"];

/** The provider's cases, in the order «Mis mensajes» shows them (inbound first, then the replies). */
export const PROVIDER_MESSAGE_CASES: readonly ProviderMessageCase[] = [
  "PROVIDER_INBOUND_PRODUCT", "PROVIDER_INBOUND_SERVICE", "PROVIDER_INBOUND_GENERAL", "PROVIDER_REPLY_QUOTE", "PROVIDER_REPLY_AVAILABILITY", "PROVIDER_REPLY_THANKS"
];
/** Only these may be offered to clients (`offerToClients`, 422 otherwise). */
export const isInboundCase = (messageCase: ProviderMessageCase): boolean => messageCase.startsWith("PROVIDER_INBOUND_");
/** §2.2: 10 own templates per case (422 TEMPLATE_LIMIT) and 3 offered to clients per case (422 TEMPLATE_OFFER_LIMIT). */
export const OWN_TEMPLATES_PER_CASE = 10;
export const OFFERED_PER_CASE = 3;

export function messageTemplateService(client: ApiClient) {
  const api = providerApi(client);
  return {
    list: (providerId: string): Promise<MessageTemplateList> =>
      api.get("/providers/{providerId}/message-templates", { path: { providerId } }),
    create: (providerId: string, body: MessageTemplateInput): Promise<OwnMessageTemplate> =>
      api.post("/providers/{providerId}/message-templates", { path: { providerId }, body }),
    replace: (providerId: string, templateId: string, version: number, body: MessageTemplateReplace): Promise<OwnMessageTemplate> =>
      api.put("/providers/{providerId}/message-templates/{templateId}", { path: { providerId, templateId }, header: { "If-Match": ifMatch(version) }, body }),
    remove: (providerId: string, templateId: string): Promise<void> =>
      api.delete("/providers/{providerId}/message-templates/{templateId}", { path: { providerId, templateId } }) as Promise<void>,
    setDefault: (providerId: string, messageCase: ProviderMessageCase, templateRef: string | null): Promise<MessageTemplateDefault> =>
      api.put("/providers/{providerId}/message-templates/defaults/{case}", { path: { providerId, case: messageCase }, body: { templateRef } })
  } as const;
}

export const messageTemplateKeys = {
  list: (providerId: string) => ["providers", providerId, "message-templates"] as const
};

/** GET …/message-templates: own templates of every case, the defaults and DOne's library (one read for the whole screen). */
export function useProviderMessageTemplates(client: ApiClient, providerId: string | undefined) {
  return useQuery({ queryKey: messageTemplateKeys.list(providerId ?? ""), queryFn: () => messageTemplateService(client).list(providerId ?? ""), enabled: Boolean(providerId), staleTime: 30_000 });
}

/** Every write reads the list again: the default may fall back to DOne's (a deleted default) and the offered count changes. */
function useTemplateMutation<TVariables, TResult>(client: ApiClient, providerId: string, run: (service: ReturnType<typeof messageTemplateService>, variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: TVariables) => run(messageTemplateService(client), variables),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: messageTemplateKeys.list(providerId) })
  });
}

export function useCreateMessageTemplate(client: ApiClient, providerId: string) {
  return useTemplateMutation(client, providerId, (service, input: MessageTemplateInput) => service.create(providerId, input));
}

/** PUT with If-Match = the version the editor loaded. 412 reaches the screen (somebody else changed it). */
export function useReplaceMessageTemplate(client: ApiClient, providerId: string) {
  return useTemplateMutation(client, providerId, (service, { templateId, version, input }: { templateId: string; version: number; input: MessageTemplateReplace }) => service.replace(providerId, templateId, version, input));
}

export function useDeleteMessageTemplate(client: ApiClient, providerId: string) {
  return useTemplateMutation(client, providerId, (service, templateId: string) => service.remove(providerId, templateId));
}

/** `templateRef: null` goes back to DOne's default for the case. */
export function useSetMessageTemplateDefault(client: ApiClient, providerId: string) {
  return useTemplateMutation(client, providerId, (service, { messageCase, templateRef }: { messageCase: ProviderMessageCase; templateRef: string | null }) => service.setDefault(providerId, messageCase, templateRef));
}

/** Problem `details` of the template endpoints (the contract types `details` as a free object). */
export interface TemplateProblemDetails {
  readonly field?: string;
  readonly variable?: string;
  readonly allowed?: readonly string[];
  readonly fragment?: string;
  readonly currentVersion?: number;
}
export function templateProblemDetails(error: unknown): TemplateProblemDetails {
  const details = (error as { problem?: { details?: unknown } } | null)?.problem?.details;
  return details && typeof details === "object" ? details as TemplateProblemDetails : {};
}
