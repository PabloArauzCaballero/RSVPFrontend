import { Linking, Platform } from "react-native";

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

/**
 * A chat whose link arrives after the tap (W6: guest-rsvp builds the link, so a request sits between the tap and the opening).
 * `open` hands the link over once it is known; `cancel` gives the reservation back when there is no link to open.
 */
export interface PendingWhatsapp {
  readonly open: (url: string, context: WhatsappOpenContext) => Promise<WhatsappOpenResult>;
  readonly cancel: () => void;
}

/** The part of a browser window this needs: a tab can be navigated, closed and cut from its opener. */
interface ReservedTab { opener: unknown; readonly closed: boolean; readonly location: { replace: (url: string) => void }; close: () => void }

/**
 * Call it inside the tap, before any `await` (PF-2). On the web a browser lets a page open a tab only in the instant of the tap (Safari
 * is the strictest), and react-native-web's `Linking.openURL` opens with `noopener`, whose `window.open` returns null whether it opened
 * or was blocked. So the web reserves an empty tab now, while the tap still counts, and only says "opened" when that tab exists:
 * - blocked by the browser → `window.open` gives null → "failed", and the caller shows the fallback with the text to copy;
 * - the link arrives → the tab is cut from DOne (`opener = null`, no reverse tabnabbing) and goes to the wa.me link;
 * - no link (a problem, nobody to write to) → `cancel` closes the empty tab.
 * iPhone and Android have no blocker: the app opens the link when it is known, through `openWhatsapp`.
 */
export function reserveWhatsapp(): PendingWhatsapp {
  if (Platform.OS !== "web" || typeof window === "undefined") return { open: openWhatsapp, cancel: () => undefined };
  let tab: ReservedTab | null = null;
  try { tab = window.open("", "_blank") as ReservedTab | null; } catch { tab = null; }
  const close = (): void => { try { if (tab && !tab.closed) tab.close(); } catch { /* the tab is already gone */ } };
  return {
    open: async (url, context) => {
      const result = (outcome: WhatsappOpenOutcome): WhatsappOpenResult => ({ outcome, text: context.text, phoneE164: context.phoneE164 ?? null });
      if (!isWhatsappLink(url) || !tab || tab.closed) { close(); return result("failed"); }
      try {
        tab.opener = null;
        tab.location.replace(url);
        return result("opened");
      } catch {
        close();
        return result("failed");
      }
    },
    cancel: close
  };
}
