import type { RefreshSession, TokenPair, TokenStore } from "@rsvp/api-client";
import { ApiError } from "@rsvp/api-client";
import { isExpired, sessionFromTokens } from "./claims.js";
import type { AuthState, Session, SessionStore } from "./types.js";
import { inProcessCoordinator, type SessionCoordinator } from "./coordination.js";
import type { DeviceSession, DeviceVerificationInput, LoginInput, PasswordRecoveryResetInput, RegisterInput } from "../identity/client.js";

export interface IdentityApi {
  login(input: LoginInput): Promise<Session>;
  /** Sign-in that also hands back the rotated trusted-device token (E7). Optional: an API without it signs in as before. */
  loginOnDevice?(input: LoginInput): Promise<DeviceSession>;
  verifyLoginDeviceCode(input: DeviceVerificationInput): Promise<DeviceSession>;
  register(input: RegisterInput): Promise<Session>;
  /** Sign-up that also hands back the trusted-device token (E7). Optional: an API without it signs up as before. */
  registerOnDevice?(input: RegisterInput): Promise<DeviceSession>;
  /** E1: new password from a verified recovery code; answers this device's session. Optional for the same reason. */
  resetPasswordWithCode?(input: PasswordRecoveryResetInput): Promise<DeviceSession>;
  refresh(refreshToken: string, correlationId: string): Promise<TokenPair>;
  logout(refreshToken: string): Promise<void>;
  /** "cookie": the refresh token is an httpOnly cookie, so a session can be restored with no stored state. */
  readonly transport?: "body" | "cookie";
}

type Listener = (state: AuthState) => void;
const STATUS_UNAUTHORIZED = 401;

/**
 * Owns the signed-in state. The api-client talks to it through `tokenStore` and `refreshSession`,
 * so a silent refresh updates both the persisted tokens and what the UI knows (roles can change on refresh).
 */
export class SessionManager {
  private state: AuthState = { status: "loading", session: null };
  private readonly listeners = new Set<Listener>();
  private refreshing: Promise<TokenPair> | undefined;
  /** Tokens another tab obtained, and when: a refresh queued before that moment adopts them instead of rotating again. */
  private adopted: { readonly tokens: TokenPair; readonly at: number } | undefined;
  private readonly now: () => number;
  /** Changes when a session starts or ends: a renewal only applies to the session it was asked for. */
  private epoch = 0;
  private writing: Promise<void> = Promise.resolve();
  /**
   * Session Identity already rotated but the store could not keep (keychain busy or locked while the app changes state).
   * Identity revokes a refresh token it sees twice, so the next rotation must present THIS token, not the stale stored one.
   */
  private unsaved: Session | undefined;

  /**
   * `coordinator`: how this context agrees with others on who rotates (web: `browserCoordinator()`).
   * Defaults to the in-process one, enough for a native app's single context.
   */
  public constructor(private readonly store: SessionStore, private readonly identity: IdentityApi,
                     private readonly coordinator: SessionCoordinator = inProcessCoordinator(), now: () => number = Date.now) {
    this.now = now;
    this.coordinator.listen((tokens) => { void this.adopt(tokens); });
  }

  /** What another tab announced: its rotated access token, or that the person signed out. */
  private async adopt(tokens: TokenPair | null): Promise<void> {
    if (!tokens) { await this.end(); return; }
    this.adopted = { tokens, at: this.now() };
    this.unsaved = undefined;
    await this.apply(tokens);
  }

  getState(): AuthState { return this.state; }
  subscribe(listener: Listener): () => void { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  get(): Promise<Session | null> { return this.unsaved ? Promise.resolve(this.unsaved) : this.store.getSession(); }

  private publish(session: Session | null): void {
    this.state = { status: session ? "authenticated" : "anonymous", session };
    for (const listener of this.listeners) listener(this.state);
  }

  /** Reads the persisted session at start-up and renews it when its access token is stale. */
  async restore(): Promise<AuthState> {
    if (this.state.status === "unavailable") {
      this.state = { status: "loading", session: null };
      for (const listener of this.listeners) listener(this.state);
    }
    // What this start-up finds out is about the session it found: once someone signs in or out meanwhile, it has nothing to say.
    const { epoch } = this;
    const session = await this.get();
    if (epoch !== this.epoch) return this.state;
    if (!session && this.identity.transport === "cookie") {
      // Web reload: memory is empty but the httpOnly cookie may still hold a live refresh token.
      try { await this.refresh(); } catch (error) {
        if (epoch !== this.epoch) return this.state;
        if (error instanceof ApiError && error.status === STATUS_UNAUTHORIZED) this.publish(null);
        else {
          // No proof the cookie expired: keep the route guarded and offer recovery instead of signing out.
          this.state = { status: "unavailable", session: null };
          for (const listener of this.listeners) listener(this.state);
        }
      }
      return this.state;
    }
    if (!session) { this.publish(null); return this.state; }
    // The stored session opens the app at once; a stale access token is renewed behind it. Requests that leave meanwhile answer 401 and join this same renewal.
    this.publish(session);
    if (!isExpired(session.accessToken)) return this.state;
    try { await this.refresh(); } catch (error) {
      // A rejected refresh token ends the session; a network failure keeps it so the next request can retry.
      if (epoch === this.epoch && error instanceof ApiError && error.status === STATUS_UNAUTHORIZED) await this.end();
    }
    return this.state;
  }

  /**
   * Writes to the keychain finish in the order they were asked. Without it a slow write of a renewal could land after the sign-in of another
   * account and leave the previous person's session stored.
   */
  private inOrder(write: () => Promise<void>): Promise<void> {
    const turn = this.writing.then(write);
    this.writing = turn.catch(() => undefined);
    return turn;
  }

  /** The session is over on this device. */
  private async end(): Promise<void> { this.epoch += 1; this.unsaved = undefined; await this.inOrder(() => this.store.clear()); this.publish(null); }

  async establish(session: Session): Promise<void> { this.epoch += 1; this.unsaved = undefined; await this.inOrder(() => this.store.setSession(session)); this.publish(session); }
  async signIn(input: LoginInput): Promise<Session> { return (await this.signInOnDevice(input)).session; }
  /** {@link signIn} plus the rotated trusted-device token (native), which the caller must keep in place of the one it presented. */
  async signInOnDevice(input: LoginInput): Promise<DeviceSession> {
    const result = this.identity.loginOnDevice ? await this.identity.loginOnDevice(input) : { session: await this.identity.login(input), deviceToken: null };
    await this.establish(result.session);
    return result;
  }
  /** Second step of a sign-in from a new device: the e-mailed code opens the session; the device token (native) is for the caller to keep. */
  async signInWithDeviceCode(input: DeviceVerificationInput): Promise<DeviceSession> { const result = await this.identity.verifyLoginDeviceCode(input); await this.establish(result.session); return result; }
  /**
   * Creates the account and signs in. `prepare` runs with the new session before anyone sees it (so a screen that opens on
   * sign-in already finds what it set up). It is best effort: the account exists, so its failure never blocks entry.
   */
  async register(input: RegisterInput, prepare?: (session: Session) => Promise<void>): Promise<Session> { return (await this.registerOnDevice(input, prepare)).session; }
  /** {@link register} plus the trusted-device token (native, when the device was remembered), for the caller to keep. */
  async registerOnDevice(input: RegisterInput, prepare?: (session: Session) => Promise<void>): Promise<DeviceSession> {
    const result = this.identity.registerOnDevice ? await this.identity.registerOnDevice(input) : { session: await this.identity.register(input), deviceToken: null };
    if (prepare) await prepare(result.session).catch(() => undefined);
    await this.establish(result.session);
    return result;
  }
  /** E1: the recovery code was verified; the new password opens this device's session (every other one ended). */
  async signInWithRecoveryCode(input: PasswordRecoveryResetInput): Promise<DeviceSession> {
    if (!this.identity.resetPasswordWithCode) throw new Error("This Identity client cannot reset a password with a code");
    const result = await this.identity.resetPasswordWithCode(input);
    await this.establish(result.session);
    return result;
  }

  /**
   * The ONLY place a refresh token is rotated (the api-client goes through `refreshSession`, which
   * lands here). Concurrent callers in this context share one request; other tabs wait on the
   * coordinator's lock and adopt the result. Throws when Identity rejects the token.
   */
  refresh(correlationId: string = globalThis.crypto?.randomUUID?.() ?? String(Date.now())): Promise<TokenPair> {
    const requestedAt = this.now();
    this.refreshing ??= this.coordinator.exclusive(async () => {
      // Another tab rotated while this one waited for the lock: use its result, do not rotate again.
      if (this.adopted && this.adopted.at >= requestedAt) return this.adopted.tokens;
      const refreshToken = this.unsaved?.refreshToken || await this.store.getRefreshToken();
      // Identity decides whether a missing token is fatal: native needs it, the cookie transport does not.
      const { epoch } = this;
      const tokens = await this.identity.refresh(refreshToken ?? "", correlationId);
      // The person signed out (or in as someone else) while the renewal was on its way: its answer must not bring the old session back.
      if (epoch !== this.epoch) throw new Error("The session ended while it was being renewed");
      await this.apply(tokens);
      this.coordinator.announce(tokens);
      return tokens;
    }).finally(() => { this.refreshing = undefined; });
    return this.refreshing;
  }

  private async apply(tokens: TokenPair): Promise<void> {
    const session = sessionFromTokens(tokens);
    const { epoch } = this;
    // Identity has already rotated: losing these tokens would reuse the old refresh token next time and revoke the whole chain.
    // So a failed write is retried once, and if it still fails the session lives on in memory instead of ending.
    try { await this.persist(session, epoch); this.unsaved = undefined; } catch { if (epoch === this.epoch) this.unsaved = session; }
    // Signed out, or in as someone else, while the keychain was writing: that change waits behind this write and has the last word.
    if (epoch !== this.epoch) return;
    this.publish(session);
  }

  private persist(session: Session, epoch: number): Promise<void> {
    return this.inOrder(async () => {
      if (epoch !== this.epoch) return;
      try { await this.store.setSession(session); } catch { if (epoch === this.epoch) await this.store.setSession(session); }
    });
  }

  /** Revokes the refresh token remotely and always wipes the local copy, even when the network call fails. */
  async logout(): Promise<void> {
    const refreshToken = this.unsaved?.refreshToken || await this.store.getRefreshToken();
    try { await this.identity.logout(refreshToken ?? ""); }
    finally { await this.end(); this.coordinator.announce(null); }
  }

  /** For `createApiClient`: reads the live token and applies rotated tokens through the same path as `refresh`. */
  readonly tokenStore: TokenStore = {
    getAccessToken: async () => this.unsaved?.accessToken ?? await this.store.getAccessToken(),
    getRefreshToken: async () => this.unsaved?.refreshToken || await this.store.getRefreshToken(),
    setTokens: (tokens) => this.apply(tokens),
    clear: () => this.end()
  };

  /**
   * For `createApiClient`: a 401 retry renews through `refresh` above, never by calling Identity on
   * its own, so there is one single-flight rotation per context and one per origin across tabs.
   */
  readonly refreshSession: RefreshSession = { refresh: (_refreshToken, correlationId) => this.refresh(correlationId) };
}
