import { useCallback, useRef, useState, type ReactNode } from "react";
import { ApiError } from "@rsvp/api-client";
import { designApi, templateApi, type Celebration } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../platform/providers";
import { ActionButton, Notice } from "./ui";
import { HOST_ROUTES, withCelebration } from "./routes";

const NOT_FOUND = 404;
const CONFLICT = 409;

export interface Customize {
  /** Opens the celebration's editor, creating its own design from `templateId` (or the celebration's style) first when it has none. */
  readonly open: (templateId?: string | null) => Promise<void>;
  readonly busy: boolean;
  readonly failed: boolean;
}

/**
 * One path into the full editor from everywhere: «Personalizar». The design is created on demand so nobody lands on a
 * dead end; a failure keeps the person where they are with the way to retry.
 */
export function useCustomize(celebration: Pick<Celebration, "id" | "templateId" | "eventTypeCode">, tags: readonly string[], onNavigate: (href: string) => void): Customize {
  const client = useApiClient();
  const t = useT();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const open = useCallback(async (templateId?: string | null): Promise<void> => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const api = designApi(client);
      const existing = await api.forCelebration(celebration.id).catch((error: unknown) => { if (error instanceof ApiError && error.status === NOT_FOUND) return null; throw error; });
      if (!existing) {
        // The chosen style, else the one in use, else the first that fits the event.
        const source = templateId ?? celebration.templateId ?? (tags.length ? (await templateApi(client).compatible(tags)).items[0]?.id : undefined);
        if (!source) throw new Error("no-template");
        // Another tab may have created it a moment ago: that is the design we want, not a failure.
        await api.create({ kind: "CELEBRATION", celebrationId: celebration.id, name: t("designEditor.title"), templateId: source }).catch((error: unknown) => { if (!(error instanceof ApiError && error.status === CONFLICT)) throw error; });
      }
      onNavigate(withCelebration(HOST_ROUTES.design, celebration.id));
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [client, celebration.id, celebration.templateId, tags, onNavigate, t]);
  return { open, busy, failed };
}

/** The «Personalizar» button with its failure note. */
export function CustomizeButton({ customize, templateId, variant = "secondary", testID = "customize" }: { readonly customize: Customize; readonly templateId?: string | null; readonly variant?: "primary" | "secondary"; readonly testID?: string }): ReactNode {
  const t = useT();
  return (
    <>
      <ActionButton icon="edit" variant={variant} label={t("host.customize.action")} accessibilityLabel={t("host.customize.accessible")} busy={customize.busy} testID={testID} onPress={() => { void customize.open(templateId); }} />
      {customize.failed ? <Notice kind="error">{t("host.customize.failed")}</Notice> : null}
    </>
  );
}

/** For screens that only have the celebration and a place to go: the hook and the button together. */
export function CustomizeAction({ celebration, tags = [], onNavigate, variant, testID }: { readonly celebration: Pick<Celebration, "id" | "templateId" | "eventTypeCode">; readonly tags?: readonly string[]; readonly onNavigate: (href: string) => void; readonly variant?: "primary" | "secondary"; readonly testID?: string }): ReactNode {
  const customize = useCustomize(celebration, tags, onNavigate);
  return <CustomizeButton customize={customize} {...(variant ? { variant } : {})} {...(testID ? { testID } : {})} />;
}
