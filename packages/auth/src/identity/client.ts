import { ApiError, type ApiClient, type TokenPair } from "@rsvp/api-client";
import { sessionFromTokens } from "../session/claims.js";
import type { Role, Session } from "../session/types.js";


export interface LoginInput {
  email: string; password: string;
  /** Native only: the token of a device already verified for this account (kept in the keychain). The web one is the `rsvp_device` httpOnly cookie. */
  deviceToken?: string;
}
/**
 * Credentials again plus the 6 digits Identity e-mailed when it answered DEVICE_VERIFICATION_REQUIRED. `deviceName` (up to 60 characters)
 * is how the device reads in the owner's list («iPhone · app DOne»); without it Identity derives one from the User-Agent.
 */
export interface DeviceVerificationInput { email: string; password: string; code: string; rememberDevice: boolean; deviceName?: string; }
/** The session and, when the person chose to remember the device on native, the token to keep (on web it is a cookie). */
export interface DeviceSession { session: Session; deviceToken: string | null; }
export interface RegisterInput extends LoginInput {
  role: Extract<Role, "HOST" | "PLANNER" | "PROVIDER">;
  /** B6: version of the terms and privacy policy the person accepted (`legal.version`); Identity records it with the time. */
  termsVersion?: string;
  /**
   * Identity 2.1.0 profile. Optional on the wire (older clients send only email, password and role); the app sends it.
   * Names and phone are personal data: Identity stores them encrypted and deletes them with the account.
   */
  givenName?: string; familyName?: string; phone?: string; country?: string; city?: string;
  locale?: "es-BO" | "en-US"; timeZone?: string; marketingOptIn?: boolean;
  /**
   * Identity 2.3.0: the `proof` of {@link IdentityClient.verifyRegistrationEmailCode} for this same e-mail. With it the account is born
   * with its e-mail verified. Single use: never put it in a URL, a log or storage.
   */
  registrationProof?: string;
  /**
   * E7: with a proven address and the second factor on, Identity trusts the device that signs up (the next sign-in from it asks for no
   * code). Native keeps the returned token in the keychain; the web gets the `rsvp_device` cookie. `deviceName` labels it in the list.
   */
  rememberDevice?: boolean;
  deviceName?: string;
}
/** Answer of the code check: a single-use proof (30 minutes by default) bound to the verified address. */
export interface RegistrationProof { proof: string; expiresIn: number; }
export type RegistrationLocale = "es-BO" | "en-US";
export interface PasswordRecoveryInput { email: string; }
/** `token` is the `token` query parameter of the e-mail link. */
export interface PasswordResetInput { token: string; newPassword: string; }
/** E1: the single-use token a correct recovery code buys (15 minutes). Never put it in a URL, storage or a log. */
export interface PasswordRecoveryToken { resetToken: string; expiresIn: number; }
/** E1: the new password with the token of a verified code; like the sign-in code, this device may be remembered. */
export interface PasswordRecoveryResetInput { resetToken: string; newPassword: string; rememberDevice: boolean; deviceName?: string; }
/** Signed-in password change: the current password and the new one (12 to 128 characters). */
export interface PasswordChangeInput { currentPassword: string; newPassword: string; }

/**
 * How the refresh token travels. `body` (native): in JSON, kept in the keychain. `cookie` (web):
 * Identity sets it as an httpOnly cookie and omits it from bodies, so scripts never hold it.
 */
export type SessionTransport = "body" | "cookie";
const TRANSPORT_HEADER = "x-session-transport";
/** The trusted-device token of a native answer (the web one is a cookie, never in the body). */
const deviceTokenOf = (answer: { deviceToken?: unknown }): string | null => (typeof answer.deviceToken === "string" && answer.deviceToken ? answer.deviceToken : null);
const STATUS_UNAUTHORIZED = 401;

/** Identity operations only call endpoints declared in the OpenAPI contract (identity.openapi.json). */
export class IdentityClient {
  public constructor(private readonly api: ApiClient, public readonly transport: SessionTransport = "body") {}

  private get headers(): Record<string, string> { return this.transport === "cookie" ? { [TRANSPORT_HEADER]: "cookie" } : {}; }

  async login(input: LoginInput): Promise<Session> { return (await this.loginOnDevice(input)).session; }
  /**
   * Sign-in that keeps the trusted-device token Identity ROTATES at every sign-in that presents one (E7). The native caller must store the
   * new token: presenting the old one again is a replay for Identity, which revokes the device and asks for the code.
   */
  async loginOnDevice(input: LoginInput): Promise<DeviceSession> {
    const answer = await this.api.request<TokenPair & { deviceToken?: unknown }, LoginInput>("/identity/auth/login", { method: "POST", body: input, auth: false, headers: this.headers });
    return { session: sessionFromTokens(answer), deviceToken: deviceTokenOf(answer) };
  }
  /**
   * Sign-in from a new device: asks Identity to e-mail a new code (202, at least 60 s apart). The first one was already sent by the
   * login that answered DEVICE_VERIFICATION_REQUIRED. The answer never says whether the account exists.
   */
  async requestLoginDeviceCode(input: { email: string; password: string }): Promise<void> {
    await this.api.request<void, { email: string; password: string }>("/identity/auth/login/device-code", { method: "POST", body: input, auth: false });
  }
  /** Checks the code and signs in. 200 carries the session and, for the native transport with `rememberDevice`, a `deviceToken`. */
  async verifyLoginDeviceCode(input: DeviceVerificationInput): Promise<DeviceSession> {
    const answer = await this.api.request<TokenPair & { deviceToken?: unknown }, DeviceVerificationInput>("/identity/auth/login/device-code/verify", { method: "POST", body: input, auth: false, headers: this.headers });
    return { session: sessionFromTokens(answer), deviceToken: deviceTokenOf(answer) };
  }
  /** Sends a 6-digit code to the signed-in account's e-mail (202), needed before publishing or sending to guests. */
  async requestEmailVerificationCode(accessToken: string): Promise<void> {
    await this.api.request<void>("/identity/auth/email-verification/code", { method: "POST", auth: false, headers: { authorization: `Bearer ${accessToken}` } });
  }
  /** Checks the code: the e-mail is verified from now on (a refreshed access token carries `email_verified`). One identical 422 on `code` otherwise. */
  async verifyEmailVerificationCode(accessToken: string, code: string): Promise<void> {
    await this.api.request<void, { code: string }>("/identity/auth/email-verification/code/verify", { method: "POST", body: { code }, auth: false, headers: { authorization: `Bearer ${accessToken}` } });
  }
  /**
   * P1 (Identity 2.6.0): an organizer account created before 2.6.0 (PLANNER without PROVIDER) adds PROVIDER to itself, to build its
   * provider profile. Idempotent. 403 for an account without PLANNER. The caller then renews the session so the token carries PROVIDER.
   */
  async enrollAsProvider(accessToken: string): Promise<void> {
    await this.api.request<unknown>("/identity/users/me/provider-enrollment", { method: "POST", auth: false, headers: { authorization: `Bearer ${accessToken}` } });
  }
  /** 201 returns the account (`id`, `email`, `roles`) plus a ready session. */
  async register(input: RegisterInput): Promise<Session> { return (await this.registerOnDevice(input)).session; }
  /** Same sign-up, keeping the trusted-device token Identity answers to native clients that asked to remember the device (E7). */
  async registerOnDevice(input: RegisterInput): Promise<DeviceSession> {
    const answer = await this.api.request<TokenPair & { deviceToken?: unknown }, RegisterInput>("/identity/auth/register", { method: "POST", body: input, auth: false, headers: this.headers });
    return { session: sessionFromTokens(answer), deviceToken: deviceTokenOf(answer) };
  }
  /**
   * First step of sign-up (2.3.0). Identity answers 202 with an empty body for a well-formed address whether or not it has an account,
   * and also when a send limit applies: nothing here may depend on which. `locale` picks the language of the e-mail (Accept-Language).
   */
  async requestRegistrationEmailCode(email: string, locale?: RegistrationLocale): Promise<void> {
    await this.api.request<void, { email: string }>("/identity/auth/registration/email-code", { method: "POST", body: { email }, auth: false, ...(locale ? { headers: { "accept-language": locale } } : {}) });
  }
  /** Second step (2.3.0): 200 with the proof for the right code; one identical 422 on `code` for every other case. */
  async verifyRegistrationEmailCode(email: string, code: string): Promise<RegistrationProof> {
    return this.api.request<RegistrationProof, { email: string; code: string }>("/identity/auth/registration/email-code/verify", { method: "POST", body: { email, code }, auth: false });
  }
  async refresh(refreshToken: string, correlationId: string): Promise<TokenPair> {
    const headers = { ...this.headers, "x-correlation-id": correlationId };
    if (this.transport === "cookie") return this.api.request<TokenPair>("/identity/auth/refresh", { method: "POST", auth: false, headers });
    if (!refreshToken) throw new ApiError(STATUS_UNAUTHORIZED, correlationId, { title: "Missing refresh token", status: STATUS_UNAUTHORIZED });
    return this.api.request<TokenPair, { refreshToken: string }>("/identity/auth/refresh", { method: "POST", body: { refreshToken }, auth: false, headers });
  }
  async requestPasswordRecovery(input: PasswordRecoveryInput): Promise<void> {
    await this.api.request<void, PasswordRecoveryInput>("/identity/auth/password-recovery", { method: "POST", body: input, auth: false });
  }
  /**
   * E1 step 1 (Identity 2.5.0): asks for a 6-digit recovery code. Always 202 for a well-formed address, whether or not it has an account
   * and also when a send limit applies: nothing here may depend on which. `locale` picks the language of the e-mail.
   */
  async requestPasswordRecoveryCode(email: string, locale?: RegistrationLocale): Promise<void> {
    await this.api.request<void, { email: string }>("/identity/auth/password-recovery/code", { method: "POST", body: { email }, auth: false, ...(locale ? { headers: { "accept-language": locale } } : {}) });
  }
  /** E1 step 2: the right code answers a single-use reset token; every other case (wrong, expired, used up, no account) is one identical 422. */
  async verifyPasswordRecoveryCode(email: string, code: string): Promise<PasswordRecoveryToken> {
    return this.api.request<PasswordRecoveryToken, { email: string; code: string }>("/identity/auth/password-recovery/code/verify", { method: "POST", body: { email, code }, auth: false });
  }
  /**
   * E1 step 3: sets the new password, ends every other session and trusted device, and signs this device in (same transport rules as
   * login). 422 on `resetToken` (expired or used) or `newPassword` (policy).
   */
  async resetPasswordWithCode(input: PasswordRecoveryResetInput): Promise<DeviceSession> {
    const answer = await this.api.request<TokenPair & { deviceToken?: unknown }, PasswordRecoveryResetInput>("/identity/auth/password-recovery/reset", { method: "POST", body: input, auth: false, headers: this.headers });
    return { session: sessionFromTokens(answer), deviceToken: deviceTokenOf(answer) };
  }
  /** Consumes the single-use link, sets the new password and ends every session (Identity 1.3.0). */
  async resetPassword(input: PasswordResetInput): Promise<void> {
    await this.api.request<void, PasswordResetInput>("/identity/auth/password-reset", { method: "POST", body: input, auth: false, headers: this.headers });
  }
  /**
   * Signed-in password change. 422 on `currentPassword` when it is wrong. Identity ends every other session (and forgets the
   * trusted devices); the answer is a new session for this device, with the same transport rules as login.
   */
  async changePassword(accessToken: string, input: PasswordChangeInput): Promise<Session> {
    return sessionFromTokens(await this.api.request<TokenPair, PasswordChangeInput>("/identity/auth/password", { method: "POST", body: input, auth: false, headers: { ...this.headers, authorization: `Bearer ${accessToken}` } }));
  }
  /** Consumes the single-use verification link (Identity 1.3.0). */
  async confirmEmail(token: string): Promise<void> {
    await this.api.request<void, { token: string }>("/identity/auth/email-verification/confirm", { method: "POST", body: { token }, auth: false });
  }
  /** Sends a new verification link to the signed-in account (202; a no-op when already verified). */
  async resendEmailVerification(accessToken: string): Promise<void> {
    await this.api.request<void>("/identity/auth/email-verification", { method: "POST", auth: false, headers: { authorization: `Bearer ${accessToken}` } });
  }
  async logout(refreshToken: string): Promise<void> {
    if (this.transport === "cookie") { await this.api.request<void>("/identity/auth/logout", { method: "POST", auth: false, headers: this.headers }); return; }
    if (!refreshToken) return;
    await this.api.request<void, { refreshToken: string }>("/identity/auth/logout", { method: "POST", body: { refreshToken }, auth: false });
  }
}
