import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Text } from "react-native";
import {
  contactChoices, inboundPreviewValues, templateParam, useContactTemplates,
  type ContactProviderRef, type InboundMessageCase, type InboundPreviewInput
} from "@rsvp/query-hooks";
import type { MessageLocale } from "@rsvp/forms/whatsapp";
import { useTheme } from "@rsvp/ui";
import { openPartnerLink, openPartnerWhatsapp } from "../platform/partner-link";
import { useApiClient, useT } from "../platform/providers";
import type { WhatsappOpenResult } from "../platform/whatsapp";
import { MessagePicker } from "./message-picker";

/**
 * W5 · plan WhatsApp 04-12 §2.6 and §2.7, flow (a): a guest or a host writes to a provider. Before WhatsApp opens they pick one of the messages the
 * provider offers (or DOne's) and read the final text in their language; then `/r/{listingId}` opens with `template=`, so the lead is counted (D-10)
 * and the number never reaches the app. Used by the host's provider sheet, the app's `/p/{slug}` pages and the guest's gift list.
 */
export interface ProviderWhatsappTarget {
  /** Where the provider's templates are read: its slug, or (gifts) its id. */
  readonly provider: ContactProviderRef;
  /** {proveedor}; empty when only the id is known: the name then comes from `GET /providers/{id}`. */
  readonly providerName: string;
  /** The offer the person writes about. Absent with `messageCase` PROVIDER_INBOUND_GENERAL (the card, the microsite). */
  readonly listingId?: string | undefined;
  readonly messageCase?: "PROVIDER_INBOUND_GENERAL" | undefined;
  /** The public facts `/r` fills the message with, so the preview is the text WhatsApp receives. */
  readonly preview: Omit<InboundPreviewInput, "locale" | "providerName">;
  /** The `/r` link for the chosen template (undefined: the provider's default). Built with `partnerRedirectUrl`, never a `wa.me`. */
  readonly link: (template: string | undefined) => string;
  /** What the preview cannot show (a gift's version, which only /r knows). */
  readonly previewNote?: string | undefined;
}

export function ProviderWhatsappPicker({ target, locale, onClose, onResult }: {
  readonly target: ProviderWhatsappTarget | null;
  readonly locale: MessageLocale;
  readonly onClose: () => void;
  /** After each attempt (gifts record «¿Lo compraste?» on "opened"). */
  readonly onResult?: (result: WhatsappOpenResult) => void;
}): ReactNode {
  const t = useT();
  const client = useApiClient();
  const visible = target !== null;
  const general = target?.messageCase === "PROVIDER_INBOUND_GENERAL";
  const templates = useContactTemplates(client, target?.provider, { listingId: general ? undefined : target?.listingId, messageCase: target?.messageCase, locale }, visible);
  const defaultName = t("partner.contactMessage.providerDefault");
  const { choices, defaultRef } = useMemo(() => (templates.data ? contactChoices(templates.data, defaultName) : { choices: [], defaultRef: undefined }), [templates.data, defaultName]);
  // The case the server answered for (the listing's type decides PRODUCT or SERVICE); before it answers, the one the link asks for.
  const messageCase: InboundMessageCase = templates.data?.messageCase ?? (general ? "PROVIDER_INBOUND_GENERAL" : "PROVIDER_INBOUND_PRODUCT");
  const providerName = target?.providerName || templates.providerName || "";
  const values = useMemo(() => (target ? inboundPreviewValues(messageCase, { ...target.preview, providerName, locale }) : {}), [target, messageCase, locale, providerName]);
  const state = templates.isError ? "error" : templates.data ? "ready" : "loading";
  return (
    <MessagePicker visible={visible} onClose={onClose} messageCase={messageCase} choices={choices} defaultRef={defaultRef} values={values} phoneE164={null}
      recipientName={providerName || undefined} state={state} onRetryLoad={() => { void templates.refetch(); }}
      opener={(text, choice) => (target ? openPartnerWhatsapp(target.link(templateParam(choice.ref)), text) : Promise.resolve({ outcome: "failed", text, phoneE164: null }))}
      ownHeading={t("partner.contactMessage.fromProvider")} previewNote={target?.previewNote}
      fallbackNotes={{ opened: t("partner.contactMessage.openedNote"), failed: t("partner.contactMessage.failedNote") }}
      onResult={onResult} testID="provider-whatsapp" />
  );
}

/**
 * W5-5: the other contacts of a provider (site, Instagram, phone…) open through `/r` too; when the system refuses, the screen shows why, next to
 * the buttons, instead of a silence. `open` resolves whether it opened.
 */
export function usePartnerOpen(testID: string): { readonly open: (url: string) => Promise<boolean>; readonly error: ReactNode } {
  const t = useT();
  const { palette, styles } = useTheme();
  const [failed, setFailed] = useState(false);
  const open = useCallback(async (url: string) => {
    const opened = await openPartnerLink(url);
    setFailed(!opened);
    return opened;
  }, []);
  const error = failed ? <Text accessibilityRole="alert" role="alert" style={[styles.body, { color: palette.danger }]} testID={`${testID}-open-error`}>{t("partner.contactMessage.openFailed")}</Text> : null;
  return { open, error };
}
