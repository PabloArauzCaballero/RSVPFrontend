import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { Handler } from "./support";

/**
 * W5 · what the fake gateway answers for a provider the person writes to (provider-catalog 3.19.0): its public profile (slug and business name, read
 * by id from a gift) and the templates it offers for a case (`GET /providers/{slug}/contact-templates`, unresolved texts, nobody's data).
 * By default the provider's own default is not one of the offered templates (`default.templateRef` null), so the picker starts on it and the
 * `/r` link carries no `template`: exactly the link the app opened before W5.
 */
export const W5_PROVIDER_ID = "0d000000-0000-4000-8000-0000000000aa";
export const W5_OWN_REF = "own:0c000000-0000-4000-8000-000000000001";
export const W5_DONE_REF = "done:done.provider.inbound.product.regalo";

export function contactTemplatesBody(messageCase: "PROVIDER_INBOUND_PRODUCT" | "PROVIDER_INBOUND_SERVICE" | "PROVIDER_INBOUND_GENERAL" = "PROVIDER_INBOUND_PRODUCT", locale = "es-BO") {
  // The provider wrote its texts in Portuguese too, so a pt-BR reader gets them (as /r would pick them).
  if (locale === "pt-BR") {
    return {
      messageCase, locale,
      default: { templateRef: null, text: "Olá {proveedor}, vim pela DOne. Tenho interesse em {producto} para {celebracion} em {fecha}." },
      items: [
        { templateRef: W5_OWN_REF, source: "own", name: "Pergunta rápida", text: "Olá {proveedor}, vocês têm {producto} disponível? É para {celebracion}." },
        { templateRef: W5_DONE_REF, source: "done", name: "Para presentear", text: "Olá {proveedor}, vim pela DOne. Quero presentear {producto} × {cantidad}, preço {precio}, para {celebracion}." }
      ]
    };
  }
  return {
    messageCase, locale,
    default: { templateRef: null, text: "Hola {proveedor}, vengo de DOne. Me interesa {producto} para {celebracion} el {fecha}." },
    items: [
      { templateRef: W5_OWN_REF, source: "own", name: "Consulta rápida", text: "Hola {proveedor}, ¿tienen {producto} disponible? Es para {celebracion}." },
      { templateRef: W5_DONE_REF, source: "done", name: "Para regalar", text: "Hola {proveedor}, vengo de DOne. Quiero regalar {producto} × {cantidad}, precio {precio}, para {celebracion}." }
    ]
  };
}

export function w5ProviderRoutes(slug: string, name: string, options: { readonly providerId?: string; readonly messageCase?: Parameters<typeof contactTemplatesBody>[0] } = {}): Record<string, Handler> {
  return {
    [`GET /providers/${options.providerId ?? W5_PROVIDER_ID}`]: () => ({ id: options.providerId ?? W5_PROVIDER_ID, slug, name, status: "VERIFIED" }),
    [`GET /providers/${slug}/contact-templates`]: (call) => contactTemplatesBody(options.messageCase, new URL(call.url, "https://api.test").searchParams.get("locale") ?? "es-BO")
  };
}

/**
 * Taps the WhatsApp button of a provider (`trigger`), waits for the picker with the provider's messages, optionally picks one, taps «Abrir WhatsApp»
 * and waits for «Abierto en WhatsApp» (or the failure), then closes the sheet. Returns what the fallback said.
 */
export async function openThroughPicker(trigger: HTMLElement, options: { readonly pick?: string; readonly keepOpen?: boolean } = {}): Promise<string> {
  fireEvent.click(trigger);
  const sheet = await screen.findByTestId("provider-whatsapp-group");
  if (options.pick) fireEvent.click(within(sheet).getByTestId(`provider-whatsapp-choice-${options.pick}`));
  fireEvent.click(screen.getByTestId("provider-whatsapp-open"));
  const status = await waitFor(() => screen.getByTestId("provider-whatsapp-fallback-status"));
  const said = status.textContent ?? "";
  if (!options.keepOpen) fireEvent.click(screen.getByTestId("provider-whatsapp-close"));
  return said;
}
