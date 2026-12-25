import type { ReactNode } from "react";
import { ApiError } from "@rsvp/api-client";
import { connectionFailure } from "@rsvp/query-hooks";
import { useBackOnline } from "../offline/offline-context";
import { useT } from "../platform/providers";
import { Notice } from "./ui";

/** Where the person can see whether what they were creating is already there. */
export type CreatedIn = "guests" | "groups" | "gifts" | "celebrations";

/** The gateway answers these when the service behind took the request and its answer did not come back. A 503 is a service that did not take it. */
const ANSWER_LOST: readonly number[] = [502, 504];

/** A form that creates something got no answer: it may exist already, and pressing again would make another. `null` when the server did say no. */
export function creationInDoubt(error: unknown): "offline" | "server" | null {
  if (error instanceof ApiError) return ANSWER_LOST.includes(error.status) ? "server" : null;
  return connectionFailure(error);
}

/** Never «ya puedes guardarlo»: first look whether it was created. */
export function CreationInDoubt({ error, state, createdIn }: { readonly error: unknown; readonly state: "offline" | "server"; readonly createdIn: CreatedIn }): ReactNode {
  const t = useT();
  const back = useBackOnline(error);
  return <Notice {...(back ? {} : { kind: "error" as const })}>{`${t(`host.creating.${back ? "back" : state}`)} ${t(`host.creating.check.${createdIn}`)}`}</Notice>;
}
