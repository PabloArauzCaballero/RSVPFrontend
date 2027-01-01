import type { ReactNode } from "react";
import { useConnection } from "../offline/offline-context";
import { useT } from "../platform/providers";
import { errorKind } from "./celebration-errors";
import { ActionButton, EmptyState } from "./ui";

/** `changes`: a screen that edits. `guest`: the detail of a guest, which the phone does not keep (D-11.4). */
export type ConnectionNeed = "changes" | "guest";

/**
 * A screen that does not open on the phone's copy. It says the same as the frame: with DOne down, sending the person to check their internet
 * would be a wild goose chase. The frame's word wins; the read's own failure only decides while the frame has not spoken.
 */
export function ConnectionNeeded({ error, needs = "changes", onRetry }: { readonly error: unknown; readonly needs?: ConnectionNeed; readonly onRetry: () => void }): ReactNode {
  const t = useT();
  const { problem } = useConnection();
  const kind = errorKind(error);
  const server = problem === "server" || (problem !== "offline" && (kind === "server" || kind === "rateLimited"));
  const cause = server ? "server" : "offline";
  return (
    <EmptyState illustration={server ? "serverError" : "offline"} title={t(`connection.needed.${cause}.title`)} body={t(`connection.needed.${cause}.${needs}`)}
      action={<ActionButton icon="refresh" label={t("host.common.retry")} onPress={onRetry} testID="connection-needed-retry" />} />
  );
}
