import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import type { PublishOutcome } from "@rsvp/design-editor/core";
import { spacing } from "@rsvp/design-tokens";
import { Input } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { ActionButton, Notice, useStyles } from "../ui";
import type { DesignSession } from "./use-design-session";
import { SheetGroup } from "./parts";

/** The web editor caps the version name at the same length. */
const LABEL_MAX = 80;

/** The words of each publishing outcome: the same messages the web editor shows. */
export function outcomeText(outcome: PublishOutcome, t: ReturnType<typeof useT>): string {
  switch (outcome.kind) {
    case "published": return t("designEditor.publish.done", { version: outcome.version });
    case "unchanged": return t("designEditor.publish.unchanged");
    case "blocked": return t("designEditor.publish.blocked");
    case "conflict": return t("designEditor.publish.conflict");
    case "signIn": return t("designEditor.publish.signIn");
    case "forbidden": return t("designEditor.publish.forbidden");
    case "rejected": return t("designEditor.publish.notPublishable", { code: outcome.code });
    case "failed": return t("designEditor.publish.failed");
  }
}

/** «Publicar»: what the guests see is the last version published; the draft keeps saving on its own meanwhile. */
export function PublishTool({ session }: { readonly session: DesignSession }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const [label, setLabel] = useState("");
  const [outcome, setOutcome] = useState<PublishOutcome | null>(null);
  const stopped = session.status.kind === "conflict" || session.status.kind === "rejected";
  const publish = async (): Promise<void> => {
    setOutcome(null);
    const result = await session.publish(label);
    setOutcome(result);
    if (result.kind === "published") setLabel("");
  };
  return (
    <SheetGroup>
      <Text style={styles.body}>{t("designEditor.native.publish.body")}</Text>
      <Input label={t("designEditor.publish.label")} value={label} onChangeText={setLabel} maxLength={LABEL_MAX} returnKeyType="done" testID="publish-label" />
      {stopped ? <Text style={styles.muted}>{t("designEditor.native.publish.blockedHint")}</Text> : null}
      <View>
        <ActionButton icon="share" label={session.publishing ? t("designEditor.publish.busy") : t("designEditor.publish.action")} busy={session.publishing} disabled={stopped} onPress={() => { void publish(); }} testID="publish-action" />
      </View>
      {outcome ? <View role={outcome.kind === "published" || outcome.kind === "unchanged" ? "status" : "alert"} style={{ gap: spacing[2] }}><Notice kind={outcome.kind === "published" || outcome.kind === "unchanged" ? "success" : "error"}>{outcomeText(outcome, t)}</Notice></View> : null}
    </SheetGroup>
  );
}
