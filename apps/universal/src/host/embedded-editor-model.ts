/**
 * The design editor inside the app (decision 10, 29-nov): iOS and Android open the SAME web editor in a web view, already signed
 * in. This is the part that can be tested without a device: which address loads, what the page may navigate to, how the session
 * reaches the page and what the page says back. The session is never part of an address: it is a script handed to the web view
 * (as the guest's credential is), and it only runs on the app's own origin.
 */

/** Messages the web editor posts to the app. */
export const EDITOR_MESSAGES = { dirty: "rsvp.editor.dirty", needSession: "rsvp.session.need", signedOut: "rsvp.session.lost" } as const;
/** The event the app dispatches in the page with a renewed session. */
export const SESSION_EVENT = "rsvp:session";
/** Where the app leaves the short-lived access token for the page's own session manager to read. */
export const SESSION_GLOBAL = "__RSVP_APP_TOKEN__";
/**
 * The app's explicit word that this page runs inside its web view (M6): the page then draws no frame of its own (no web header, no
 * second «Volver»), because the app already has its own. Set by the same script, before the page loads; never guessed from the user agent.
 */
export const EMBED_GLOBAL = "__RSVP_EMBEDDED__";
export const EMBED_VALUE = "app";

export type EditorMessage = { readonly kind: "dirty"; readonly dirty: boolean } | { readonly kind: "needSession" } | { readonly kind: "signedOut" };

import { LOCALE_STORAGE_KEY } from "../platform/locale-key";

const trimSlash = (value: string): string => value.replace(/\/+$/, "");

/** `${origin}/diseno?c={id}`: the editor of that celebration. */
export const editorUrl = (origin: string, celebrationId: string): string => `${trimSlash(origin)}/diseno?c=${encodeURIComponent(celebrationId)}`;

export function parseEditorMessage(raw: string): EditorMessage | null {
  try {
    const value = JSON.parse(raw) as { type?: unknown; dirty?: unknown };
    if (value.type === EDITOR_MESSAGES.dirty && typeof value.dirty === "boolean") return { kind: "dirty", dirty: value.dirty };
    if (value.type === EDITOR_MESSAGES.needSession) return { kind: "needSession" };
    if (value.type === EDITOR_MESSAGES.signedOut) return { kind: "signedOut" };
  } catch { /* not ours */ }
  return null;
}

export type EditorNavigation = { readonly kind: "allow" } | { readonly kind: "external"; readonly url: string } | { readonly kind: "block" };

/** The editor stays on the app's own origin; any other web address leaves for the system browser; anything else never loads. */
export function decideEditorNavigation(raw: string, origin: string): EditorNavigation {
  let url: URL;
  try { url = new URL(raw); } catch { return { kind: "block" }; }
  if (url.protocol === "about:") return { kind: "allow" };
  if (url.protocol !== "https:" && url.protocol !== "http:") return { kind: "block" };
  // The web login would sign in a second time inside the editor: the app is the one that is signed in.
  if (url.origin === new URL(origin).origin && /^\/(login|registro|recuperar|restablecer)(\/|$)/.test(url.pathname)) return { kind: "block" };
  return url.origin === new URL(origin).origin ? { kind: "allow" } : { kind: "external", url: url.toString() };
}

/**
 * Runs before the page loads, main frame only, and only on the app's own origin: says «inside the app» (M6), hands over the access token
 * and, when given, the app's language (the page otherwise picks its own from the device, so an app switched to English opened a Spanish editor).
 */
export function sessionScript(origin: string, accessToken: string, locale?: string): string {
  const language = locale ? `try{window.localStorage.setItem(${JSON.stringify(LOCALE_STORAGE_KEY)},${JSON.stringify(locale)});}catch(e){}` : "";
  return `(function(){try{if(window.location.origin!==${JSON.stringify(new URL(origin).origin)})return;window.${EMBED_GLOBAL}=${JSON.stringify(EMBED_VALUE)};window.${SESSION_GLOBAL}=${JSON.stringify(accessToken)};${language}}catch(e){}})();true;`;
}

/** A renewed session for the page already open (it asked for one because its token expired); null when the app has none. */
export function renewScript(accessToken: string | null): string {
  return `(function(){try{window.dispatchEvent(new CustomEvent(${JSON.stringify(SESSION_EVENT)},{detail:{accessToken:${JSON.stringify(accessToken)}}}));}catch(e){}})();true;`;
}
