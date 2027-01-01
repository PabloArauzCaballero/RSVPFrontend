import type { TokenPair, TokenStore } from "@rsvp/api-client";

export type Role = "HOST" | "PLANNER" | "PROVIDER" | "ADMIN" | "GUEST";
export const ROLES: readonly Role[] = ["HOST", "PLANNER", "PROVIDER", "ADMIN", "GUEST"];

/** A signed-in person: the rotating token pair plus the claims Identity put in the access token. */
/** `refreshToken` is "" when the cookie transport keeps it out of JavaScript. */
export interface Session extends Omit<TokenPair, "refreshToken"> { refreshToken: string; userId: string; roles: Role[]; organizationIds: string[];
  /** `email_verified` claim: absent when the token does not say (older Identity). Decides what to show; the API enforces. */
  emailVerified?: boolean; }
export interface SessionStore extends TokenStore { getSession(): Promise<Session | null>; setSession(session: Session): Promise<void>; }

export type AuthStatus = "loading" | "unavailable" | "anonymous" | "authenticated";
export interface AuthState { readonly status: AuthStatus; readonly session: Session | null; }
