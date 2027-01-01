import { useEffect, useState, type ReactNode } from "react";
import { ApiError } from "@rsvp/api-client";
import { Linking, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { isOrganizer, mayBecomeOrganizerProvider } from "@rsvp/auth";
import { radius, spacing } from "@rsvp/design-tokens";
import { useColors } from "@rsvp/ui";
import { useAuth } from "../auth/auth-context";
import { ORGANIZER_FIRST_STEP, loginHref } from "../auth/routes";
import { readLocal, writeLocal } from "../platform/local-store";
import { useClaims, useT } from "../platform/providers";
import { CONTACT_EMAIL } from "../platform/contact";
import { ActionButton, Notice, useStyles } from "./ui";

/** Where an organizer's business lives (the provider portal). */
const PORTAL_HOME = "/portal";
/** The list of celebrations, where this card lives: the person comes back here after signing in again. */
const CARD_HOME = "/celebraciones";
const STATUS_UNAUTHORIZED = 401;
const STATUS_FORBIDDEN = 403;
const refusedKey = (userId: string): string => `rsvp.organizer.${userId}.enroll-refused`;
/**
 * Accounts that got «provider-enrollment-closed» in this app session. In memory only: the offer does not come back on every visit, and
 * the next app start asks Identity again (the switch may have opened, or an administrator may have granted PROVIDER).
 */
const underReviewThisSession = new Set<string>();
/** Forgets the in-memory «under review» of this app session (what a fresh app start does). */
export function forgetOrganizerReviews(): void { underReviewThisSession.clear(); }
const problemType = (error: ApiError): string => (typeof error.problem?.type === "string" ? error.problem.type : "");
/** Identity's own 403 for this account (the administrator's block), not a gateway's or a suspension. */
const isAdministratorBlock = (error: unknown): boolean => error instanceof ApiError && error.status === STATUS_FORBIDDEN && problemType(error).endsWith("/forbidden");
/**
 * A24 / DPA-1 (b), Identity 2.7.0: PROVIDER_SELF_SERVICE_SIGNUP is closed and an administrator reviews the organizer's PROVIDER. Its own
 * problem type (never `forbidden`): it ends when the switch opens or an administrator approves, so it is never remembered on the device.
 */
const isUnderReview = (error: unknown): boolean => error instanceof ApiError && error.status === STATUS_FORBIDDEN
  && (problemType(error).endsWith("/provider-enrollment-closed") || error.problem?.code === "PROVIDER_ENROLLMENT_CLOSED");
const isSessionOver = (error: unknown): boolean => error instanceof ApiError
  && (error.status === STATUS_UNAUTHORIZED || (error.status === STATUS_FORBIDDEN && problemType(error).endsWith("/account-suspended")));

/**
 * P1 · «Organizador = proveedor», on the list of celebrations («Eventos de mis clientes» for an organizer):
 *  - an organizer (PLANNER + PROVIDER) gets the way back to its provider portal;
 *  - an organizer created before Identity 2.6.0 (PLANNER only) is offered to appear in the marketplace: the button adds PROVIDER to its
 *    own account (POST /identity/users/me/provider-enrollment), renews the session and opens the sign-up of its provider profile.
 *    Nothing happens without that tap: the role is never given to someone who did not ask.
 * Any other account sees nothing.
 * Failures say what really happened:
 *  - Identity's 403 `forbidden`: for a PLANNER without PROVIDER (the only account that sees this card) it can only mean that an
 *    administrator revoked PROVIDER (Identity 2.6.0). The card collapses to one notice without the button and remembers it on this device;
 *    if an administrator grants PROVIDER later, the account is an organizer and this card is no longer shown.
 *  - Identity's 403 `provider-enrollment-closed` (2.7.0, PROVIDER_SELF_SERVICE_SIGNUP closed): the request is under an administrator's
 *    review. The card says so without the button, for this visit only: nothing is stored, so once the switch opens or an
 *    administrator approves, the next visit offers the button again (or, with PROVIDER granted, the way to the portal).
 *  - Identity's 403 `account-suspended`, or a 401 after the session was renewed: the session is over. It is closed here (otherwise the
 *    sign-in page sends a signed-in person straight back) and the person goes to sign in, coming back to this list. That last step
 *    REPLACES the page: closing the session already makes the host guard redirect to the sign-in page, and a push on top of it left two
 *    sign-in pages in the history, so «Back» opened the second one (P1 FE review, round 4).
 *  - Anything else, including a 403 that is not Identity's (a gateway rule): nothing is remembered; it can be retried.
 */
export function OrganizerProviderCard({ onNavigate }: { readonly onNavigate: (href: string) => void }): ReactNode {
  const { roles } = useClaims();
  if (isOrganizer(roles)) return <PortalLink onNavigate={onNavigate} />;
  if (mayBecomeOrganizerProvider(roles)) return <EnrollOffer onNavigate={onNavigate} />;
  return null;
}

function Card({ title, body, children, testID }: { readonly title: string; readonly body: string; readonly children: ReactNode; readonly testID: string }): ReactNode {
  const styles = useStyles();
  const palette = useColors();
  return (
    <View testID={testID} role="region" aria-label={title} style={{ gap: spacing[3], padding: spacing[4], borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface }}>
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {children}
    </View>
  );
}

function PortalLink({ onNavigate }: { readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  return (
    <Card testID="organizer-portal-card" title={t("host.organizer.portal.title")} body={t("host.organizer.portal.body")}>
      <View style={{ alignItems: "flex-start" }}>
        <ActionButton variant="secondary" icon="arrow" label={t("host.organizer.portal.action")} onPress={() => onNavigate(PORTAL_HOME)} testID="organizer-portal-link" />
      </View>
    </Card>
  );
}

function EnrollOffer({ onNavigate }: { readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const auth = useAuth();
  const { userId } = useClaims();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "failed" | "refused" | "review">(() => (userId && underReviewThisSession.has(userId) ? "review" : "idle"));
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    void readLocal(refusedKey(userId)).then((value) => { if (alive && value) setState("refused"); }, () => undefined);
    return () => { alive = false; };
  }, [userId]);
  const enroll = async (): Promise<void> => {
    if (state === "busy" || state === "refused" || state === "review") return;
    setState("busy");
    try {
      await auth.enrollAsProvider();
      onNavigate(ORGANIZER_FIRST_STEP);
    } catch (error) {
      if (isUnderReview(error)) {
        // Not stored on the device: unlike the administrator's block, it ends without anything changing here. Kept for this app session.
        if (userId) underReviewThisSession.add(userId);
        setState("review");
      } else if (isAdministratorBlock(error)) {
        setState("refused");
        if (userId) await writeLocal(refusedKey(userId), "1").catch(() => undefined);
      } else if (isSessionOver(error)) {
        await auth.signOut();
        router.replace(loginHref(CARD_HOME) as Href);
      } else {
        setState("failed");
      }
    }
  };
  // Blocked or under review: one compact notice, without the offer it cannot keep. It says where to write and offers the way to do it
  // (a 44 pt button); the address is also shown as selectable text, for a phone where mailto: opens nothing (no Mail app set up).
  if (state === "refused") return <SupportNotice text={t("host.organizer.enroll.refused")} testID="organizer-enroll-refused" />;
  if (state === "review") return <SupportNotice text={t("auth.organizerProviderReview")} testID="organizer-enroll-review" />;
  return (
    <Card testID="organizer-enroll-card" title={t("host.organizer.enroll.title")} body={t("host.organizer.enroll.body")}>
      {state === "failed" ? <View accessibilityLiveRegion="polite"><Notice kind="error">{t("host.organizer.enroll.failed")}</Notice></View> : null}
      <View style={{ alignItems: "flex-start" }}>
        <ActionButton icon="plus" label={state === "busy" ? t("host.organizer.enroll.busy") : t("host.organizer.enroll.action")} busy={state === "busy"} disabled={state === "busy"} onPress={() => { void enroll(); }} testID="organizer-enroll" />
      </View>
    </Card>
  );
}

function SupportNotice({ text, testID }: { readonly text: string; readonly testID: string }): ReactNode {
  const t = useT();
  const styles = useStyles();
  return (
    <View accessibilityLiveRegion="polite" testID={testID}>
      <Notice>
        <Text style={styles.body}>{text}</Text>
        <Text selectable style={[styles.body, { fontWeight: "600" }]} testID={`${testID}-email`}>{CONTACT_EMAIL}</Text>
        <View style={{ alignItems: "flex-start" }}>
          <ActionButton variant="secondary" icon="invitation" label={t("host.organizer.enroll.contact")} onPress={() => { void Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() => undefined); }} testID={`${testID}-contact`} />
        </View>
      </Notice>
    </View>
  );
}
