import { useEffect, useRef, type ReactNode } from "react";
import { Linking } from "react-native";
import { ActionButton } from "../host/ui";
import { LinkState } from "../guest/link-states";
import { useT } from "../platform/providers";
import { partnerRedirectUrl } from "../platform/partner-link";

/**
 * `/r/{listingId}` inside the app (an `rsvp://r/…` link or a pasted path). The app has no redirector of its own: the lead is recorded
 * and the 302 answered by the public site, so this screen hands the id to it through the single origin and shows a way to retry.
 * It never builds a partner URL itself (`partnerRedirectUrl` accepts a listing id only).
 */
const openExternally = (url: string): void => { void Linking.openURL(url); };

export function PartnerRedirectScreen({ listingId, onOpen = openExternally }: { readonly listingId: string; readonly onOpen?: (url: string) => void }): ReactNode {
  const t = useT();
  let url: string | null = null;
  try { url = partnerRedirectUrl(listingId, { surface: "APP" }); } catch { url = null; }
  const opened = useRef(false);
  useEffect(() => {
    if (!url || opened.current) return;
    opened.current = true;
    onOpen(url);
  }, [url, onOpen]);
  if (!url) return <LinkState illustration="notFound" title={t("celebration.notFound.title")} body={t("celebration.notFound.body")} />;
  const target = url;
  return (
    <LinkState illustration="offline" title={t("rsvp.invite.partnerTitle")} body={t("rsvp.invite.partnerBody")}>
      <ActionButton icon="arrow" label={t("rsvp.invite.partnerOpen")} onPress={() => onOpen(target)} testID="partner-redirect-open" />
    </LinkState>
  );
}
