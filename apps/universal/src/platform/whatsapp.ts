import { Linking } from "react-native";

/**
 * W1-6 (plan WhatsApp 04-12 §2.7): the one way the app opens WhatsApp, on the web, iPhone and Android.
 *
 * - Always the universal link `https://wa.me/…` that `whatsappLink` (`@rsvp/forms/whatsapp`) built. Never `whatsapp://`: it needs
 *   `LSApplicationQueriesSchemes`, a `canOpenURL` that App Review checks, and it fails without the app. Never `canOpenURL` for https:
 *   it always answers true, so it proves nothing.
 * - `Linking.openURL` inside try/catch: a refusal is "failed", never a silence, and the caller shows `WhatsappFallback` with the
 *   message and the number to copy.
 * - "opened" only means the system took the link (PF-2): nobody can know whether a message was sent. The state is «Abierto en
 *   WhatsApp», and the fallback stays at hand because the web and the iPhone cannot tell whether WhatsApp is installed.
 * - Privacy (PF-1): nothing here logs or reports the URL, the phone or the text.
 */
export type WhatsappOpenOutcome = "opened" | "failed";

export interface WhatsappOpenContext {
  /** The recipient in E.164, or null when the person picks the chat in WhatsApp. Shown and copied by the fallback, never logged. */
  readonly phoneE164?: string | null;
  /** The exact text that went into the link, so the fallback can show and copy it. */
  readonly text: string;
}

export interface WhatsappOpenResult extends WhatsappOpenContext {
  readonly outcome: WhatsappOpenOutcome;
}

/** Only a link built by the shared core: https, wa.me, nothing else. Anything else is refused before it reaches the system. */
const WA_LINK = /^https:\/\/wa\.me\/(?:[1-9]\d{6,14})?(?:\?text=[^&#\s]*)?$/u;

export function isWhatsappLink(url: string): boolean {
  return WA_LINK.test(url);
}

export async function openWhatsapp(url: string, context: WhatsappOpenContext): Promise<WhatsappOpenResult> {
  const result = (outcome: WhatsappOpenOutcome): WhatsappOpenResult => ({ outcome, text: context.text, phoneE164: context.phoneE164 ?? null });
  if (!isWhatsappLink(url)) return result("failed");
  try {
    await Linking.openURL(url);
    return result("opened");
  } catch {
    return result("failed");
  }
}
