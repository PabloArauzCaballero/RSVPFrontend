import { useEffect, useState, type ReactNode } from "react";
import { ApiError } from "@rsvp/api-client";
import { Text, View } from "react-native";
import { isOrganizer, mayBecomeOrganizerProvider } from "@rsvp/auth";
import { radius, spacing } from "@rsvp/design-tokens";
import { useColors } from "@rsvp/ui";
import { useAuth } from "../auth/auth-context";
import { ORGANIZER_FIRST_STEP, loginHref } from "../auth/routes";
import { readLocal, writeLocal } from "../platform/local-store";
import { useClaims, useT } from "../platform/providers";
import { ActionButton, Notice, useStyles } from "./ui";

/** Where an organizer's business lives (the provider portal). */
const PORTAL_HOME = "/portal";
/** The list of celebrations, where this card lives: the person comes back here after signing in again. */
const CARD_HOME = "/celebraciones";
const STATUS_UNAUTHORIZED = 401;
const STATUS_FORBIDDEN = 403;
const refusedKey = (userId: string): string => `rsvp.organizer.${userId}.enroll-refused`;

/**
 * P1 · «Organizador = proveedor», on the list of celebrations («Eventos de mis clientes» for an organizer):
 *  - an organizer (PLANNER + PROVIDER) gets the way back to its provider portal;
 *  - an organizer created before Identity 2.6.0 (PLANNER only) is offered to appear in the marketplace: the button adds PROVIDER to its
 *    own account (POST /identity/users/me/provider-enrollment), renews the session and opens the sign-up of its provider profile.
 *    Nothing happens without that tap: the role is never given to someone who did not ask.
 * Any other account sees nothing.
 * Failures say what really happened: a 403 (an administrator blocked the provider role, Identity 2.6.0) says so, hides the button and
 * remembers it on this device; a 401 after the session was renewed means the session is over and sends the person to sign in; anything
 * else is a connection problem that may be retried.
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
  const [state, setState] = useState<"idle" | "busy" | "failed" | "refused">("idle");
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    void readLocal(refusedKey(userId)).then((value) => { if (alive && value) setState("refused"); }, () => undefined);
    return () => { alive = false; };
  }, [userId]);
  const enroll = async (): Promise<void> => {
    if (state === "busy" || state === "refused") return;
    setState("busy");
    try {
      await auth.enrollAsProvider();
      onNavigate(ORGANIZER_FIRST_STEP);
    } catch (error) {
      if (error instanceof ApiError && error.status === STATUS_FORBIDDEN) {
        setState("refused");
        if (userId) await writeLocal(refusedKey(userId), "1").catch(() => undefined);
      } else if (error instanceof ApiError && error.status === STATUS_UNAUTHORIZED) {
        onNavigate(loginHref(CARD_HOME));
      } else {
        setState("failed");
      }
    }
  };
  return (
    <Card testID="organizer-enroll-card" title={t("host.organizer.enroll.title")} body={t("host.organizer.enroll.body")}>
      {state === "failed" ? <View accessibilityLiveRegion="polite"><Notice kind="error">{t("host.organizer.enroll.failed")}</Notice></View> : null}
      {state === "refused" ? <View accessibilityLiveRegion="polite" testID="organizer-enroll-refused"><Notice>{t("host.organizer.enroll.refused")}</Notice></View> : (
        <View style={{ alignItems: "flex-start" }}>
          <ActionButton icon="plus" label={state === "busy" ? t("host.organizer.enroll.busy") : t("host.organizer.enroll.action")} busy={state === "busy"} disabled={state === "busy"} onPress={() => { void enroll(); }} testID="organizer-enroll" />
        </View>
      )}
    </Card>
  );
}
