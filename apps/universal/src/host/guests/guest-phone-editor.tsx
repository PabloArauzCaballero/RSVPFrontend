import { useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View, type TextInput } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { ApiError } from "@rsvp/api-client";
import { guestPhoneSchema } from "@rsvp/forms";
import { useChangeGuestPhone } from "@rsvp/query-hooks";
import { PhoneField } from "../../platform/phone-field";
import { useApiClient, useT } from "../../platform/providers";
import { useSingleFlightGate } from "../../platform/single-flight";
import { ActionButton, Notice, useStyles } from "../ui";
import { FailureNotice } from "./parts";

/**
 * W6-8 (guest-rsvp 1.17.0, `PUT …/guests/{guestId}/phone`) · The host adds a WhatsApp number to a guest who has none, or changes it. The
 * field is the app's one phone field (country and number, saved in E.164) and is judged only on leaving it or on save (V2). The route has
 * no version or If-Match: the same number twice is a no-op on the server, so there is no conflict to resolve here, only a double send to
 * prevent (single-flight gate, busy button, the field locked while the request runs).
 *
 * What the server can refuse, said on the field or above it: 422 `field: "phone"` (not E.164), 422 `CONTACT_REQUIRED`, 403 (only who
 * manages the celebration), 404 (the guest is gone: `useChangeGuestPhone` reads the list again). Anything else (network, 5xx, 401) goes through the shared
 * notice, and what was typed stays.
 */

type Refusal = { readonly field: string } | { readonly notice: "forbidden" | "missing" } | null;

/** The server's answer as words for the field or for the notice above it. */
export function phoneRefusal(error: unknown): Refusal {
  if (!(error instanceof ApiError)) return null;
  const code = error.problem?.code;
  if (error.status === 422 && code === "CONTACT_REQUIRED") return { field: "contactRequired" };
  if (error.status === 422 || error.status === 400) return { field: "server" };
  if (error.status === 403) return { notice: "forbidden" };
  if (error.status === 404) return { notice: "missing" };
  return null;
}

export interface GuestPhoneEditorProps {
  readonly celebrationId: string;
  readonly guest: { readonly id: string; readonly name: string; readonly phone: string | null };
  /** Saved: the screen closes the editor and says so; `added` tells whether the guest had no number before. */
  readonly onSaved: (added: boolean) => void;
  readonly onCancel: () => void;
}

export function GuestPhoneEditor({ celebrationId, guest, onSaved, onCancel }: GuestPhoneEditorProps): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const change = useChangeGuestPhone(client, celebrationId);
  const flight = useSingleFlightGate();
  const [phone, setPhone] = useState(guest.phone ?? "");
  const [touched, setTouched] = useState(false);
  const input = useRef<TextInput>(null);
  const adding = !guest.phone;
  const name = guest.name;

  // The editor opens where the person tapped: the number takes the focus, so a keyboard or screen reader user is already in the field.
  useEffect(() => { input.current?.focus(); }, []);

  const parsed = guestPhoneSchema.safeParse({ phone });
  const localProblem = parsed.success ? null : parsed.error.issues[0]?.message === "required" ? "required" : "phone";
  const refusal = phoneRefusal(change.error);
  const serverField = refusal && "field" in refusal ? refusal.field : null;
  const notice = refusal && "notice" in refusal ? refusal.notice : null;
  const fieldError = touched && localProblem ? t(`hostMessages.phone.errors.${localProblem}`, { name })
    : serverField ? t(`hostMessages.phone.errors.${serverField}`, { name }) : undefined;

  const save = (): void => {
    setTouched(true);
    if (!parsed.success) { input.current?.focus(); return; }
    if (!flight.begin()) return;
    change.mutate({ guestId: guest.id, phone: parsed.data.phone }, {
      onSettled: flight.end,
      onSuccess: () => onSaved(adding),
      onError: (error) => {
        const answer = phoneRefusal(error);
        if (answer && "field" in answer) input.current?.focus();
      }
    });
  };

  return (
    <View style={{ gap: spacing[3] }} testID="guest-phone-editor">
      <Text accessibilityRole="header" style={styles.label}>{t(adding ? "hostMessages.phone.addTitle" : "hostMessages.phone.changeTitle", { name })}</Text>
      <PhoneField label={t("hostMessages.phone.label", { name })} help={t("hostMessages.phone.help")} value={phone} error={fieldError} editable={!change.isPending}
        onChange={(next) => { setPhone(next); setTouched(false); if (change.error) change.reset(); }} onBlur={() => setTouched(true)} onSubmit={save} returnKeyType="done" inputRef={input} testID="guest-phone" />
      {adding ? null : <Text style={styles.muted} testID="guest-phone-change-note">{t("hostMessages.phone.changeNote")}</Text>}
      {notice ? <Notice kind="error"><Text style={styles.body} testID="guest-phone-refused">{t(`hostMessages.phone.errors.${notice}`, { name })}</Text></Notice>
        : refusal ? null : <FailureNotice error={change.error} />}
      <View style={styles.row}>
        <ActionButton icon="check" label={t("hostMessages.phone.save")} busy={change.isPending} onPress={save} testID="guest-phone-save" />
        <ActionButton icon="close" variant="secondary" label={t("hostMessages.phone.cancel")} disabled={change.isPending} onPress={onCancel} testID="guest-phone-cancel" />
      </View>
    </View>
  );
}

