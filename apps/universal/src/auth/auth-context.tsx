import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type PropsWithChildren, type ReactNode } from "react";
import { IdentityClient, isExpired, type SessionManager, type AuthState, type DeviceVerificationInput, type LoginInput, type PasswordRecoveryInput, type PasswordResetInput, type RegisterInput, type RegistrationLocale, type RegistrationProof, type Session } from "@rsvp/auth";
import type { ApiClient } from "@rsvp/api-client";
import { claimsOf, type SessionClaims } from "../platform/session";
import { deviceTokens } from "../platform/device-tokens";

/** What a screen can do with the session. `state.status` is "loading" until the stored session is read. */
export interface AuthApi {
  readonly state: AuthState;
  readonly claims: SessionClaims;
  /**
   * Native sends the token of an already verified device with the credentials. A new device is answered with the structured
   * DEVICE_VERIFICATION_REQUIRED (`isDeviceVerificationRequired`): the code is already on its way to the e-mail.
   */
  signIn(input: LoginInput): Promise<Session>;
  /** Asks for a new sign-in code (the first one went out with the sign-in that needed it). Always 202. */
  requestDeviceCode(input: { readonly email: string; readonly password: string }): Promise<void>;
  /** Checks the code, opens the session and, on native, keeps the device token when the person asked to remember the device. */
  verifyDeviceCode(input: DeviceVerificationInput): Promise<Session>;
  /** `email_verified` of the session: null when the token does not say (the API still decides and answers EMAIL_VERIFICATION_REQUIRED). */
  readonly emailVerified: boolean | null;
  /** Sends the 6-digit code that verifies the signed-in e-mail (needed to publish and to send to guests). */
  requestEmailCode(): Promise<void>;
  /** Checks that code and renews the session so it carries the verified e-mail. Resolves false when the e-mail is verified but the session could not be renewed (the next publish would be refused with a stale claim). */
  verifyEmailCode(code: string): Promise<boolean>;
  register(input: RegisterInput, prepare?: (session: Session) => Promise<void>): Promise<Session>;
  /** Sign-up step 1 (Identity 2.3.0): always resolves for a well-formed address, whether or not it has an account. */
  requestRegistrationEmailCode(email: string, locale?: RegistrationLocale): Promise<void>;
  /** Sign-up step 1: the right 6-digit code answers a single-use proof; every other case is one identical 422. */
  verifyRegistrationEmailCode(email: string, code: string): Promise<RegistrationProof>;
  requestRecovery(input: PasswordRecoveryInput): Promise<void>;
  /** Sets the new password from a recovery link. Identity ends every session, so this one is closed too. */
  resetPassword(input: PasswordResetInput): Promise<void>;
  /** Confirms the e-mail from a verification link; a signed-in session is renewed so it knows. */
  confirmEmail(token: string): Promise<void>;
  /** Asks Identity for a new verification link for the signed-in account. */
  resendVerification(): Promise<void>;
  signOut(): Promise<void>;
  /** A valid access token for handing the session to the app's own web view (renewed first when stale); null when signed out. Never log it. */
  freshAccessToken(): Promise<string | null>;
  retrySession(): Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

export function useAuth(): AuthApi {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("Wrap the app in <AppProviders>");
  return auth;
}

/** Bridges the framework-free SessionManager to React and restores the stored session once on mount. */
export function AuthProvider({ manager, identityClient, children }: PropsWithChildren<{ readonly manager: SessionManager; readonly identityClient: ApiClient }>): ReactNode {
  const state = useSyncExternalStore((listener) => manager.subscribe(listener), () => manager.getState(), () => manager.getState());
  useEffect(() => { void manager.restore(); }, [manager]);
  // The e-mail the person verified in this tab: shown at once even if the renewed token is slow to arrive.
  const [verifiedUser, setVerifiedUser] = useState<string | null>(null);
  const value = useMemo<AuthApi>(() => {
    const identity = new IdentityClient(identityClient);
    const accessToken = async (): Promise<string> => {
      const token = await manager.tokenStore.getAccessToken();
      if (!token) throw new Error("Sign in first");
      return token;
    };
    const session = state.session;
    return {
      state, claims: claimsOf(session),
      emailVerified: session === null ? null : session.emailVerified === true || verifiedUser === session.userId ? true : session.emailVerified ?? null,
      signIn: async (input) => manager.signIn({ ...input, ...(input.deviceToken ? {} : await deviceTokens.get(input.email).then((token) => (token ? { deviceToken: token } : {}))) }),
      requestDeviceCode: (input) => identity.requestLoginDeviceCode(input),
      verifyDeviceCode: async (input) => {
        const { session: opened, deviceToken } = await manager.signInWithDeviceCode(input);
        if (deviceToken && input.rememberDevice) await deviceTokens.set(input.email, deviceToken).catch(() => undefined);
        return opened;
      },
      requestEmailCode: async () => identity.requestEmailVerificationCode(await accessToken()),
      verifyEmailCode: async (code) => {
        await identity.verifyEmailVerificationCode(await accessToken(), code);
        if (session) setVerifiedUser(session.userId);
        return manager.refresh().then(() => true, () => false);
      },
      register: (input, prepare) => manager.register(input, prepare),
      requestRegistrationEmailCode: (email, locale) => identity.requestRegistrationEmailCode(email, locale),
      verifyRegistrationEmailCode: (email, code) => identity.verifyRegistrationEmailCode(email, code),
      requestRecovery: (input) => identity.requestPasswordRecovery(input),
      resetPassword: async (input) => { await identity.resetPassword(input); await manager.logout().catch(() => undefined); },
      confirmEmail: async (token) => { await identity.confirmEmail(token); if (manager.getState().session) await manager.refresh().catch(() => undefined); },
      resendVerification: async () => {
        const accessToken = await manager.tokenStore.getAccessToken();
        if (!accessToken) throw new Error("Sign in to ask for a new link");
        await identity.resendEmailVerification(accessToken);
      },
      signOut: () => manager.logout().catch(() => undefined),
      freshAccessToken: async () => {
        const session = await manager.get();
        if (!session) return null;
        if (isExpired(session.accessToken)) { try { await manager.refresh(); } catch { return null; } }
        return manager.tokenStore.getAccessToken();
      },
      retrySession: async () => { await manager.restore(); }
    };
  }, [manager, identityClient, state, verifiedUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Fixed session for tests and previews: no network, no storage. */
export function StaticAuthProvider({ claims, children }: PropsWithChildren<{ readonly claims: SessionClaims }>): ReactNode {
  const value = useMemo<AuthApi>(() => ({
    state: claims.userId ? { status: "authenticated", session: { accessToken: "", refreshToken: "", expiresIn: 0, userId: claims.userId, roles: [...claims.roles], organizationIds: [...claims.organizationIds], ...(claims.emailVerified === undefined ? {} : { emailVerified: claims.emailVerified }) } } : { status: "anonymous", session: null },
    claims,
    emailVerified: claims.userId ? claims.emailVerified ?? null : null,
    signIn: async () => { throw new Error("Static session"); },
    requestDeviceCode: async () => { throw new Error("Static session"); },
    verifyDeviceCode: async () => { throw new Error("Static session"); },
    requestEmailCode: async () => { throw new Error("Static session"); },
    verifyEmailCode: async () => { throw new Error("Static session"); },
    register: async () => { throw new Error("Static session"); },
    requestRegistrationEmailCode: async () => { throw new Error("Static session"); },
    verifyRegistrationEmailCode: async () => { throw new Error("Static session"); },
    requestRecovery: async () => undefined,
    resetPassword: async () => undefined,
    confirmEmail: async () => undefined,
    resendVerification: async () => undefined,
    signOut: async () => undefined,
    freshAccessToken: async () => null,
    retrySession: async () => undefined
  }), [claims]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
