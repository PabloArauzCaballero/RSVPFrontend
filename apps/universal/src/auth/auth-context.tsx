import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type PropsWithChildren, type ReactNode } from "react";
import { IdentityClient, isExpired, type SessionManager, type AuthState, type DeviceVerificationInput, type LoginInput, type PasswordRecoveryInput, type PasswordRecoveryToken, type PasswordChangeInput, type PasswordResetInput, type RegisterInput, type RegistrationLocale, type RegistrationProof, type Session } from "@rsvp/auth";

/** E1 step 3 as a screen sees it: the address (to keep the device token under it), the verified token, the new password and «remember». */
export interface RecoveryResetInput { readonly email: string; readonly resetToken: string; readonly newPassword: string; readonly rememberDevice: boolean }
import { ApiError, type ApiClient } from "@rsvp/api-client";
import { claimsOf, type SessionClaims } from "../platform/session";
import { deviceTokens } from "../platform/device-tokens";
import { trustedDeviceName } from "../platform/device-name";

const STATUS_UNAUTHORIZED = 401;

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
  /** Checks the code, opens the session and, on native, keeps the device token when the person asked to remember the device. The device's name is added here. */
  verifyDeviceCode(input: Omit<DeviceVerificationInput, "deviceName">): Promise<Session>;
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
  /** E1: e-mails a 6-digit recovery code. Always resolves for a well-formed address, whether or not it has an account. */
  requestRecoveryCode(email: string, locale?: RegistrationLocale): Promise<void>;
  /** E1: the right code answers a single-use reset token; every other case is one identical 422 on `code`. */
  verifyRecoveryCode(email: string, code: string): Promise<PasswordRecoveryToken>;
  /** E1: sets the new password and signs this device in (Identity ends every other session); on native keeps the device token when remembered. */
  resetWithRecoveryCode(input: RecoveryResetInput): Promise<Session>;
  /** Sets the new password from a recovery link. Identity ends every session, so this one is closed too. */
  resetPassword(input: PasswordResetInput): Promise<void>;
  /** Changes the password of the signed-in account. Identity ends the other sessions and answers a new one for this device, kept here. */
  changePassword(input: PasswordChangeInput, /** The account's address, to forget this device's token (Identity revoked it). */ email?: string): Promise<void>;
  /** Confirms the e-mail from a verification link; a signed-in session is renewed so it knows. */
  confirmEmail(token: string): Promise<void>;
  /** Asks Identity for a new verification link for the signed-in account. */
  resendVerification(): Promise<void>;
  signOut(): Promise<void>;
  /** A valid access token for handing the session to the app's own web view (renewed first when stale); null when signed out. Never log it. */
  freshAccessToken(): Promise<string | null>;
  retrySession(): Promise<void>;
  /**
   * P1: an organizer created before Identity 2.6.0 (PLANNER without PROVIDER) adds PROVIDER to its own account, then the session is
   * renewed so its token carries the role (the portal opens at once). Rejects with the ApiError of Identity (403 without PLANNER).
   */
  enrollAsProvider(): Promise<void>;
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
      signIn: async (input) => {
        const deviceToken = input.deviceToken ?? await deviceTokens.get(input.email).catch(() => null);
        const { session: opened, deviceToken: rotated } = await manager.signInOnDevice({ ...input, ...(deviceToken ? { deviceToken } : {}) });
        // E7: Identity rotates the token at every sign-in that presents one. Keeping the old one would make the NEXT sign-in a replay, and
        // Identity would revoke this device (the list went empty and the code came back). The new one replaces it, before anything else.
        if (rotated) await deviceTokens.set(input.email, rotated).catch(() => undefined);
        return opened;
      },
      requestDeviceCode: (input) => identity.requestLoginDeviceCode(input),
      verifyDeviceCode: async (input) => {
        const deviceName = trustedDeviceName();
        const { session: opened, deviceToken } = await manager.signInWithDeviceCode({ ...input, ...(deviceName ? { deviceName } : {}) });
        if (deviceToken && input.rememberDevice) await deviceTokens.set(input.email, deviceToken).catch(() => undefined);
        return opened;
      },
      requestEmailCode: async () => identity.requestEmailVerificationCode(await accessToken()),
      verifyEmailCode: async (code) => {
        await identity.verifyEmailVerificationCode(await accessToken(), code);
        return manager.refresh().then(() => true, () => false);
      },
      register: async (input, prepare) => {
        // E7: the phone or browser that signs up with a proven address is remembered (Identity ignores it without a proof or with the second factor off).
        const deviceName = trustedDeviceName();
        const { session: opened, deviceToken } = await manager.registerOnDevice({ rememberDevice: true, ...(deviceName ? { deviceName } : {}), ...input }, prepare);
        if (deviceToken) await deviceTokens.set(input.email, deviceToken).catch(() => undefined);
        return opened;
      },
      requestRegistrationEmailCode: (email, locale) => identity.requestRegistrationEmailCode(email, locale),
      verifyRegistrationEmailCode: (email, code) => identity.verifyRegistrationEmailCode(email, code),
      requestRecovery: (input) => identity.requestPasswordRecovery(input),
      requestRecoveryCode: (email, locale) => identity.requestPasswordRecoveryCode(email, locale),
      verifyRecoveryCode: (email, code) => identity.verifyPasswordRecoveryCode(email, code),
      resetWithRecoveryCode: async ({ email, resetToken, newPassword, rememberDevice }) => {
        const deviceName = trustedDeviceName();
        const { session: opened, deviceToken } = await manager.signInWithRecoveryCode({ resetToken, newPassword, rememberDevice, ...(deviceName ? { deviceName } : {}) });
        // The reset revoked every trusted device: keep the new token, or forget the old one so the next sign-in does not present a dead token.
        await (deviceToken && rememberDevice ? deviceTokens.set(email, deviceToken) : deviceTokens.remove(email)).catch(() => undefined);
        return opened;
      },
      resetPassword: async (input) => { await identity.resetPassword(input); await manager.logout().catch(() => undefined); },
      changePassword: async (input, email) => {
        await manager.establish(await identity.changePassword(await accessToken(), input));
        // Identity forgets every trusted device when the password changes, this one included: drop its token too.
        if (email) await deviceTokens.remove(email).catch(() => undefined);
      },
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
      retrySession: async () => { await manager.restore(); },
      enrollAsProvider: async () => {
        // The page may have been open longer than the access token lives (15 min): renew a stale token first, and once more if
        // Identity still answers 401 (a token revoked or expired in flight). A second 401 means the session is gone.
        const current = await accessToken();
        if (isExpired(current)) await manager.refresh();
        try { await identity.enrollAsProvider(await accessToken()); }
        catch (error) {
          if (!(error instanceof ApiError) || error.status !== STATUS_UNAUTHORIZED) throw error;
          await manager.refresh();
          await identity.enrollAsProvider(await accessToken());
        }
        await manager.refresh();
      }
    };
  }, [manager, identityClient, state]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Fixed session for tests and previews: no network, no storage. */
export function StaticAuthProvider({ claims, children }: PropsWithChildren<{ readonly claims: SessionClaims }>): ReactNode {
  const value = useMemo<AuthApi>(() => ({
    state: claims.userId ? { status: "authenticated", session: { accessToken: "", refreshToken: "", expiresIn: 0, userId: claims.userId, roles: [...claims.roles], organizationIds: [...claims.organizationIds] } } : { status: "anonymous", session: null },
    claims,
    signIn: async () => { throw new Error("Static session"); },
    requestDeviceCode: async () => { throw new Error("Static session"); },
    verifyDeviceCode: async () => { throw new Error("Static session"); },
    requestEmailCode: async () => { throw new Error("Static session"); },
    verifyEmailCode: async () => { throw new Error("Static session"); },
    register: async () => { throw new Error("Static session"); },
    requestRegistrationEmailCode: async () => { throw new Error("Static session"); },
    verifyRegistrationEmailCode: async () => { throw new Error("Static session"); },
    requestRecovery: async () => undefined,
    requestRecoveryCode: async () => undefined,
    verifyRecoveryCode: async () => { throw new Error("Static session"); },
    resetWithRecoveryCode: async () => { throw new Error("Static session"); },
    resetPassword: async () => undefined,
    changePassword: async () => { throw new Error("Static session"); },
    confirmEmail: async () => undefined,
    resendVerification: async () => undefined,
    signOut: async () => undefined,
    freshAccessToken: async () => null,
    retrySession: async () => undefined,
    enrollAsProvider: async () => { throw new Error("Static session"); }
  }), [claims]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
