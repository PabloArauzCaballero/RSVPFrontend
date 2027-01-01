import { useRef, type PropsWithChildren, type ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Redirect, useGlobalSearchParams, usePathname, useRouter, type Href } from "expo-router";
import { decideRoute, safeReturnTo, type RouteGroup } from "@rsvp/auth";
import { typography } from "@rsvp/design-tokens";
import { useColors } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { useAuth } from "./auth-context";
import { useConfirmSignOut } from "./sign-out";
import { AuthLayout, useAuthStyles, SubmitButton } from "./auth-ui";
import { destinationAfterSignIn, firstStepFor, homeFor, loginHref, PARTNER_REQUEST_ROUTE } from "./routes";


/** The path the person was trying to open, with its query, so sign-in can bring them back to it. */
export function currentLocation(pathname: string, params: Readonly<Record<string, string | string[] | undefined>>): string {
  const query = new URLSearchParams();
  const segments = pathname.split("/");
  for (const [key, value] of Object.entries(params)) {
    if (key === "returnTo") continue;
    const first = Array.isArray(value) ? value[0] : value;
    // Dynamic route segments (`/editor/[section]`) come back as params too; the pathname already carries them.
    if (first !== undefined && !segments.includes(first)) query.set(key, first);
  }
  const text = query.toString();
  return text ? `${pathname}?${text}` : pathname;
}

export function Checking(): ReactNode {
  const authStyles = useAuthStyles();
  const t = useT();
  const palette = useColors();
  return (
    <View role="main" style={authStyles.centered} accessibilityLiveRegion="polite">
      <ActivityIndicator accessibilityLabel={t("auth.guard.checking")} color={palette.primary} />
      <Text style={{ color: palette.textMuted, fontSize: typography.fontSize.base }}>{t("auth.guard.checking")}</Text>
    </View>
  );
}

function SessionUnavailable(): ReactNode {
  const auth = useAuth();
  const t = useT();
  return (
    <AuthLayout title={t("auth.restoreUnavailable.title")} intro={t("auth.restoreUnavailable.body")} illustration="offline">
      <SubmitButton label={t("auth.restoreUnavailable.retry")} busyLabel={t("auth.guard.checking")} busy={false} onPress={() => { void auth.retrySession(); }} testID="retry-session" />
    </AuthLayout>
  );
}

/** `group` is the one that refused: a signed-in account kept out of (provider) is offered the partner request (DPA-10). */
function Forbidden({ home, group }: { readonly home: string | null; readonly group: RouteGroup }): ReactNode {
  const confirmSignOut = useConfirmSignOut();
  const authStyles = useAuthStyles();
  const t = useT();
  const goTo = useNavigateTo();
  return (
    <AuthLayout title={t("auth.guard.forbiddenTitle")} intro={home ? t("auth.guard.forbiddenBody") : t("auth.guard.noRole")} illustration="noAccess">
      <View style={authStyles.form}>
        {home ? <SubmitButton label={t("auth.guard.goHome")} busyLabel={t("auth.guard.goHome")} busy={false} onPress={() => goTo(home)} testID="forbidden-home" /> : null}
        {group === "provider" ? <Pressable accessibilityRole="link" accessibilityLabel={t("auth.guard.partnerRequest")} onPress={() => goTo(PARTNER_REQUEST_ROUTE)} style={authStyles.link} testID="forbidden-partner-request"><Text style={authStyles.linkText}>{t("auth.guard.partnerRequest")}</Text></Pressable> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.signOut")} onPress={() => confirmSignOut()} style={authStyles.link}><Text style={authStyles.linkText}>{t("common.signOut")}</Text></Pressable>
      </View>
    </AuthLayout>
  );
}

function useNavigateTo(): (href: string) => void {
  const router = useRouter();
  return (href) => router.replace(href as Href);
}

/**
 * Guards a route group by role (REQ-F05-03). Anonymous visitors go to sign-in carrying the page
 * they wanted; signed-in people without the role see why, with a way to their own space.
 */
export function RouteGuard({ group, children }: PropsWithChildren<{ readonly group: RouteGroup }>): ReactNode {
  const { state } = useAuth();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  // The page to come back to, frozen at the first render that sends the person to sign in. A session that ends while a screen is open renders
  // this guard again while the redirect navigates, and the router then reports a transitional location ("/" and no params): without the freeze
  // that second render won and sign-in brought the person to their home instead of the screen they were on (bugs/catalogo, P2 review of FE #282).
  const returnTo = useRef<string | null>(null);
  if (state.status === "loading") return <Checking />;
  if (state.status === "unavailable") return <SessionUnavailable />;
  const decision = decideRoute(state.session ? state.session.roles : null, group);
  if (decision.type === "login") {
    returnTo.current ??= currentLocation(pathname, params);
    return <Redirect href={loginHref(returnTo.current) as Href} />;
  }
  returnTo.current = null;
  if (decision.type === "forbidden") return <Forbidden home={state.session ? homeFor(state.session.roles) : null} group={group} />;
  return <>{children}</>;
}

/** Public auth pages: someone who is already signed in goes straight to their space (or back to where they came from). */
export function RedirectIfSignedIn({ returnTo, newAccount = false, children }: PropsWithChildren<{ readonly returnTo: string | null; /** Sign-up page: an account created right here goes to the first step of its role instead of the usual home. */ readonly newAccount?: boolean }>): ReactNode {
  const { state } = useAuth();
  const arrivedAnonymous = useRef<boolean | null>(null);
  if (state.status === "loading") return <Checking />;
  if (state.status === "unavailable") return <SessionUnavailable />;
  if (arrivedAnonymous.current === null) arrivedAnonymous.current = !state.session;
  if (state.session) {
    const fresh = newAccount && arrivedAnonymous.current && !safeReturnTo(returnTo) ? firstStepFor(state.session.roles) : null;
    return <Redirect href={(fresh ?? destinationAfterSignIn(state.session.roles, returnTo)) as Href} />;
  }
  return <>{children}</>;
}

