import type { ReactNode } from "react";
import { Text } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { connectionFailure } from "@rsvp/query-hooks";
import { useBackOnline } from "../offline/offline-context";
import { useT } from "../platform/providers";
import { ActionButton, Notice, useStyles } from "./ui";

/** Where the person can see whether what they were creating is already there. `pasted`: the screen itself looks before sending again. */
export type CreatedIn = "guests" | "groups" | "gifts" | "celebrations" | "pasted";

/** The gateway answers these when the service behind took the request and its answer did not come back. A 503 is a service that did not take it. */
const ANSWER_LOST: readonly number[] = [502, 504];

/** A form that creates something got no answer: it may exist already, and pressing again would make another. `null` when the server did say no. */
export function creationInDoubt(error: unknown): "offline" | "server" | null {
  if (error instanceof ApiError) return ANSWER_LOST.includes(error.status) ? "server" : null;
  return connectionFailure(error);
}

/** Never «ya puedes guardarlo»: first look whether it was created. */
export function CreationInDoubt({ error, state, createdIn, onRetry }: { /** Only where trying again cannot repeat anything. */ readonly onRetry?: () => void; readonly error: unknown; readonly state: "offline" | "server"; readonly createdIn: CreatedIn }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const back = useBackOnline(error);
  return (
    <Notice {...(back ? {} : { kind: "error" as const })}>
      <Text style={styles.body}>{`${t(`host.creating.${back ? "back" : state}`)} ${t(`host.creating.check.${createdIn}`)}`}</Text>
      {onRetry ? <ActionButton icon="refresh" variant="secondary" label={t("guests.list.retry")} onPress={onRetry} /> : null}
    </Notice>
  );
}
