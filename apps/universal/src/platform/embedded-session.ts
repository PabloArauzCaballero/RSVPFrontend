import { ApiError } from "@rsvp/api-client";
import type { TokenPair } from "@rsvp/api-client";
import type { IdentityApi, Session } from "@rsvp/auth";
import { EDITOR_MESSAGES, EMBED_GLOBAL, EMBED_VALUE, SESSION_EVENT, SESSION_GLOBAL } from "../host/embedded-editor-model";

/**
 * The web app running inside the native app's web view (the design editor, decision 10). The app is the one that is signed in:
 * it leaves a short-lived access token in the page before it loads and answers when the page asks for a new one. Nothing about
 * the session is in an address, in storage or in a log, and the refresh token never reaches the page.
 */

interface NativeBridge { postMessage(data: string): void }
type Embedded = { ReactNativeWebView?: NativeBridge } & { [SESSION_GLOBAL]?: unknown; [EMBED_GLOBAL]?: unknown };

const host = (): Embedded | null => (typeof window === "undefined" ? null : (window as unknown as Embedded));

const RENEW_TIMEOUT_MS = 10_000;
const UNAUTHORIZED = 401;

/** The access token the app left for this page, or null outside the app. It is taken once: it no longer sits on `window` afterwards. */
export function embeddedAccessToken(): string | null {
  const page = host();
  const token = page?.[SESSION_GLOBAL];
  if (!page?.ReactNativeWebView) return null;
  delete page[SESSION_GLOBAL];
  return typeof token === "string" && token ? token : null;
}

/** Once the app said so, the page stays «inside the app» for its whole life (an in-page navigation never brings the web frame back). */
let embedded = false;

/**
 * True when this page runs inside the app's web view. The signal is the app's explicit word: the script it injects before the page
 * loads sets `EMBED_GLOBAL`. Never the user agent: a browser that looks like a phone is still a browser with its own frame. The web
 * deploys on its own schedule, so the builds already installed (they inject the session but not this word) are still recognised by the
 * bridge their web view adds; that fallback can go once the minimum supported build injects the word.
 */
export function isEmbedded(): boolean {
  if (embedded) return true;
  const page = host();
  embedded = page?.[EMBED_GLOBAL] === EMBED_VALUE || Boolean(page?.ReactNativeWebView);
  return embedded;
}

/** Tests only: forget what the app said. */
export const resetEmbedded = (): void => { embedded = false; };

/** Tells the app something about the page (never a secret). Does nothing outside the app. */
export function postToApp(message: { readonly type: string; readonly [key: string]: unknown }): void {
  host()?.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

/** Asks the app for a renewed access token. Resolves a session, rejects 401 when the app is signed out, or a network-like error when it does not answer. */
export function renewFromApp(): Promise<TokenPair> {
  return new Promise<TokenPair>((resolve, reject) => {
    const finish = (): void => { clearTimeout(timer); window.removeEventListener(SESSION_EVENT, onSession); };
    const onSession = (event: Event): void => {
      finish();
      const token = (event as CustomEvent<{ accessToken?: unknown }>).detail?.accessToken;
      if (typeof token === "string" && token) resolve({ accessToken: token, expiresIn: 0 });
      else { postToApp({ type: EDITOR_MESSAGES.signedOut }); reject(new ApiError(UNAUTHORIZED, "embedded")); }
    };
    const timer = setTimeout(() => { finish(); reject(new Error("The app did not answer.")); }, RENEW_TIMEOUT_MS);
    window.addEventListener(SESSION_EVENT, onSession);
    postToApp({ type: EDITOR_MESSAGES.needSession });
  });
}

const unsupported = (): never => { throw new Error("Sign-in is handled by the app."); };

/** Identity as the page sees it inside the app: it only renews, through the app. */
export const embeddedIdentity: IdentityApi = {
  login: async (): Promise<Session> => unsupported(),
  register: async (): Promise<Session> => unsupported(),
  verifyLoginDeviceCode: async () => unsupported(),
  refresh: () => renewFromApp(),
  logout: async () => undefined,
  transport: "body"
};
