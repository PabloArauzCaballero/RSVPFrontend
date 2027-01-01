/**
 * P2 · what the host typed in «Pedir cotización», kept in memory for this app session so it survives a sign-in in between. When the session ends,
 * the API client cannot refresh, clears the session and the route guard sends the host to «Entra a DOne» with `returnTo`; after signing in they come
 * back to the form with what they wrote. The key carries the user, the celebration and the provider, so another account, another celebration or
 * another provider never sees it. Memory only: nothing of the contact is written to disk, and a reload or closing the app forgets it. A sent request clears it.
 */

export interface QuoteDraft {
  readonly fields: Readonly<Record<string, string>>;
  readonly selected: readonly string[];
}

const drafts = new Map<string, QuoteDraft>();

/** Callers save only with a signed-in `userId`; the anonymous key exists so a read without session finds nothing. */
export const quoteDraftKey = (userId: string | null, celebrationId: string, slug: string): string => `${userId ?? "anonymous"}|${celebrationId}|${slug}`;
/** Tests: how many drafts are kept (none may be anonymous). */
export const quoteDraftKeys = (): readonly string[] => [...drafts.keys()];
/**
 * PF-1 (review of FE #282): only a signed-in person's draft is kept, and only once something was typed or picked. Without a session nothing is
 * saved, so no `anonymous|…` copy of a contact can outlive the session. In the app the form is replaced by «sin acceso» when the session ends;
 * this rule is the defence in depth, kept pure so a test fails if it is removed.
 */
export const shouldKeepQuoteDraft = (userId: string | null | undefined, draft: QuoteDraft): boolean =>
  Boolean(userId) && (Object.keys(draft.fields).length > 0 || draft.selected.length > 0);
export const readQuoteDraft = (key: string): QuoteDraft | undefined => drafts.get(key);
export const saveQuoteDraft = (key: string, draft: QuoteDraft): void => { drafts.set(key, draft); };
export const clearQuoteDraft = (key: string): void => { drafts.delete(key); };
/** Tests only: start from an empty memory. */
export const resetQuoteDrafts = (): void => { drafts.clear(); };
