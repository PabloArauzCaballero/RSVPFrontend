import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { design } from "@rsvp/celebration-theme/model";
import { canRedo, canUndo, createAutosaver, documentOf, editorReducer, initialEditorState, publishDraft, restoreDraft, type Autosaver, type RestoreDraftResult, type DocumentOp, type DraftGateway, type EditorState, type PublishOutcome, type SaveStatus, type VersionsGateway } from "@rsvp/design-editor/core";
import type { EditableDesign } from "@rsvp/design-editor/ui";

type Doc = design.DesignDocumentV2;

export interface DesignSession {
  readonly document: Doc;
  readonly state: EditorState;
  readonly status: SaveStatus;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** Applies one document operation; `key` merges quick edits of the same field into one undo step (typing). */
  readonly edit: (op: DocumentOp, key?: string) => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly dismissRefusal: () => void;
  readonly publishing: boolean;
  readonly publish: (label: string) => Promise<PublishOutcome>;
  /** Sends again the document a 4xx refused (after the session was renewed, for one). */
  readonly retry: () => void;
  readonly restoring: number | null;
  /**
   * Copies a published version into the draft as ONE undoable step. `warned`: the host already knew the latest edits were not
   * saved; without it a failed save stops the restore (`unsaved`) so the question is asked again with the warning.
   */
  readonly restore: (version: number, warned: boolean) => Promise<RestoreDraftResult>;
  /** After a conflict: replaces the document with the server's draft and saves from its version. */
  readonly loadNewer: () => Promise<boolean>;
  /** Saves what is pending now (before leaving) and says where saving stands afterwards, read from the saver itself, not a render. */
  readonly flush: () => Promise<SaveStatus["kind"]>;
}

/**
 * The editing session of the native editor: the same reducer, autosaver and publishing the web editor runs (`EditorShell`), over
 * the same document. Only the drawing differs. The saver belongs to this design while the editor is open: its version is the one
 * the server last answered with, never the one the record was fetched with, so a refetch cannot rewind it.
 */
export function useDesignSession({ source, gateway, versions, onReload, now = Date.now, debounceMs }: { readonly source: EditableDesign; readonly gateway: DraftGateway; readonly versions: VersionsGateway; readonly onReload: () => Promise<EditableDesign | null>; readonly now?: () => number; readonly debounceMs?: number }): DesignSession {
  const [state, dispatch] = useReducer(editorReducer, source.document, initialEditorState);
  const [status, setStatus] = useState<SaveStatus>({ kind: "saved" });
  const [publishing, setPublishing] = useState(false);
  const [restoring, setRestoring] = useState<number | null>(null);
  const saver = useRef<Autosaver | null>(null);
  const document = documentOf(state);
  const documentRef = useRef(document);
  documentRef.current = document;
  const published = useRef(source.publishedVersion ?? 0);
  const initial = useRef({ draftVersion: source.draftVersion, gateway });
  initial.current.gateway = gateway;

  useEffect(() => {
    const live: DraftGateway = { saveDraft: (id, version, doc) => initial.current.gateway.saveDraft(id, version, doc) };
    const created = createAutosaver({ designId: source.id, draftVersion: initial.current.draftVersion, gateway: live, onStatus: setStatus, ...(debounceMs === undefined ? {} : { debounceMs }) });
    saver.current = created;
    // Leaving the editor saves what is pending before the saver goes.
    return () => { void created.flush().finally(() => created.dispose()); saver.current = null; };
  }, [source.id, debounceMs]);

  const revision = useRef(0);
  useEffect(() => {
    if (revision.current === state.revision) return;
    revision.current = state.revision;
    saver.current?.notify(document);
  }, [state.revision, document]);

  const edit = useCallback((op: DocumentOp, key?: string) => dispatch({ type: "edit", op, ...(key ? { key } : {}), at: now() }), [now]);
  const publish = useCallback(async (label: string): Promise<PublishOutcome> => {
    const gate = saver.current;
    if (!gate) return { kind: "failed" };
    setPublishing(true);
    try {
      const { outcome, version } = await publishDraft({ saver: gate, gateway: versions, designId: source.id, label, publishedVersion: published.current, current: () => documentRef.current });
      if (version) published.current = Math.max(published.current, version.version);
      return outcome;
    } finally { setPublishing(false); }
  }, [versions, source.id]);
  const restore = useCallback(async (version: number, warned: boolean): Promise<RestoreDraftResult> => {
    const gate = saver.current;
    if (!gate) return { kind: "refused", refusal: { kind: "failed" } };
    setRestoring(version);
    try {
      const outcome = await restoreDraft({ saver: gate, gateway: versions, designId: source.id, version, warned });
      if (outcome.kind === "restored") dispatch({ type: "replace", document: outcome.document, at: now() });
      return outcome;
    } finally { setRestoring(null); }
  }, [versions, source.id, now]);
  const loadNewer = useCallback(async (): Promise<boolean> => {
    try {
      const next = await onReload();
      if (!next) return false;
      dispatch({ type: "load", document: next.document });
      revision.current = 0;
      saver.current?.resume(next.draftVersion, next.document);
      return true;
    } catch { return false; }
  }, [onReload]);

  return {
    document, state, status, canUndo: canUndo(state), canRedo: canRedo(state), edit, publishing, publish, restoring, restore, loadNewer,
    undo: useCallback(() => dispatch({ type: "undo" }), []),
    redo: useCallback(() => dispatch({ type: "redo" }), []),
    dismissRefusal: useCallback(() => dispatch({ type: "dismissRefusal" }), []),
    retry: useCallback(() => { void saver.current?.retry(); }, []),
    // Without a saver (before the first effect, or after leaving) nothing can be pending: «saved» is the truth, not a default.
    flush: useCallback(async (): Promise<SaveStatus["kind"]> => { const gate = saver.current; if (!gate) return "saved"; await gate.flush(); return gate.status.kind; }, [])
  };
}
