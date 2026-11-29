import { useCallback, useState, type ReactNode } from "react";
import { ApiError } from "@rsvp/api-client";
import { designApi, type Celebration } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../platform/providers";
import { ActionButton, Notice } from "./ui";
import { HOST_ROUTES, withCelebration } from "./routes";

const NOT_FOUND = 404;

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
export function useCustomize(celebration: Pick<Celebration, "id" | "templateId">, onNavigate: (href: string) => void): Customize {
  const client = useApiClient();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const open = useCallback(async (templateId?: string | null): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const api = designApi(client);
      const existing = await api.forCelebration(celebration.id).catch((error: unknown) => { if (error instanceof ApiError && error.status === NOT_FOUND) return null; throw error; });
      if (!existing) {
        const source = templateId ?? celebration.templateId;
        if (!source) throw new Error("no-template");
        await api.create({ kind: "CELEBRATION", celebrationId: celebration.id, name: t("designEditor.title"), templateId: source });
      }
      onNavigate(withCelebration(HOST_ROUTES.design, celebration.id));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [busy, client, celebration.id, celebration.templateId, onNavigate, t]);
  return { open, busy, failed };
}

/** The «Personalizar» button with its failure note. */
export function CustomizeButton({ customize, templateId, variant = "secondary", testID = "customize" }: { readonly customize: Customize; readonly templateId?: string | null; readonly variant?: "primary" | "secondary"; readonly testID?: string }): ReactNode {
  const t = useT();
  return (
    <>
      <ActionButton icon="edit" variant={variant} label={t("host.customize.action")} busy={customize.busy} testID={testID} onPress={() => { void customize.open(templateId); }} />
      {customize.failed ? <Notice kind="error">{t("host.customize.failed")}</Notice> : null}
    </>
  );
}

/** For screens that only have the celebration and a place to go: the hook and the button together. */
export function CustomizeAction({ celebration, onNavigate, variant, testID }: { readonly celebration: Pick<Celebration, "id" | "templateId">; readonly onNavigate: (href: string) => void; readonly variant?: "primary" | "secondary"; readonly testID?: string }): ReactNode {
  const customize = useCustomize(celebration, onNavigate);
  return <CustomizeButton customize={customize} {...(variant ? { variant } : {})} {...(testID ? { testID } : {})} />;
}
