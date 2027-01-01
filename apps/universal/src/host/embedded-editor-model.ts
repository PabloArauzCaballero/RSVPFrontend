/**
 * The protocol between the web editor and the app builds that opened it inside a web view (decision 10, 29-nov, up to build 29).
 * From the native editor on (owner's decision, 30-nov) the app no longer opens the web editor, but the builds already installed
 * still do: the page keeps speaking this protocol to them (`platform/embedded-session.ts`) until the minimum supported build has
 * the native editor. The session is never part of an address: the old app hands it over in a script, on its own origin only.
 */

/** Messages the web editor posts to the app. */
export const EDITOR_MESSAGES = { dirty: "rsvp.editor.dirty", needSession: "rsvp.session.need", signedOut: "rsvp.session.lost" } as const;
/** The event the app dispatches in the page with a renewed session. */
export const SESSION_EVENT = "rsvp:session";
/** Where the app leaves the short-lived access token for the page's own session manager to read. */
export const SESSION_GLOBAL = "__RSVP_APP_TOKEN__";
