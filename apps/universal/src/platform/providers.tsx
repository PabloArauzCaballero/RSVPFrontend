import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { createSessionQueryCache } from "@rsvp/query-hooks";
import { I18nextProvider, useTranslation } from "react-i18next";
import { createApiClient, type ApiClient } from "@rsvp/api-client";
import { IdentityClient, SessionManager, browserCoordinator, createMemorySessionStore, inProcessCoordinator, sessionFromTokens } from "@rsvp/auth";
import { createI18n, resolveLocale, supportedLocales, type AppLocale, type Translate } from "@rsvp/i18n";
import { UiProvider, stringsFor } from "@rsvp/ui";
import { AuthProvider, StaticAuthProvider, useAuth } from "../auth/auth-context";
import { SignOutProvider } from "../auth/sign-out";
import { LeaveGuardProvider } from "../host/leave-guard";
import { useAppStateFocus } from "./app-focus";
import { PushLifecycle } from "../push/lifecycle";
import { deviceLanguages } from "./device-languages";
import { readLocalePreference, writeLocalePreference } from "./preferences";
import { embeddedAccessToken, embeddedIdentity } from "./embedded-session";
import { createAppSessionStore, type SessionClaims } from "./session";
import { secureStorage } from "./secure-storage";
import { useScheme, useThemeHydration } from "./theme";
import { createOfflineRuntime, OfflineProvider, useOfflineRuntime } from "../offline/offline-context";
import { offlineVault } from "../offline/vault";

/**
 * Everything a screen needs from the platform, through context: the API client, the session
 * claims (for what to show; the API enforces access) and the translator.
 */

/** The local gateway: only a development run may fall back to it. */
const DEVELOPMENT_API_URL = "http://localhost:8000";

/**
 * The gateway the app talks to (A8). A release build must carry `EXPO_PUBLIC_API_URL` (an EAS environment variable of the build profile, the Docker build
 * arg on web), and it must be https or same-origin (`/api` behind the web image's nginx): a store build that silently
 * pointed at localhost, or sent tokens over plain http, would look installed and fail on every screen. So it fails at boot.
 */
export function resolveApiUrl(value: string | undefined, development: boolean): string {
  const url = value?.trim();
  if (!url) {
    if (development) return DEVELOPMENT_API_URL;
    throw new Error("EXPO_PUBLIC_API_URL is not set: a release build needs the gateway URL (an EAS environment variable or the Docker build arg).");
  }
  if (!development && !url.startsWith("/") && !url.startsWith("https://")) throw new Error(`EXPO_PUBLIC_API_URL must be https or same-origin in a release build, got ${url}.`);
  return url.replace(/\/$/, "");
}

/** Metro sets __DEV__; outside it (tests, tooling) NODE_ENV decides. */
const isDevelopmentRun = (): boolean => (typeof __DEV__ === "boolean" ? __DEV__ : process.env.NODE_ENV !== "production");

interface Platform {
  readonly client: ApiClient;
  readonly locale: AppLocale;
  readonly setLocale: (locale: AppLocale) => void;
}

const PlatformContext = createContext<Platform | null>(null);

/** The first supported language in the person's own order (es-* → es-BO, en-* → en-US); es-BO when none is supported. */
export function deviceLocale(): AppLocale {
  return resolveLocale(null, deviceLanguages());
}

export interface AppRuntime {
  readonly manager: SessionManager;
  /** Authenticated client for screens: sends the access token and renews it silently on a 401. */
  readonly client: ApiClient;
  /** Anonymous client for the Identity calls themselves (login, register, recovery). */
  readonly identityClient: ApiClient;
}

const NO_TOKENS = { getAccessToken: async () => null, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined };

/** Where the API gateway is: the base of the few public addresses a screen draws by itself (a photo), like the client's. */
export const publicApiUrl = (): string => resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, isDevelopmentRun());

/** The real session wiring: stored tokens → SessionManager → api-client with refresh and logout (REQ-F05-01/02/06). */
export function createAppRuntime(baseUrl = publicApiUrl()): AppRuntime {
  const identityClient = createApiClient({ baseUrl, tokenStore: NO_TOKENS, refreshSession: { refresh: async () => { throw new Error("Identity calls are anonymous"); } } });
  // Inside the app's web view (the design editor): the app is the one signed in; this page borrows its short-lived token and asks it to renew.
  const embedded = embeddedAccessToken();
  // Web: every tab shares the refresh cookie, so rotations are serialised across tabs (A21). Native: one context.
  const manager = embedded
    ? new SessionManager(createMemorySessionStore(sessionFromTokens({ accessToken: embedded, refreshToken: "", expiresIn: 0 })), embeddedIdentity, inProcessCoordinator())
    : new SessionManager(createAppSessionStore(), new IdentityClient(identityClient, secureStorage ? "body" : "cookie"),
      secureStorage ? inProcessCoordinator() : browserCoordinator());
  const client = createApiClient({ baseUrl, tokenStore: manager.tokenStore, refreshSession: manager.refreshSession });
  return { manager, client, identityClient };
}

export const createAppClient = (baseUrl?: string): ApiClient => createAppRuntime(baseUrl).client;

export interface AppProvidersProps {
  /** Tests: a fake client. Without `runtime`, the session is the fixed `claims` (or anonymous). */
  readonly client?: ApiClient;
  readonly claims?: SessionClaims;
  readonly runtime?: AppRuntime;
  readonly locale?: AppLocale;
  /** Tests: a fixed cache. It is still emptied when the signed-in user changes. */
  readonly queryClient?: QueryClient;
}

/**
 * `networkMode: "always"`: a request is tried and fails even when the browser says it is offline. The default pauses it instead, and a paused
 * mutation is sent by itself when the network returns: a queue of changes nobody confirmed, with the button spinning meanwhile.
 */
const QUERY_DEFAULTS = { queries: { retry: 1, networkMode: "always", refetchOnReconnect: true }, mutations: { networkMode: "always" } } as const;

/**
 * B12: the query cache follows the signed-in person. Entries are hashed under `claims.userId`, and when it changes (sign-out, another
 * account, session lost) everything cached for the previous person is cancelled and dropped. The switch runs during render, before any
 * child of the new session can read or fetch; it is idempotent (a repeated render with the same user is a no-op) and React Query
 * notifies its listeners asynchronously, so no other component is updated while this one renders.
 */
function SessionQueryProvider({ queryClient, api, keep, children }: PropsWithChildren<{ readonly queryClient?: QueryClient; readonly api: ApiClient; /** The app with its real session keeps copies on the phone; a fixed session (tests, previews) does not. */ readonly keep: boolean }>): ReactNode {
  const { claims: { userId }, state } = useAuth();
  useAppStateFocus();
  const [cache] = useState(() => createSessionQueryCache({ client: queryClient, defaults: QUERY_DEFAULTS, userId }));
  const offline = useOfflineRuntime(() => createOfflineRuntime(cache.client, api, keep ? offlineVault : null));
  offline.select(userId);
  cache.switchUser(userId);
  return <QueryClientProvider client={cache.client}><OfflineProvider runtime={offline} status={state.status} userId={userId}>{children}</OfflineProvider></QueryClientProvider>;
}

const ANONYMOUS_CLAIMS: SessionClaims = { userId: null, roles: [], organizationIds: [] };

export function AppProviders({ children, client, claims, runtime, locale, queryClient }: PropsWithChildren<AppProvidersProps>): ReactNode {
  const [app] = useState<AppRuntime | null>(() => (runtime ?? (client || claims ? null : createAppRuntime())));
  const [stored, setStored] = useState<string | null>(null);
  const [chosen, setChosen] = useState<AppLocale | null>(null);
  useEffect(() => { void readLocalePreference().then(setStored); }, []);
  // An explicit choice beats the stored one, which beats the prop default and the device language (REQ-F06-05).
  const resolvedLocale = chosen ?? (stored ? resolveLocale(stored, []) : locale ?? deviceLocale());
  const setLocale = useCallback((next: AppLocale) => { setChosen(next); void writeLocalePreference(next); }, []);
  const i18n = useMemo(() => createI18n(resolvedLocale), [resolvedLocale]);
  const platform = useMemo<Platform>(() => ({ client: client ?? app?.client ?? createAppClient(), locale: resolvedLocale, setLocale }), [client, app, resolvedLocale, setLocale]);
  // The scheme is the person's choice or the system's. Style sheets are chosen per scheme at render time, so a change remounts the tree once (rare, and the stored choice makes it a start-up event on native).
  const scheme = useScheme();
  useThemeHydration();
  const body = <SessionQueryProvider queryClient={queryClient} api={platform.client} keep={app !== null}><PlatformContext.Provider value={platform}><UiProvider scheme={scheme} strings={stringsFor(resolvedLocale)}><SignOutProvider><LeaveGuardProvider><PushLifecycle client={platform.client} /><Fragment key={scheme}>{children}</Fragment></LeaveGuardProvider></SignOutProvider></UiProvider></PlatformContext.Provider></SessionQueryProvider>;
  return (
    <I18nextProvider i18n={i18n}>
      {app ? <AuthProvider manager={app.manager} identityClient={app.identityClient}>{body}</AuthProvider> : <StaticAuthProvider claims={claims ?? ANONYMOUS_CLAIMS}>{body}</StaticAuthProvider>}
    </I18nextProvider>
  );
}

function usePlatform(): Platform {
  const platform = useContext(PlatformContext);
  if (!platform) throw new Error("Wrap the app in <AppProviders>");
  return platform;
}

export const useApiClient = (): ApiClient => usePlatform().client;
export const useClaims = (): SessionClaims => useAuth().claims;
export const useLocale = (): AppLocale => usePlatform().locale;
/** The active language and the way to change it; the choice is remembered across launches. */
export const useLocalePreference = (): { readonly locale: AppLocale; readonly setLocale: (locale: AppLocale) => void; readonly options: readonly AppLocale[] } => {
  const { locale, setLocale } = usePlatform();
  return { locale, setLocale, options: supportedLocales };
};

/** `t` with the same signature everywhere (screens, theme engine). The same function until the language changes, so a memoized row can take it. */
export function useT(): Translate {
  const { t } = useTranslation();
  return useCallback((key, values) => t(key, values ?? {}), [t]);
}
