import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient, toApiError } from "@rsvp/api-client";
import { IdentityClient, SessionManager, passwordConfirmationError, createCookieDeviceTokenStore, createMemorySessionStore, createNativeDeviceTokenStore, deviceResendAfterOf, isDeviceVerificationRequired, isEmailVerificationRequired, parseClaims, problemCodeOf, sessionFromTokens, verificationCodeSchema, validate, type SecureKeyValueStore } from "../src/index.js";
import { fakeJwt, tokens } from "./helpers.js";

const json = (status: number, body: unknown): Response => new Response(status === 204 || status === 202 ? null : JSON.stringify(body), { status, headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json" } });
function clientWith(fetchFn: typeof fetch, transport: "body" | "cookie" = "body"): IdentityClient {
  return new IdentityClient(createApiClient({ baseUrl: "http://gw", tokenStore: { getAccessToken: async () => null, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined }, refreshSession: { refresh: async () => { throw new Error("unused"); } }, fetchFn }), transport);
}
const memoryKeychain = (): SecureKeyValueStore & { readonly data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItemAsync: async (key) => data.get(key) ?? null, setItemAsync: async (key, value) => { data.set(key, value); }, deleteItemAsync: async (key) => { data.delete(key); } };
};

describe("structured problem codes", () => {
  const problem = (code: Record<string, unknown>, status = 403) => toApiError(status, "c", { title: "x", status, ...code });
  it("reads `code`, `errorCode` or the slug of `type`, whatever the status", () => {
    expect(problemCodeOf(problem({ code: "DEVICE_VERIFICATION_REQUIRED" }))).toBe("DEVICE_VERIFICATION_REQUIRED");
    expect(problemCodeOf(problem({ errorCode: "email_verification_required" }))).toBe("EMAIL_VERIFICATION_REQUIRED");
    expect(problemCodeOf(problem({ type: "https://rsvp.local/problems/device-verification-required" }, 401))).toBe("DEVICE_VERIFICATION_REQUIRED");
    expect(isDeviceVerificationRequired(problem({ code: "DEVICE_VERIFICATION_REQUIRED" }, 401))).toBe(true);
    expect(isEmailVerificationRequired(problem({ code: "EMAIL_VERIFICATION_REQUIRED" }))).toBe(true);
  });
  it("the wait before another code is the one Identity announced, or nothing", () => {
    expect(deviceResendAfterOf(problem({ code: "DEVICE_VERIFICATION_REQUIRED", resendAfter: 45 }))).toBe(45);
    expect(deviceResendAfterOf(problem({ code: "DEVICE_VERIFICATION_REQUIRED" }))).toBeNull();
    expect(deviceResendAfterOf(problem({ resendAfter: "soon" }))).toBeNull();
    expect(deviceResendAfterOf(new Error("x"))).toBeNull();
  });
  it("a plain 401/403/429 or a non-API error is never mistaken for them", () => {
    expect(isDeviceVerificationRequired(problem({}, 401))).toBe(false);
    expect(isDeviceVerificationRequired(problem({ type: "https://rsvp.local/problems/too-many-attempts" }, 429))).toBe(false);
    expect(isEmailVerificationRequired(problem({ code: "FORBIDDEN" }))).toBe(false);
    expect(isEmailVerificationRequired(new Error("x"))).toBe(false);
    expect(problemCodeOf(null)).toBeNull();
  });
});

describe("IdentityClient · sign-in from a new device", () => {
  it("login sends the device token when there is one and nothing else when there is not", async () => {
    const fetchFn = vi.fn(async () => json(200, tokens())) as unknown as typeof fetch;
    await clientWith(fetchFn).login({ email: "a@b.co", password: "pw", deviceToken: "dev-1" });
    await clientWith(fetchFn).login({ email: "a@b.co", password: "pw" });
    const calls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls as Array<[string, RequestInit]>;
    expect(JSON.parse(String(calls[0]?.[1].body))).toEqual({ email: "a@b.co", password: "pw", deviceToken: "dev-1" });
    expect(JSON.parse(String(calls[1]?.[1].body))).toEqual({ email: "a@b.co", password: "pw" });
  });
  it("a new device is answered with the structured error, not a generic failure", async () => {
    const fetchFn = (async () => json(403, { title: "Verify this device", status: 403, code: "DEVICE_VERIFICATION_REQUIRED" })) as unknown as typeof fetch;
    const error = await clientWith(fetchFn).login({ email: "a@b.co", password: "pw" }).catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect(isDeviceVerificationRequired(error)).toBe(true);
  });
  it("requests a new code with the credentials (202) and verifies with rememberDevice", async () => {
    const fetchFn = vi.fn(async (url: string) => (url.endsWith("/device-code") ? json(202, null) : json(200, { ...tokens(), deviceToken: "dev-9" }))) as unknown as typeof fetch;
    const identity = clientWith(fetchFn, "cookie");
    await identity.requestLoginDeviceCode({ email: "a@b.co", password: "pw" });
    const result = await identity.verifyLoginDeviceCode({ email: "a@b.co", password: "pw", code: "123456", rememberDevice: true });
    const calls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls as Array<[string, RequestInit]>;
    expect(calls.map(([url]) => url)).toEqual(["http://gw/identity/auth/login/device-code", "http://gw/identity/auth/login/device-code/verify"]);
    expect(JSON.parse(String(calls[1]?.[1].body))).toEqual({ email: "a@b.co", password: "pw", code: "123456", rememberDevice: true });
    expect(new Headers(calls[1]?.[1].headers).get("x-session-transport")).toBe("cookie");
    expect(result.session.userId).toBe("user-1");
    expect(result.deviceToken).toBe("dev-9");
  });
  it("on the web the answer has no device token (it is the httpOnly cookie)", async () => {
    const identity = clientWith((async () => json(200, tokens())) as unknown as typeof fetch, "cookie");
    expect((await identity.verifyLoginDeviceCode({ email: "a@b.co", password: "pw", code: "123456", rememberDevice: true })).deviceToken).toBeNull();
  });
  it("SessionManager opens the session with the code and returns the token to keep", async () => {
    const store = createMemorySessionStore();
    const identity = clientWith((async () => json(200, { ...tokens(), deviceToken: "dev-2" })) as unknown as typeof fetch);
    const manager = new SessionManager(store, identity);
    const result = await manager.signInWithDeviceCode({ email: "a@b.co", password: "pw", code: "123456", rememberDevice: true });
    expect(result.deviceToken).toBe("dev-2");
    expect(manager.getState().status).toBe("authenticated");
    expect((await store.getSession())?.userId).toBe("user-1");
  });
});

describe("device token store", () => {
  it("native keeps one token per e-mail (case-insensitive) in the keychain and survives corrupt data", async () => {
    const keychain = memoryKeychain();
    const store = createNativeDeviceTokenStore(keychain);
    expect(await store.get("Ana@Example.com")).toBeNull();
    await store.set("Ana@Example.com", "t1"); await store.set("luis@example.com", "t2");
    expect(await store.get("ana@example.com ")).toBe("t1");
    expect(await store.get("luis@example.com")).toBe("t2");
    keychain.data.set("rsvp.device-tokens", "{not json");
    expect(await store.get("ana@example.com")).toBeNull();
    await store.set("ana@example.com", "t3");
    expect(await store.get("ana@example.com")).toBe("t3");
  });
  it("a keychain that fails to read is «no known device»: sign-in goes on without a token instead of failing", async () => {
    const broken = { ...memoryKeychain(), getItemAsync: async (): Promise<string | null> => { throw new Error("keychain locked"); } };
    const store = createNativeDeviceTokenStore(broken);
    await expect(store.get("ana@example.com")).resolves.toBeNull();
  });
  it("web has nothing in JavaScript", async () => {
    const store = createCookieDeviceTokenStore();
    await store.set("a@b.co", "x");
    expect(await store.get("a@b.co")).toBeNull();
  });
  it("the sign-in code has the same 6-digit rule as the sign-up code (spaces and dashes are dropped)", () => {
    expect(validate(verificationCodeSchema, { code: "123-456" })).toMatchObject({ ok: true, value: { code: "123456" } });
    expect(validate(verificationCodeSchema, { code: "12345" }).ok).toBe(false);
  });
});

describe("e-mail verification by code", () => {
  it("asks for the code and checks it with the Bearer of the session, never the cookie transport", async () => {
    const fetchFn = vi.fn(async (url: string) => json(url.endsWith("/verify") ? 200 : 202, url.endsWith("/verify") ? {} : null)) as unknown as typeof fetch;
    const identity = clientWith(fetchFn);
    await identity.requestEmailVerificationCode("access-1");
    await identity.verifyEmailVerificationCode("access-1", "123456");
    const calls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls as Array<[string, RequestInit]>;
    expect(calls.map(([url]) => url)).toEqual(["http://gw/identity/auth/email-verification/code", "http://gw/identity/auth/email-verification/code/verify"]);
    expect(new Headers(calls[0]?.[1].headers).get("authorization")).toBe("Bearer access-1");
    expect(JSON.parse(String(calls[1]?.[1].body))).toEqual({ code: "123456" });
  });
  it("the e-mail_verified claim reaches the session; absent means unknown, not false", () => {
    expect(parseClaims(fakeJwt({ email_verified: false })).emailVerified).toBe(false);
    expect(sessionFromTokens(tokens({ email_verified: true })).emailVerified).toBe(true);
    expect("emailVerified" in sessionFromTokens(tokens())).toBe(false);
  });
});

describe("E7 · the trusted-device token rotates at every sign-in that presents one", () => {
  it("loginOnDevice and the SessionManager hand back the rotated token (login alone still answers only the session)", async () => {
    const fetchFn = vi.fn(async () => json(200, { ...tokens(), deviceToken: "rotated-2" })) as unknown as typeof fetch;
    const identity = clientWith(fetchFn);
    expect((await identity.loginOnDevice({ email: "a@b.co", password: "pw", deviceToken: "old-1" })).deviceToken).toBe("rotated-2");
    expect("deviceToken" in (await identity.login({ email: "a@b.co", password: "pw" }))).toBe(false);
    const manager = new SessionManager(createMemorySessionStore(), identity);
    const result = await manager.signInOnDevice({ email: "a@b.co", password: "pw", deviceToken: "old-1" });
    expect(result.deviceToken).toBe("rotated-2");
    expect(manager.getState().status).toBe("authenticated");
    // A web answer carries no token in the body (it is the cookie): nothing to keep.
    const web = clientWith(vi.fn(async () => json(200, tokens())) as unknown as typeof fetch, "cookie");
    expect((await web.loginOnDevice({ email: "a@b.co", password: "pw" })).deviceToken).toBeNull();
  });
  it("sign-up asks to remember the device with its name and returns the token Identity answers", async () => {
    const fetchFn = vi.fn(async () => json(201, { id: "u", email: "a@b.co", roles: ["HOST"], ...tokens(), deviceToken: "signup-1" })) as unknown as typeof fetch;
    const manager = new SessionManager(createMemorySessionStore(), clientWith(fetchFn));
    const result = await manager.registerOnDevice({ email: "a@b.co", password: "correct-horse-battery", role: "HOST", registrationProof: "p".repeat(43), rememberDevice: true, deviceName: "iPhone · app DOne" });
    expect(result.deviceToken).toBe("signup-1");
    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ rememberDevice: true, deviceName: "iPhone · app DOne" });
  });
});

describe("E1 · password recovery with a code", () => {
  it("calls the three Identity 2.5.0 endpoints, in the person's language, and the reset opens this device's session", async () => {
    const fetchFn = vi.fn(async (url: string) => url.endsWith("/code") ? json(202, null) : url.endsWith("/verify") ? json(200, { resetToken: "t".repeat(43), expiresIn: 900 }) : json(200, { ...tokens(), deviceToken: "after-reset" })) as unknown as typeof fetch;
    const identity = clientWith(fetchFn);
    await identity.requestPasswordRecoveryCode("a@b.co", "en-US");
    expect(await identity.verifyPasswordRecoveryCode("a@b.co", "123456")).toEqual({ resetToken: "t".repeat(43), expiresIn: 900 });
    const manager = new SessionManager(createMemorySessionStore(), identity);
    const reset = await manager.signInWithRecoveryCode({ resetToken: "t".repeat(43), newPassword: "una frase nueva y larga", rememberDevice: true });
    expect(reset.deviceToken).toBe("after-reset");
    expect(manager.getState().status).toBe("authenticated");
    const calls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls as Array<[string, RequestInit]>;
    expect(calls.map(([url]) => url)).toEqual(["http://gw/identity/auth/password-recovery/code", "http://gw/identity/auth/password-recovery/code/verify", "http://gw/identity/auth/password-recovery/reset"]);
    expect(new Headers(calls[0]?.[1].headers).get("accept-language")).toBe("en-US");
    expect(JSON.parse(String(calls[1]?.[1].body))).toEqual({ email: "a@b.co", code: "123456" });
    expect(JSON.parse(String(calls[2]?.[1].body))).toEqual({ resetToken: "t".repeat(43), newPassword: "una frase nueva y larga", rememberDevice: true });
  });
  it("the web reset asks for the cookie transport, like login", async () => {
    const fetchFn = vi.fn(async () => json(200, tokens())) as unknown as typeof fetch;
    await clientWith(fetchFn, "cookie").resetPasswordWithCode({ resetToken: "t".repeat(43), newPassword: "una frase nueva y larga", rememberDevice: false });
    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("x-session-transport")).toBe("cookie");
  });
  it("the confirmation of a new password: missing, different, or the same", () => {
    expect(passwordConfirmationError("una frase larga", "")).toBe("required");
    expect(passwordConfirmationError("una frase larga", "una frase larg")).toBe("passwordMismatch");
    expect(passwordConfirmationError("una frase larga", "una frase larga")).toBeNull();
  });
});

describe("device token store · remove", () => {
  it("forgets one address and keeps the others; the web store has nothing to forget", async () => {
    const keychain = memoryKeychain();
    const store = createNativeDeviceTokenStore(keychain);
    await store.set("Ana@b.co", "t-1"); await store.set("otra@b.co", "t-2");
    await store.remove("ana@b.co ");
    expect(await store.get("ana@b.co")).toBeNull();
    expect(await store.get("otra@b.co")).toBe("t-2");
    await expect(createCookieDeviceTokenStore().remove("a@b.co")).resolves.toBeUndefined();
  });
});
