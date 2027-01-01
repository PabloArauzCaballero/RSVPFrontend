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

export type RestoreDraftResult =
  | { readonly kind: "restored"; readonly document: Doc; readonly draftVersion: number; readonly warnings?: readonly design.DesignWarning[] }
  /** The pending edits could not be saved and the host had not been told: ask again, now saying so. */
  | { readonly kind: "unsaved" }
  | { readonly kind: "refused"; readonly refusal: DraftRefusal };

/**
 * Copies a published version into the draft (it does not publish, P15), the same way on every surface: save what is pending
 * first; if that failed and the host was not warned, stop so the question can be asked again with the warning; keep the
 * autosaver quiet during the request and carry on from the server's draft. The caller puts the returned document in the editor
 * as ONE undoable step («Deshacer» brings the previous one back). A 409 stops the autosaver.
 */
export async function restoreDraft({ saver, gateway, designId, version, warned }: { readonly saver: Autosaver; readonly gateway: VersionsGateway; readonly designId: string; readonly version: number; readonly warned: boolean }): Promise<RestoreDraftResult> {
  await saver.flush();
  if (saver.status.kind !== "saved" && !warned) return { kind: "unsaved" };
  const release = saver.hold();
  try {
    const result = await gateway.restore(designId, version, saver.draftVersion);
    saver.resume(result.draftVersion, result.document);
    release();
    return { kind: "restored", document: result.document, draftVersion: result.draftVersion, ...(result.warnings ? { warnings: result.warnings } : {}) };
  } catch (error) {
    const refusal = draftRefusal(error);
    if (refusal.kind === "conflict") saver.markConflict(refusal.current);
    release();
    return { kind: "refused", refusal };
  }
}
