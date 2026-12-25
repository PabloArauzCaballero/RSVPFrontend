import { useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { spacing } from "@rsvp/design-tokens";
import { Enter } from "@rsvp/ui";
import { guestSchema } from "@rsvp/forms";
import { hostGuestsApi, useGuestDefaults, useGuestGroups, useGuestList, useRegisterGuest } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../../platform/providers";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { guestDetailPath, HOST_ROUTES, withCelebration } from "../routes";
import { CenteredActions } from "../load-failed";
import { useUnsavedChangesGuard } from "../leave-guard";
import { ActionButton, Celebrate, ConfirmDialog, Field, FilterSelect, Notice, ScreenActions, useStyles, SuccessNote } from "../ui";
import { FailureNotice, formErrors, TextAction, useGuestsBack } from "./parts";
import { GuestWhatsappPicker, useSendProblemText, type SendProblem } from "./whatsapp-queue";
import { useSingleFlightGate } from "../../platform/single-flight";
import { PhoneField } from "../../platform/phone-field";
import { rememberGuest } from "./recent-guests";

type NewGuest = Parameters<ReturnType<typeof useRegisterGuest>["mutate"]>[0];

/** C20 · Add one guest, with validation as you leave the field and on save (REQ-F16-02), never on each key (V2). The phone is a country and a number, saved in E.164 (V1, V4). The group is chosen here: the contract assigns it at creation. */

function Form({ celebrationId, published, onNavigate, groupId }: { readonly celebrationId: string; readonly published: boolean; readonly onNavigate: (href: string) => void; readonly groupId?: string }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const register = useRegisterGuest(client, celebrationId);
  const groupList = useGuestGroups(client, celebrationId);
  const [draft, setDraft] = useState({ name: "", email: "", phone: "", allowedCompanions: "0" });
  const [group, setGroup] = useState<string>(groupId ?? "");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<{ readonly name: string; readonly first: boolean; readonly guest: MilestoneGuest } | null>(null);
  const [duplicate, setDuplicate] = useState<{ readonly name: string; readonly input: NewGuest } | null>(null);
  const [checking, setChecking] = useState(false);
  const defaults = useGuestDefaults(client, celebrationId);
  // The list the host sees tells whether this is the first guest: that one earns a milestone, the next ones a line.
  const existing = useGuestList(client, celebrationId, { limit: 1 });
  // Once: the list takes a few seconds to count the first guest, and the second one must not be greeted as the first again.
  const greeted = useRef(false);
  const flight = useSingleFlightGate();
  // The celebration's default companions pre-fill the field once, and never over something the host already typed.
  const defaultCompanions = defaults.data?.defaultAllowedCompanions;
  const applied = useRef(false);
  useEffect(() => {
    if (defaultCompanions === undefined || applied.current) return;
    applied.current = true;
    setDraft((current) => (current.allowedCompanions === "0" ? { ...current, allowedCompanions: String(defaultCompanions) } : current));
  }, [defaultCompanions]);
  // Closing the form with something typed and not saved asks first (the default companions alone are not the host's typing).
  useUnsavedChangesGuard(draft.name.trim() !== "" || draft.email.trim() !== "" || draft.phone.trim() !== "");
  const parsed = guestSchema.safeParse({ ...draft, ...(group ? { groupId: group } : {}) });
  const errors = parsed.success ? {} : formErrors(parsed.error.issues, t);
  const shown = (field: string): string | undefined => (touched[field] ? errors[field] : undefined);
  const touch = (field: string) => setTouched((current) => ({ ...current, [field]: true }));
  /** V2: typing hides that field's message until the person leaves it again (or saves): a check never runs on each key. */
  const edit = (field: string) => setTouched((current) => (current[field] ? { ...current, [field]: false } : current));
  const groups = groupList.data?.items ?? [];

  const send = (input: NewGuest): void => {
    const parsedName = draft.name.trim();
    setDuplicate(null);
    register.mutate(input, {
      onSuccess: (created) => { const first = existing.data?.total === 0 && !greeted.current; if (first) greeted.current = true; rememberGuest({ celebrationId, name: parsedName, email: (input as { email?: string | null }).email ?? null, phone: (input as { phone?: string | null }).phone ?? null, at: Date.now() }); setSaved({ name: parsedName, first, guest: { id: created.id, name: parsedName, hasPhone: Boolean((input as { phone?: string | null }).phone), locale: created.preferredLocale ?? created.locale ?? null } }); setDraft({ name: "", email: "", phone: "", allowedCompanions: draft.allowedCompanions }); setTouched({}); },
      onSettled: flight.end
    });
  };
  /** The backend accepts the same contact twice; a double entry is almost always a slip, so ask before creating it. */
  const findDuplicate = async (input: { readonly email?: string | null; readonly phone?: string | null }): Promise<string | null> => {
    const contact = input.email ?? input.phone;
    if (!contact) return null;
    try {
      const found = await hostGuestsApi(client).list(celebrationId, { search: contact, limit: 5 });
      const same = found.items.find((item) => (input.email && item.email?.toLowerCase() === input.email.toLowerCase()) || (input.phone && item.phone === input.phone));
      return same?.name ?? null;
    } catch { return null; }
  };
  const submit = (): void => {
    setTouched({ name: true, email: true, phone: true, allowedCompanions: true });
    if (!parsed.success || !flight.begin()) return;
    const input = { name: parsed.data.name, ...(parsed.data.email ? { email: parsed.data.email } : {}), ...(parsed.data.phone ? { phone: parsed.data.phone } : {}), allowedCompanions: parsed.data.allowedCompanions, ...(parsed.data.groupId ? { groupId: parsed.data.groupId } : {}) };
    setChecking(true);
    void findDuplicate(input).then((name) => {
      setChecking(false);
      if (name === null) { send(input); return; }
      flight.end();
      setDuplicate({ name, input });
    });
  };
  if (saved?.first) return <FirstGuest celebrationId={celebrationId} published={published} guest={saved.guest} onNavigate={onNavigate} onAnother={() => setSaved(null)} />;
  return (
    <View style={{ gap: spacing[4] }}>
      <View style={[styles.card, { maxWidth: 720 }]}>
        <Field label={t("guests.form.name")} value={draft.name} error={shown("name")} onChange={(name) => { setSaved(null); edit("name"); setDraft({ ...draft, name }); }} onBlur={() => touch("name")} testID="guest-name" />
        <Field label={t("guests.form.email")} help={t("guests.form.emailHelp")} keyboardType="email-address" value={draft.email} error={shown("email")} onChange={(email) => { setSaved(null); edit("email"); setDraft({ ...draft, email }); }} onBlur={() => touch("email")} testID="guest-email" />
        <PhoneField label={t("guests.form.phone")} help={t("guests.form.phoneHelp")} value={draft.phone} error={shown("phone")} onChange={(phone) => { setSaved(null); edit("phone"); setDraft((current) => ({ ...current, phone })); }} onBlur={() => touch("phone")} testID="guest-phone" />
        <Field label={t("guests.form.companions")} help={t("guests.form.companionsHelp")} keyboardType="number-pad" value={draft.allowedCompanions} error={shown("allowedCompanions")} onChange={(allowedCompanions) => { setSaved(null); edit("allowedCompanions"); setDraft({ ...draft, allowedCompanions }); }} onBlur={() => touch("allowedCompanions")} />
        {groups.length ? (
          <View style={{ gap: spacing[2] }}>
            <Text style={styles.label}>{t("guests.form.group")}</Text>
            <FilterSelect testID="guest-group" label={t("guests.form.group")} value={group} onChange={setGroup} options={[{ value: "", label: t("guests.form.noGroup") }, ...groups.map((item) => ({ value: item.id, label: item.name }))]} />
          </View>
        ) : null}
      </View>
      <ScreenActions label={t("common.actions")} status={register.error ? <FailureNotice createdIn="guests" error={register.error} />
        : saved ? <SuccessNote message={t("guests.form.saved", { name: saved.name })} {...(saved.first ? {} : { detail: t("guests.form.savedDetail") })} /> : null}>
        <ActionButton label={register.isPending || checking ? t("guests.form.saving") : t("guests.form.save")} busy={register.isPending || checking} onPress={submit} testID="save-guest" />
      </ScreenActions>
      <ConfirmDialog visible={duplicate !== null} title={t("guests.form.duplicateTitle")} body={t("guests.form.duplicateBody", { name: duplicate?.name ?? "" })} confirmLabel={t("guests.form.duplicateConfirm")}
        onConfirm={() => { if (duplicate && flight.begin()) send(duplicate.input); }} onCancel={() => setDuplicate(null)} />
    </View>
  );
}

interface MilestoneGuest { readonly id: string; readonly name: string; readonly hasPhone: boolean; readonly locale: string | null }

/**
 * AN-16 · the first guest is a milestone with one next step, the one that works now: publish while the invitation is a draft (their link would
 * not open), write to them on WhatsApp when they have a number, or their page, where the personal link is. The form gives way to it.
 */
function FirstGuest({ celebrationId, published, guest, onNavigate, onAnother }: { readonly celebrationId: string; readonly published: boolean; readonly guest: MilestoneGuest; readonly onNavigate: (href: string) => void; readonly onAnother: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const [chat, setChat] = useState(false);
  const [problem, setProblem] = useState<SendProblem | null>(null);
  const problemText = useSendProblemText();
  const go = (path: string) => (): void => onNavigate(withCelebration(path, celebrationId));
  const next = !published ? "publish" : guest.hasPhone ? "whatsapp" : "detail";
  const primary = {
    publish: <ActionButton icon="arrow" label={t("guests.form.firstPublish")} onPress={go(HOST_ROUTES.publish)} testID="first-guest-publish" />,
    whatsapp: <ActionButton icon="share" label={t("guests.form.firstWhatsapp")} accessibilityLabel={t("guests.form.firstWhatsappFor", { name: guest.name })} onPress={() => { setProblem(null); setChat(true); }} testID="first-guest-whatsapp" />,
    detail: <ActionButton icon="arrow" label={t("guests.form.firstDetail")} onPress={go(guestDetailPath(guest.id))} testID="first-guest-detail" />
  }[next];
  return (
    <View style={{ gap: spacing[4], maxWidth: 720 }} testID="first-guest">
      <Enter from="down"><Celebrate title={t("guests.form.firstTitle")} body={t(`guests.form.firstBody.${next}`, { name: guest.name })}>
        <CenteredActions>
          {primary}
          <ActionButton icon="plus" variant="secondary" label={t("guests.form.firstAnother")} onPress={onAnother} testID="first-guest-another" />
        </CenteredActions>
      </Celebrate></Enter>
      <View style={{ alignSelf: "center" }}><TextAction label={t("guests.form.firstAction")} onPress={go(HOST_ROUTES.guests)} testID="first-guest-list" /></View>
      {problem ? <Notice kind="error"><Text accessibilityRole="alert" style={styles.body} testID="first-guest-problem">{problemText(problem)}</Text></Notice> : null}
      <SuccessNote message={t("guests.form.saved", { name: guest.name })} />
      {chat ? <GuestWhatsappPicker celebrationId={celebrationId} guest={{ guestId: guest.id, name: guest.name, locale: guest.locale }} messageCase="HOST_INVITATION" visible onClose={() => setChat(false)} onProblem={setProblem} /> : null}
    </View>
  );
}

export function GuestFormScreen(props: ScreenProps & { readonly groupId?: string }): ReactNode {
  const t = useT();
  const back = useGuestsBack(props.celebrationId, props.onNavigate);
  return <CelebrationScreen {...props} back={back} current="guests" title={t("guests.form.title")} intro={t("guests.form.intro")}>{({ celebration }) => <Form celebrationId={celebration.id} published={celebration.status === "PUBLISHED"} onNavigate={props.onNavigate} groupId={props.groupId} />}</CelebrationScreen>;
}
