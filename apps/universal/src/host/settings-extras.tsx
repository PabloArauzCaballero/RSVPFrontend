import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { useAssignEventType, useAuditLog, useEventTypes, useRemoveCollaborator, type Celebration } from "@rsvp/query-hooks";
import { formatCelebrationDate, type Translate } from "@rsvp/i18n";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { CelebrationErrorNotice } from "./celebration-errors";
import { ActionButton, ChoiceGroup, ConfirmDialog, Loading, Notice, Section, useStyles } from "./ui";

/** C17 · Celebration type, team (collaborators) and change history. Each one is a real Celebration API operation. */

export function EventTypeSection({ celebration, onSaved }: { readonly celebration: Celebration; readonly onSaved: (message: string | null) => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const locale = useLocale();
  const types = useEventTypes(client, locale);
  const assign = useAssignEventType(client, celebration.id);
  const [code, setCode] = useState(celebration.eventTypeCode);
  const [confirming, setConfirming] = useState(false);
  const draft = celebration.status === "DRAFT";
  return (
    <Section title={t("host.settingsExtra.eventType.label")}>
      <Text style={styles.muted}>{draft ? t("host.settingsExtra.eventType.help") : t("host.settingsExtra.eventType.locked")}</Text>
      {types.isPending ? <Loading kind="field" /> : null}
      <CelebrationErrorNotice error={types.error} />
      <ChoiceGroup label={t("host.settingsExtra.eventType.label")} value={code} onChange={draft ? setCode : () => undefined} choices={(types.data?.items ?? []).map((type) => ({ value: type.code, label: type.name }))} />
      <CelebrationErrorNotice error={assign.error} />
      <ActionButton icon="check" label={t("host.settingsExtra.eventType.save")} disabled={!draft || code === celebration.eventTypeCode} busy={assign.isPending} onPress={() => setConfirming(true)} testID="save-event-type" />
      <ConfirmDialog visible={confirming} title={t("host.settingsExtra.eventType.label")} body={t("host.settingsExtra.eventType.help")} confirmLabel={t("host.settingsExtra.eventType.save")} onCancel={() => setConfirming(false)}
        onConfirm={() => { setConfirming(false); onSaved(null); assign.mutateAsync({ target: celebration, code }).then(() => onSaved(t("host.settings.saved")), () => undefined); }} />
    </Section>
  );
}

/** Enough of the account code to tell two people apart before taking one's access away: the contract does not say their name or e-mail yet. */
const CODE_END = 4;

/**
 * AN-11 (V45) · who already has access, and the way to take it away. Adding someone needs their e-mail, which the API cannot take yet (BE #239);
 * until it does, the screen says so instead of asking for an account id nobody knows.
 */
export function TeamSection({ celebration, onSaved }: { readonly celebration: Celebration; readonly onSaved: (message: string | null) => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const remove = useRemoveCollaborator(client, celebration.id);
  const [removing, setRemoving] = useState<string | null>(null);
  const several = celebration.collaborators.length > 1;
  const nameOf = (userId: string): string => {
    const number = celebration.collaborators.findIndex((member) => member.userId === userId) + 1;
    return several ? t("hostCelebration.team.memberCode", { number, code: userId.slice(-CODE_END) }) : t("hostCelebration.team.member");
  };
  return (
    <Section title={t("host.settingsExtra.team.title")}>
      <Text style={styles.muted}>{t("host.settingsExtra.team.help")}</Text>
      {!celebration.collaborators.length ? <Text style={styles.body}>{t("host.settingsExtra.team.empty")}</Text> : null}
      {celebration.collaborators.map((member) => (
        <View key={member.userId} style={[styles.row, { justifyContent: "space-between" }]} testID={`member-${member.userId}`}>
          <View style={{ flex: 1 }}>
            <Text style={styles.body}>{nameOf(member.userId)}</Text>
            <Text style={styles.muted}>{t(`host.settingsExtra.team.roles.${member.role}`)}</Text>
          </View>
          <ActionButton icon="close" variant="danger" label={t("host.settingsExtra.team.remove")} accessibilityLabel={`${t("host.settingsExtra.team.remove")}: ${nameOf(member.userId)}`} busy={remove.isPending && removing === member.userId} onPress={() => { remove.reset(); setRemoving(member.userId); }} testID={`remove-member-${member.userId}`} />
        </View>
      ))}
      <Notice testID="team-soon"><Text style={styles.body}>{t("hostCelebration.team.soon")}</Text></Notice>
      <CelebrationErrorNotice error={remove.error} />
      <ConfirmDialog visible={removing !== null && !remove.isPending} danger title={t("host.settingsExtra.team.removeTitle")} body={`${removing ? `${nameOf(removing)}. ` : ""}${t("host.settingsExtra.team.removeBody")}`} confirmLabel={t("host.settingsExtra.team.remove")} onCancel={() => setRemoving(null)}
        onConfirm={() => { const target = removing; onSaved(null); if (target) remove.mutateAsync({ target: celebration, userId: target }).then(() => onSaved(t("host.settingsExtra.team.removed")), () => undefined).finally(() => setRemoving(null)); }} />
    </Section>
  );
}

const AUDIT_ACTIONS = ["CREATED", "TYPE_ASSIGNED", "CONFIGURED", "SETTINGS_UPDATED", "PUBLISHED", "UNPUBLISHED", "ARCHIVED", "TEMPLATE_SELECTED"];

/** The history stores a machine code per change; the person reads a sentence, and an unknown code still reads as a change. */
const auditLabel = (t: Translate, action: string): string => t(`host.settingsExtra.audit.actions.${AUDIT_ACTIONS.includes(action) ? action : "other"}`);

export function AuditSection({ celebrationId, timeZone }: { readonly celebrationId: string; readonly timeZone: string }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const locale = useLocale();
  const audit = useAuditLog(client, celebrationId);
  const items = [...(audit.data?.items ?? [])].reverse();
  return (
    <Section title={t("host.settingsExtra.audit.title")}>
      {audit.isPending ? <Loading /> : null}
      <CelebrationErrorNotice error={audit.error} />
      {audit.isSuccess && !items.length ? <Notice>{t("host.settingsExtra.audit.empty")}</Notice> : null}
      {items.map((entry) => <Text key={entry.id} style={styles.body}>{t("host.settingsExtra.audit.item", { action: auditLabel(t, entry.action), at: formatCelebrationDate(entry.at, { locale, timeZone }) })}</Text>)}
    </Section>
  );
}
