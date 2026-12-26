import { ApiError, RequestTimeoutError, toApiError, type ProblemDetails } from "./errors.js";
import type { ApiClient, RefreshSession, RequestOptions, TokenStore } from "./types.js";

export interface CreateApiClientOptions {
  baseUrl: string;
  tokenStore: TokenStore;
  refreshSession: RefreshSession;
  fetchFn?: typeof fetch;
  createCorrelationId?: () => string;
  onUnauthorized?: () => void | Promise<void>;
  /** Overrides the default deadlines (see `DEFAULT_TIMEOUTS`); tests shorten them. */
  timeouts?: Partial<RequestTimeouts>;
}

/** How long one exchange (connection, headers and body) may take before it is abandoned, in ms. */
export interface RequestTimeouts {
  /** GET reads: a screen waits on them, and React Query retries a transient failure once. */
  readonly read: number;
  /** POST/PUT/PATCH/DELETE: they carry the person's input and are not retried automatically. */
  readonly write: number;
  /** `responseType: "text"` exports (CSV), which the server builds on demand. */
  readonly export: number;
}

/**
 * M1: without a deadline a request the network never answers keeps its screen on a skeleton or a spinner for as long as the platform
 * waits (iOS URLSession: 60 s, then React Query retries once: about two minutes; a browser: minutes), with no way out. A deadline turns
 * it into a `RequestTimeoutError`, which the screens already show as «couldn't load» with a retry. A healthy gateway answers in well
 * under a second; the deadlines leave room for a slow mobile network without making a lost request look like a slow one.
 */
export const DEFAULT_TIMEOUTS: RequestTimeouts = { read: 15_000, write: 30_000, export: 60_000 };

const DEFAULT_CORRELATION_ID = (): string => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

function problemFrom(response: Response, text: string): ProblemDetails | undefined {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) return undefined;
  try { return JSON.parse(text) as ProblemDetails; } catch { return undefined; }
}

/** What `fetch` rejects with on a cancellation, built without `DOMException` (Hermes does not define it). */
function abortError(): Error {
  const error = new Error("The request was cancelled");
  error.name = "AbortError";
  return error;
}

/** A single in-flight refresh prevents a thundering herd of refresh requests. */
export function createApiClient(options: CreateApiClientOptions): ApiClient {
  const fetchFn = options.fetchFn ?? fetch;
  const timeouts: RequestTimeouts = { ...DEFAULT_TIMEOUTS, ...options.timeouts };
  let refreshInFlight: Promise<void> | undefined;

  const refresh = async (correlationId: string): Promise<void> => {
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        const refreshToken = await options.tokenStore.getRefreshToken();
        const tokens = await options.refreshSession.refresh(refreshToken ?? "", correlationId);
        await options.tokenStore.setTokens(tokens);
      })().finally(() => { refreshInFlight = undefined; });
    }
    return refreshInFlight;
  };

  const send = async <TResponse, TBody>(path: string, request: RequestOptions<TBody>, retried: boolean): Promise<TResponse> => {
    const headers = new Headers(request.headers);
    const correlationId = headers.get("x-correlation-id") ?? options.createCorrelationId?.() ?? DEFAULT_CORRELATION_ID();
    if (!request.withoutPreflight) headers.set("x-correlation-id", correlationId);
    const asText = request.responseType === "text";
    headers.set("accept", asText ? "text/csv, text/plain;q=0.9" : "application/json");
    const authenticate = request.auth !== false;
    if (authenticate) {
      const accessToken = await options.tokenStore.getAccessToken();
      if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
    }
    let body: BodyInit | undefined;
    if (request.body !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(request.body);
    }
    const method = request.method ?? "GET";
    const timeoutMs = request.timeoutMs ?? (asText ? timeouts.export : method === "GET" ? timeouts.read : timeouts.write);
    const { response, text } = await exchange(joinUrl(options.baseUrl, path), {
      method, headers, body, credentials: "include", ...(request.cache ? { cache: request.cache } : {})
    }, request.signal, timeoutMs, path);
    if (response.status === 401 && authenticate && !retried && !path.endsWith("/auth/refresh")) {
      try { await refresh(correlationId); }
      catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await options.tokenStore.clear(); await options.onUnauthorized?.();
        }
        throw error;
      }
      return send(path, request, true);
    }
    if (!response.ok) {
      const failure = toApiError(response.status, response.headers.get("x-correlation-id") ?? correlationId, problemFrom(response, text));
      const retryAfter = Number(response.headers.get("retry-after"));
      if (Number.isFinite(retryAfter) && retryAfter > 0) failure.retryAfterSeconds = retryAfter;
      throw failure;
    }
    // 204 and bodiless 2xx answers (Identity's 202 on password recovery) carry no JSON to parse.
    if (response.status === 204) return undefined as TResponse;
    if (asText) return text as TResponse;
    return (text ? JSON.parse(text) : undefined) as TResponse;
  };

  /**
   * One fetch, headers and body, under one deadline. The caller's signal (React Query cancels a query nobody watches any more) still
   * aborts with its own reason; only the deadline becomes a `RequestTimeoutError`. The race also covers a `fetchFn` that ignores
   * `signal`, so a deadline or a cancellation always ends the wait.
   */
  const exchange = async (url: string, init: RequestInit, signal: AbortSignal | undefined, timeoutMs: number, path: string): Promise<{ response: Response; text: string }> => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let forward: (() => void) | undefined;
    // Settles the wait as soon as the caller cancels or the deadline passes, whatever the fetch implementation does with `signal`.
    const stop = new Promise<never>((_, reject) => {
      forward = (): void => { const reason: unknown = signal?.reason ?? abortError(); controller.abort(reason); reject(reason); };
      if (signal?.aborted) forward(); else signal?.addEventListener("abort", forward, { once: true });
      if (timeoutMs > 0) timer = setTimeout(() => { const error = new RequestTimeoutError(path, timeoutMs); controller.abort(error); reject(error); }, timeoutMs);
    });
    stop.catch(() => undefined);
    const work = (async () => {
      const response = await fetchFn(url, { ...init, signal: controller.signal });
      return { response, text: response.status === 204 ? "" : await response.text() };
    })();
    try { return await Promise.race([work, stop]); }
    finally {
      clearTimeout(timer);
      if (forward) signal?.removeEventListener("abort", forward);
      work.catch(() => undefined); // the losing side of the race settles later; its rejection is expected.
    }
  };

  return {
    request: <TResponse, TBody = never>(path: string, request: RequestOptions<TBody> = {}) =>
      send<TResponse, TBody>(path, request, false)
  };
}
