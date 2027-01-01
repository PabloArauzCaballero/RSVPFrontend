import { useEffect, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ApiError, RequestTimeoutError } from "@rsvp/api-client";
import { personalLinkPath } from "@rsvp/auth";
import { Skeleton } from "@rsvp/ui";
import { useResolveGuestCredential } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../platform/providers";
import { GuestFrame } from "../guest/frame";
import { InvalidLink, LinkState, OfflineState } from "../guest/link-states";
import { useStyles } from "../host/ui";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Landing of the personal invitation link (`https://<domain>/rsvp/<token>` or `rsvp://rsvp/<token>`), public: guests arrive
 * by magic link, not by account (REQ-F05-04/05). The credential alone is enough: POST /rsvp/resolve (guest-rsvp 1.10.0) says which
 * celebration it belongs to and the screen moves to `/c/{slug}/rsvp/{token}`; no `?c=` slug is needed.
 * A link that does not open says so kindly and says whom to ask for a new one.
 *
 * V23: every failure has a way out. 401/404 is a link that does not work; no connection is the offline card; any other answer
 * (403, 429, 5xx…) and a server that never answers (the client's own deadline, `RequestTimeoutError`) are "we could not open it"
 * with a retry, as the public site does. The screen never stays on the skeleton once the request has ended.
 */
export function InvitationLinkScreen({ token, onResolved }: { readonly token: string | undefined; readonly onResolved?: (path: string) => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const trimmed = token?.trim() ?? "";
  const resolved = useResolveGuestCredential(client, trimmed);
  const slug = resolved.data?.slug ?? null;
  useEffect(() => { if (slug && SLUG.test(slug) && onResolved) onResolved(personalLinkPath(slug, trimmed)); }, [slug, trimmed, onResolved]);
  const failure = !trimmed ? "invalid" : resolveFailure(resolved.isError ? resolved.error : null);
  const retry = (): void => { void resolved.refetch(); };
  if (failure === "invalid") return <InvalidLink />;
  if (failure === "offline") return <OfflineState onRetry={retry} />;
  if (failure === "unavailable") return <OfflineState unavailable onRetry={retry} />;
  // The credential works but the celebration has no public address yet: an old-format link, said as such (not "opening").
  if (resolved.isSuccess && !(slug && SLUG.test(slug))) return <LinkState illustration="welcomeGuest" title={t("invitation.pendingTitle")} body={t("invitation.appBody")} />;
  return <GuestFrame><View accessibilityLiveRegion="polite" style={{ gap: 12 }}><Skeleton width="60%" height={24} /><Skeleton height={16} /><Text style={styles.muted}>{t("invitation.appTitle")}</Text></View></GuestFrame>;
}

type ResolveFailure = "invalid" | "offline" | "unavailable" | null;

/** What a failed POST /rsvp/resolve means to the guest. Exported for the unit test of every branch. */
export function resolveFailure(error: unknown): ResolveFailure {
  if (error === null || error === undefined) return null;
  if (error instanceof ApiError) return error.status === 401 || error.status === 404 ? "invalid" : "unavailable";
  if (error instanceof RequestTimeoutError) return "unavailable";
  return "offline";
}
