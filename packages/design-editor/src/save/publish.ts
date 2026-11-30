import type { design } from "@rsvp/celebration-theme/model";
import type { Autosaver } from "./autosave.js";
import type { PublishOutcome, VersionSummary, VersionsGateway } from "./versions.js";

type Doc = design.DesignDocumentV2;

const CONFLICT = 409;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const INVALID = 422;

/** Why the server refused a call about the draft (publish, restore), in the terms the editor answers with. */
export type DraftRefusal =
  | { readonly kind: "conflict"; readonly current?: number }
  | { readonly kind: "signIn" }
  | { readonly kind: "forbidden" }
  | { readonly kind: "rejected"; readonly code?: string }
  | { readonly kind: "failed" };

export function draftRefusal(error: unknown): DraftRefusal {
  const failure = error as { status?: number; problem?: { code?: string; currentVersion?: number } } | null;
  const code = failure?.problem?.code;
  if (failure?.status === CONFLICT) return { kind: "conflict", ...(failure.problem?.currentVersion === undefined ? {} : { current: failure.problem.currentVersion }) };
  if (failure?.status === UNAUTHORIZED) return { kind: "signIn" };
  if (failure?.status === FORBIDDEN) return { kind: "forbidden" };
  if (failure?.status === INVALID) return { kind: "rejected", ...(code ? { code } : {}) };
  return { kind: "failed" };
}

export interface PublishDraftInput {
  readonly saver: Autosaver;
  readonly gateway: VersionsGateway;
  readonly designId: string;
  readonly label: string;
  /** The newest version this editor knows was published: a publish that does not go past it changed nothing. */
  readonly publishedVersion: number;
  /** The document in the editor right now (it may change while the request runs). */
  readonly current: () => Doc;
}

export interface PublishDraftResult { readonly outcome: PublishOutcome; readonly version?: VersionSummary }

/**
 * Publishes what the server holds (P15), the same way on every surface: save what is pending first, refuse while saving is
 * stopped, keep the autosaver quiet during the request so it cannot race its own If-Match, and carry on from the version the
 * server answered with. Edits typed while it runs are saved afterwards. A 409 stops the autosaver exactly as a 409 of a save does.
 */
export async function publishDraft({ saver, gateway, designId, label, publishedVersion, current }: PublishDraftInput): Promise<PublishDraftResult> {
  await saver.flush();
  if (saver.status.kind !== "saved") return { outcome: { kind: "blocked" } };
  const sent = current();
  const release = saver.hold();
  try {
    const result = await gateway.publish(designId, saver.draftVersion, label.trim());
    saver.resume(result.draftVersion, sent);
    release();
    const latest = current();
    if (latest !== sent) saver.notify(latest);
    const version = result.version.version;
    return { outcome: { kind: version <= publishedVersion ? "unchanged" : "published", version }, version: result.version };
  } catch (error) {
    const why = draftRefusal(error);
    if (why.kind === "conflict") saver.markConflict(why.current);
    release();
    return { outcome: why.kind === "rejected" ? { kind: "rejected", code: why.code ?? String(INVALID) } : { kind: why.kind } };
  }
}
