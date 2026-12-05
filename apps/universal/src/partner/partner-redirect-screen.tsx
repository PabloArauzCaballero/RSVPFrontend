import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Linking, Platform, View } from "react-native";
import { ActionButton } from "../host/ui";
import { LinkState } from "../guest/link-states";
import { useT } from "../platform/providers";
import { partnerRedirectUrl } from "../platform/partner-link";

/**
 * `/r/{listingId}` inside the app (an `rsvp://r/…` link or a pasted path). The app has no redirector of its own: the lead is recorded
 * and the 302 answered by the public site, so this screen hands the id to it through the single origin and shows a way to retry.
 * It never builds a partner URL itself (`partnerRedirectUrl` accepts a listing id only).
 *
 * Known limits: a native `/r/{id}` link carries only the listing id, so `surface` is always `APP` and there is no `ctx` or celebration
 * context (those travel only in links the app itself builds with `partnerRedirectUrl`). Two failures end in an error state instead of
 * a loop or a silent screen: (1) on the web, when the public site is THIS origin (one domain serves both and the host proxies `/r` to
 * the app), opening the URL would load this same route again forever; (2) the system refuses to open the URL.
 */
const openExternally = (url: string): Promise<unknown> => Linking.openURL(url);
const browserOrigin = (): string | null => (Platform.OS === "web" && typeof window !== "undefined" ? window.location.origin : null);

type Phase = "opening" | "error";

export function PartnerRedirectScreen({ listingId, onOpen = openExternally, currentOrigin = browserOrigin }: { readonly listingId: string; readonly onOpen?: (url: string) => unknown; readonly currentOrigin?: () => string | null }): ReactNode {
  const t = useT();
  let url: string | null = null;
  try { url = partnerRedirectUrl(listingId, { surface: "APP" }); } catch { url = null; }
  const [phase, setPhase] = useState<Phase>("opening");
  const opened = useRef(false);

  const open = useCallback(async (target: string): Promise<void> => {
    setPhase("opening");
    // Loop guard: the redirector lives on this very origin, so opening it would re-enter this route.
    if (currentOrigin() === new URL(target).origin) { setPhase("error"); return; }
    try { await onOpen(target); } catch { setPhase("error"); }
  }, [currentOrigin, onOpen]);

  useEffect(() => {
    if (!url || opened.current) return;
    opened.current = true;
    void open(url);
  }, [url, open]);

  // V24: the partner's own texts (`partner.redirect`, also in pt-BR) and drawings, never the invitation's. Each state fills the screen
  // (`flex: 1`), so on native the guest frame inside never collapses to a blank page.
  if (!url) {
    return (
      <View role="alert" style={FILL} testID="partner-redirect-invalid">
        <LinkState illustration="notFound" title={t("partner.redirect.invalid.title")} body={t("partner.redirect.invalid.body")} />
      </View>
    );
  }
  const target = url;
  if (phase === "error") {
    return (
      <View role="alert" accessibilityLiveRegion="assertive" style={FILL} testID="partner-redirect-error">
        <LinkState illustration="serverError" title={t("partner.redirect.unavailable.title")} body={t("partner.redirect.unavailable.body")}>
          <ActionButton icon="refresh" label={t("rsvp.invite.retry")} onPress={() => { void open(target); }} testID="partner-redirect-retry" />
        </LinkState>
      </View>
    );
  }
  return (
    <View role="status" accessibilityLiveRegion="polite" aria-busy style={FILL} testID="partner-redirect-opening">
      <LinkState illustration="provider" title={t("rsvp.invite.partnerTitle")} body={t("rsvp.invite.partnerBody")}>
        <ActionButton icon="arrow" label={t("rsvp.invite.partnerOpen")} onPress={() => { void open(target); }} testID="partner-redirect-open" />
      </LinkState>
    </View>
  );
}

const FILL = { flex: 1 } as const;
