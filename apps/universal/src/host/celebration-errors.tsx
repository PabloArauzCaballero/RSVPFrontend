import type { ReactNode } from "react";
import { ApiError } from "@rsvp/api-client";
import { useBackOnline } from "../offline/offline-context";
import { useT } from "../platform/providers";
import { CreationInDoubt, creationInDoubt, type CreatedIn } from "./creation-notice";
import { ErrorNotice, Notice } from "./ui";

/**
 * Failure notice for the celebration screens. The shared ErrorNotice words every 409 as "someone saved
 * while you were editing"; the Celebration API also answers 409 for a taken slug, an archived
 * celebration and an invalid transition, and those need their own next step. 429 and 5xx get theirs too.
 */
export type ErrorKind = "versionConflict" | "slugTaken" | "slugImmutable" | "archived" | "invalidTransition" | "rateLimited" | "server" | "network" | "other";

const STATUS_BAD_REQUEST = 400;
const STATUS_CONFLICT = 409;
const STATUS_VALIDATION = 422;
const STATUS_RATE_LIMITED = 429;
const STATUS_SERVER = 500;
const CODE_KIND: Readonly<Record<string, ErrorKind>> = {
  VERSION_CONFLICT: "versionConflict", SLUG_TAKEN: "slugTaken", SLUG_IMMUTABLE: "slugImmutable", CELEBRATION_ARCHIVED: "archived", INVALID_TRANSITION: "invalidTransition"
};

export function errorKind(error: unknown): ErrorKind {
  if (!error) return "other";
  if (!(error instanceof ApiError)) return "network";
  if (error.status === STATUS_RATE_LIMITED) return "rateLimited";
  if (error.status >= STATUS_SERVER) return "server";
  if (error.status === STATUS_CONFLICT) return CODE_KIND[error.problem?.code ?? ""] ?? "other";
  return "other";
}

export function eventDateErrorKey(error: unknown): "host.onboarding.dateRejected" | null {
  if (!(error instanceof ApiError) || (error.status !== STATUS_VALIDATION && error.status !== STATUS_BAD_REQUEST)) return null;
  const problem = error.problem;
  if (problem?.code === "EVENT_DATE_NOT_IN_FUTURE" || problem?.code === "INVALID_EVENT_DATE" || problem?.field === "content.eventDate") {
    return "host.onboarding.dateRejected";
  }
  // Older validation responses identify this rejection through the problem title.
  if (problem?.title === "The event date and time must be in the future") return "host.onboarding.dateRejected";
  return null;
}

export function scheduleStartError(error: unknown): { readonly index: number | null } | null {
  if (!(error instanceof ApiError) || error.status !== STATUS_VALIDATION || error.problem?.code !== "SCHEDULE_START_NOT_IN_FUTURE") return null;
  const field = error.problem.field;
  const match = typeof field === "string" ? /^content\.schedule\.(\d+)\.startsAt$/.exec(field) : null;
  return { index: match ? Number(match[1]) : null };
}

export function CelebrationErrorNotice({ error, onReload, typed = true, createdIn }: { /** The form creates something: after a lost answer it may exist already. */ readonly createdIn?: CreatedIn; /** `false` for a button or a switch: nothing was written, so «tus cambios siguen aquí» would not be true. */ readonly typed?: boolean; readonly error: unknown; readonly onReload?: () => void }): ReactNode {
  const t = useT();
  const back = useBackOnline(error);
  const kind = errorKind(error);
  if (!error) return null;
  const doubt = createdIn ? creationInDoubt(error) : null;
  if (createdIn && doubt) return <CreationInDoubt error={error} state={doubt} createdIn={createdIn} />;
  if (back) return <Notice>{t(typed ? "host.errors.backTyped" : "host.errors.backUnconfirmed")}</Notice>;
  const dateError = eventDateErrorKey(error);
  if (dateError) return <Notice kind="error">{t(dateError)}</Notice>;
  if (kind === "other" || kind === "versionConflict") return <ErrorNotice typed={typed} error={error} {...(onReload ? { onReload } : {})} />;
  const seconds = error instanceof ApiError ? error.retryAfterSeconds : undefined;
  // `fetch` fails the same way when the request never left and when the answer was lost after the server saved: nobody can say that nothing changed.
  if (!typed && (kind === "network" || kind === "server")) return <Notice kind="error">{t(kind === "server" ? "host.errors.serverLoad" : "host.errors.networkUnconfirmed")}</Notice>;
  const message = kind === "rateLimited" ? (seconds ? t("host.errors.rateLimited", { seconds }) : t("host.errors.rateLimitedNoWait")) : t(`host.errors.${kind}`);
  return <Notice kind="error">{message}</Notice>;
}
