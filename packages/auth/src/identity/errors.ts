import { ApiError } from "@rsvp/api-client";

export type AuthFailure = "invalidCredentials" | "emailTaken" | "validation" | "offline" | "unavailable" | "unknown";

const STATUS_UNAUTHORIZED = 401;
const STATUS_CONFLICT = 409;
const STATUS_INVALID = 422;
const STATUS_SERVER_ERROR = 500;

/**
 * Maps a failed Identity call to what the person can act on. A thrown non-API error from `fetch`
 * (TypeError) is a network failure; Identity answers every login failure with the same 401.
 */
export function classifyAuthError(error: unknown): AuthFailure {
  if (error instanceof ApiError) {
    if (error.status === STATUS_UNAUTHORIZED) return "invalidCredentials";
    if (error.status === STATUS_CONFLICT) return "emailTaken";
    if (error.status === STATUS_INVALID) return "validation";
    return error.status >= STATUS_SERVER_ERROR ? "unavailable" : "unknown";
  }
  return error instanceof TypeError ? "offline" : "unknown";
}

/** Identity answered 422 on `token`: the e-mail link is unknown, already used or expired. */
export function isInvalidLink(error: unknown): boolean {
  return error instanceof ApiError && error.status === STATUS_INVALID && "token" in fieldErrorsOf(error);
}

/** Field-level messages from an Identity 422 problem (`errors[]`), keyed by field. */
export function fieldErrorsOf(error: unknown): Readonly<Record<string, string>> {
  if (!(error instanceof ApiError)) return {};
  const list = error.problem?.["errors"];
  if (!Array.isArray(list)) return {};
  const result: Record<string, string> = {};
  for (const item of list as Array<{ field?: unknown; message?: unknown }>) if (typeof item.field === "string" && typeof item.message === "string") result[item.field] = item.message;
  return result;
}

/** Structured codes Identity (and the services behind it) put in the problem body (`code`). */
export const DEVICE_VERIFICATION_REQUIRED = "DEVICE_VERIFICATION_REQUIRED";
export const EMAIL_VERIFICATION_REQUIRED = "EMAIL_VERIFICATION_REQUIRED";

/**
 * The machine code of a problem. Read from `code` (or `errorCode`); a problem that only names its `type` as
 * `.../device-verification-required` counts too, so a gateway that rewrites the body keeps working.
 */
export function problemCodeOf(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const problem = error.problem;
  for (const key of ["code", "errorCode"] as const) { const value = problem?.[key]; if (typeof value === "string" && value) return value.toUpperCase(); }
  const type = problem?.type;
  if (typeof type === "string" && type) { const slug = type.split("/").pop() ?? ""; if (slug) return slug.replaceAll("-", "_").toUpperCase(); }
  return null;
}

/** Sign-in from a device Identity does not know: the code was already e-mailed, ask for it (never a failed password). */
export function isDeviceVerificationRequired(error: unknown): boolean { return problemCodeOf(error) === DEVICE_VERIFICATION_REQUIRED; }
/** An action that needs a verified e-mail (publish, send to guests) was refused with the structured 403. */
export function isEmailVerificationRequired(error: unknown): boolean { return problemCodeOf(error) === EMAIL_VERIFICATION_REQUIRED; }

/** Seconds before the next sign-in code may be asked for (`resendAfter` of the DEVICE_VERIFICATION_REQUIRED problem), when Identity said. */
export function deviceResendAfterOf(error: unknown): number | null {
  const value = error instanceof ApiError ? error.problem?.["resendAfter"] : undefined;
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.ceil(value) : null;
}
