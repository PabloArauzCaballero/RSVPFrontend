import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { DELIVERY_NOTES_MAX, deliveryNotesProblem, notesLength } from "@rsvp/forms";
import { problemCode, useSetDeliveryNotes } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { ActionButton, Field, Notice, useStyles } from "../ui";
import { GiftErrorNotice } from "./gift-errors";

/** The delivery notes of the whole list, which the guests read and the WhatsApp message to a provider carries. Saved on their own; what the host typed stays if saving fails. */
export function DeliveryCard({ celebrationId, saved }: { readonly celebrationId: string; readonly saved: string }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const put = useSetDeliveryNotes(client, celebrationId);
  const flight = useSingleFlightGate();
  /** Null until the host types: a list read again never replaces what they are writing. */
  const [draft, setDraft] = useState<string | null>(null);
  const notes = draft ?? saved;
  const problem = deliveryNotesProblem(notes);
  const changed = notes.trim() !== saved.trim();
  const save = (): void => {
    if (!changed || problem || !flight.begin()) return;
    put.mutate(notes.trim() || null, { onSuccess: () => setDraft(null), onSettled: flight.end });
  };
  const error = problem === "tooLong" ? t("gifts.host.free.delivery.tooLong", { count: notesLength(notes) - DELIVERY_NOTES_MAX, max: DELIVERY_NOTES_MAX }) : problem === "control" ? t("gifts.host.free.delivery.control") : undefined;
  return (
    <View style={styles.card} testID="gift-delivery">
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("gifts.host.free.delivery.title")}</Text>
      <View style={{ gap: spacing[2], maxWidth: 720 }}>
        <Field label={t("gifts.host.free.delivery.label")} help={t("gifts.host.free.delivery.help")} value={notes} onChange={(value) => { setDraft(value); if (put.isError || put.isSuccess) put.reset(); }} multiline editable={!put.isPending} {...(error ? { error } : {})} testID="delivery-notes" />
        <Text style={styles.muted}>{t("gifts.host.free.delivery.counter", { count: notesLength(notes), max: DELIVERY_NOTES_MAX })}</Text>
      </View>
      {put.isError ? (problemCode(put.error) === "CONTACT_IN_TEXT" ? <Notice kind="error">{t("gifts.host.free.delivery.contact")}</Notice> : <GiftErrorNotice typed error={put.error} />) : null}
      {put.isSuccess && !changed ? <Notice kind="success"><Text style={styles.body} testID="delivery-saved">{t("gifts.host.free.delivery.saved")}</Text></Notice> : null}
      <View style={styles.row}><ActionButton icon="check" variant="secondary" label={t("gifts.host.free.delivery.saveShort")} accessibilityLabel={t("gifts.host.free.delivery.save")} busy={put.isPending} disabled={!changed || problem !== null} onPress={save} testID="delivery-save" /></View>
    </View>
  );
}
