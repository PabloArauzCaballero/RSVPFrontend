import { useRef, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { fieldErrorsOf, passwordChangeSchema, validate } from "@rsvp/auth";
import { spacing } from "@rsvp/design-tokens";
import { formatCelebrationDate } from "@rsvp/i18n";
import { PROFILE_NAME_MAX, useDeleteAccount, useMe, useRevokeTrustedDevice, useTrustedDevices, useUpdateMe, type Me, type ProfilePatch, type TrustedDevice } from "@rsvp/query-hooks";
import { fonts, useColors } from "@rsvp/ui";
import { useAuth } from "../../auth/auth-context";
import { AuthField } from "../../auth/auth-ui";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { CountryCityField, placeCity, placeDraft, type PlaceDraft } from "../../platform/country-city-field";
import { HOST_ROUTES, hostNav, withCelebration } from "../routes";
import { ActionButton, ConfirmDialog, ErrorNotice, Field, Loading, Notice, Screen, ScreenActions, Section, useStyles } from "../ui";

/**
 * M3 · The account screens behind the Profile rows (identity.openapi.json): personal details (PATCH /users/me), password
 * (POST /auth/password, which answers a new session), trusted devices (GET/DELETE /auth/devices) and account deletion
 * (DELETE /users/me with the password, D-5). They light the Profile tab and lead back to it.
 */

const STATUS_INVALID = 422;
const STATUS_CONFLICT = 409;
const PHONE = /^\+[1-9][0-9]{6,14}$/;
const CITY_MAX = 80;

interface AccountScreenProps { readonly celebrationId?: string; readonly onNavigate: (href: string) => void }

/** «Back to profile» as a compact control at the top right of the header (a 44 px target, drawn chevron), not an action button in the content. */
function BackLink({ label, accessibilityLabel, onPress }: { readonly label: string; readonly accessibilityLabel: string; readonly onPress: () => void }): ReactNode {
  const palette = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={accessibilityLabel} onPress={onPress} testID="profile-back" style={{ minHeight: 44, minWidth: 44, flexDirection: "row", alignItems: "center", gap: spacing[1], paddingHorizontal: spacing[2] }}>
      <View aria-hidden style={{ width: 8, height: 8, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: palette.text, transform: [{ rotate: "45deg" }], marginLeft: 2 }} />
      <Text style={{ color: palette.text, fontSize: 15, fontWeight: "600", fontFamily: fonts.sans }}>{label}</Text>
    </Pressable>
  );
}

function AccountFrame({ title, intro, celebrationId, onNavigate, children }: AccountScreenProps & { readonly title: string; readonly intro: string; readonly children: ReactNode }): ReactNode {
  const t = useT();
  return (
    <Screen title={title} intro={intro} nav={hostNav(t, celebrationId)} current="profile" onNavigate={onNavigate} menu={<BackLink label={t("host.profile.title")} accessibilityLabel={t("host.profile.back")} onPress={() => onNavigate(withCelebration(HOST_ROUTES.profile, celebrationId))} />}>
      {children}
    </Screen>
  );
}

const clean = (value: string): string | null => (value.trim() ? value.trim() : null);
/** Separators people type in a phone number; Identity strips them too. */
const compactPhone = (value: string): string => value.replace(/[\s().-]/g, "");

/** Only the keys that changed, so a save never rewrites what the person did not touch. */
export function profilePatch(me: Pick<Me, "profile">, draft: { readonly givenName: string; readonly familyName: string; readonly phone: string; readonly city: string; readonly country?: string }): ProfilePatch {
  const next = { givenName: clean(draft.givenName), familyName: clean(draft.familyName), phone: clean(compactPhone(draft.phone)), city: clean(draft.city), ...(draft.country ? { country: draft.country.toUpperCase() } : {}) };
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => (me.profile[key as keyof typeof next] ?? null) !== value)) as ProfilePatch;
}

function DetailsForm({ me }: { readonly me: Me }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const update = useUpdateMe(useApiClient());
  const [draft, setDraft] = useState({ givenName: me.profile.givenName ?? "", familyName: me.profile.familyName ?? "", phone: me.profile.phone ?? "" });
  const [place, setPlace] = useState<PlaceDraft>(() => placeDraft(me.profile.country, me.profile.city));
  const city = placeCity(place);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<"saved" | "unchanged" | null>(null);
  const inFlight = useRef(false);
  const set = (key: keyof typeof draft) => (value: string): void => { setDraft((current) => ({ ...current, [key]: value })); setMessage(null); };
  const save = (): void => {
    if (inFlight.current) return;
    const found: Record<string, string> = {};
    for (const key of ["givenName", "familyName"] as const) if (draft[key].trim().length > PROFILE_NAME_MAX) found[key] = t("host.profile.details.tooLong", { max: PROFILE_NAME_MAX });
    if (city.trim().length > CITY_MAX) found["city"] = t("host.profile.details.tooLong", { max: CITY_MAX });
    if (draft.phone.trim() && !PHONE.test(compactPhone(draft.phone))) found["phone"] = t("host.profile.details.invalidPhone");
    setErrors(found);
    if (Object.keys(found).length) return;
    const patch = profilePatch(me, { ...draft, city, country: place.country });
    if (!Object.keys(patch).length) { setMessage("unchanged"); return; }
    inFlight.current = true;
    update.mutate(patch, {
      onSuccess: () => setMessage("saved"),
      onError: (error) => {
        const fields = fieldErrorsOf(error);
        if (error instanceof ApiError && error.status === STATUS_INVALID && Object.keys(fields).length) setErrors(Object.fromEntries(Object.keys(fields).map((field) => [field, t("host.profile.details.invalid", { field: t(`host.profile.details.${field}`) })])));
      },
      onSettled: () => { inFlight.current = false; }
    });
  };
  return (
    <>
      <Section title={t("host.profile.identityLabel")}>
        <View style={{ gap: spacing[1] }}>
          <Text style={styles.label}>{t("host.profile.details.email")}</Text>
          <Text style={styles.body} testID="details-email">{me.email}</Text>
        </View>
        <Field label={t("host.profile.details.givenName")} value={draft.givenName} onChange={set("givenName")} error={errors["givenName"]} maxLength={PROFILE_NAME_MAX + 20} testID="details-given-name" />
        <Field label={t("host.profile.details.familyName")} value={draft.familyName} onChange={set("familyName")} error={errors["familyName"]} maxLength={PROFILE_NAME_MAX + 20} testID="details-family-name" />
        <Field label={t("host.profile.details.phone")} help={t("host.profile.details.phoneHelp")} keyboardType="phone-pad" value={draft.phone} onChange={set("phone")} error={errors["phone"]} maxLength={32} testID="details-phone" />
        <CountryCityField value={place} onChange={(next) => { setPlace(next); setMessage(null); }} cityError={errors["city"]} countryError={errors["country"]} onSubmit={save} testID="details" />
        {message ? <Notice kind={message === "saved" ? "success" : "info"}>{t(`host.profile.details.${message}`)}</Notice> : null}
        {update.isError && !Object.keys(fieldErrorsOf(update.error)).length ? <ErrorNotice error={update.error} /> : null}
      </Section>
      <ScreenActions label={t("host.profile.details.title")}>
        <ActionButton label={update.isPending ? t("host.profile.details.saving") : t("host.profile.details.save")} busy={update.isPending} onPress={save} testID="details-save" />
      </ScreenActions>
    </>
  );
}

export function ProfileDetailsScreen(props: AccountScreenProps): ReactNode {
  const t = useT();
  const me = useMe(useApiClient());
  return (
    <AccountFrame {...props} title={t("host.profile.details.title")} intro={t("host.profile.details.intro")}>
      {me.isPending ? <Loading kind="form" /> : null}
      {me.isError ? <><ErrorNotice error={me.error} /><View style={{ alignSelf: "flex-start" }}><ActionButton icon="refresh" variant="secondary" label={t("common.retry")} onPress={() => { void me.refetch(); }} testID="details-retry" /></View></> : null}
      {me.data ? <DetailsForm key={me.data.updatedAt} me={me.data} /> : null}
    </AccountFrame>
  );
}

export function ProfilePasswordScreen(props: AccountScreenProps): ReactNode {
  const t = useT();
  const styles = useStyles();
  const auth = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const inFlight = useRef(false);
  const submit = async (): Promise<void> => {
    if (inFlight.current) return;
    setDone(false); setFailure(null);
    const checked = validate(passwordChangeSchema, { currentPassword: current, newPassword: next });
    const found: Record<string, string> = checked.ok ? {} : Object.fromEntries(Object.entries(checked.errors).map(([field, key]) => [field, t(`auth.validation.${key}`)]));
    if (!found["newPassword"] && next !== repeat) found["repeat"] = t("auth.validation.passwordMismatch");
    setErrors(found);
    if (Object.keys(found).length) return;
    inFlight.current = true; setBusy(true);
    try {
      await auth.changePassword({ currentPassword: current, newPassword: next });
      setCurrent(""); setNext(""); setRepeat(""); setDone(true);
    } catch (error) {
      if (error instanceof ApiError && error.status === STATUS_INVALID && "currentPassword" in fieldErrorsOf(error)) setErrors({ currentPassword: t("host.profile.password.wrongCurrent") });
      else setFailure(error);
    } finally { inFlight.current = false; setBusy(false); }
  };
  return (
    <AccountFrame {...props} title={t("host.profile.password.title")} intro={t("host.profile.password.intro")}>
      <View style={[styles.card, { maxWidth: 720 }]}>
        <AuthField label={t("host.profile.password.current")} value={current} onChange={setCurrent} error={errors["currentPassword"]} secret autoComplete="current-password" textContentType="password" editable={!busy} testID="password-current" />
        <AuthField label={t("host.profile.password.next")} value={next} onChange={setNext} error={errors["newPassword"]} hint={t("auth.passwordHint")} secret autoComplete="new-password" textContentType="newPassword" editable={!busy} testID="password-new" />
        <AuthField label={t("host.profile.password.confirm")} value={repeat} onChange={setRepeat} error={errors["repeat"]} secret autoComplete="new-password" textContentType="newPassword" editable={!busy} returnKeyType="go" onSubmitEditing={() => { void submit(); }} testID="password-repeat" />
        {done ? <Notice kind="success">{t("host.profile.password.saved")}</Notice> : null}
        {failure ? <ErrorNotice error={failure} /> : null}
        <Pressable accessibilityRole="link" onPress={() => props.onNavigate("/recuperar")} testID="password-forgot" style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={[styles.body, { textDecorationLine: "underline" }]}>{t("host.profile.password.forgot")}</Text>
        </Pressable>
      </View>
      <ScreenActions label={t("host.profile.password.title")}>
        <ActionButton label={busy ? t("host.profile.password.saving") : t("host.profile.password.save")} busy={busy} onPress={() => { void submit(); }} testID="password-save" />
      </ScreenActions>
    </AccountFrame>
  );
}

function DeviceRow({ device, onRemove, busy }: { readonly device: TrustedDevice; readonly onRemove: () => void; readonly busy: boolean }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale();
  // On purpose the device's zone, not a celebration's: these are account data, the «celebration zone» rule does not apply here.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const name = device.label?.trim() || t("host.profile.devices.unnamed");
  return (
    <View role="listitem" testID={`trusted-${device.id}`} style={[styles.card, { gap: spacing[2], padding: spacing[5] }]}>
      <Text style={styles.itemTitle}>{name}</Text>
      {device.current ? <Text style={styles.label}>{t("host.profile.devices.current")}</Text> : null}
      <Text style={styles.muted}>{t("host.profile.devices.lastUsed", { date: formatCelebrationDate(device.lastUsedAt, { locale, timeZone: zone }) })} · {t("host.profile.devices.expires", { date: formatCelebrationDate(device.expiresAt, { locale, timeZone: zone }) })}</Text>
      <View style={{ alignSelf: "flex-start" }}><ActionButton variant="secondary" icon="trash" label={t("host.profile.devices.remove")} accessibilityLabel={t("host.profile.devices.removeLabel", { name })} busy={busy} onPress={onRemove} testID={`trusted-remove-${device.id}`} /></View>
    </View>
  );
}

export function ProfileDevicesScreen(props: AccountScreenProps): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const devices = useTrustedDevices(client);
  const revoke = useRevokeTrustedDevice(client);
  const [confirmAll, setConfirmAll] = useState(false);
  const [notice, setNotice] = useState<"removed" | "removedAll" | null>(null);
  const items = devices.data?.items ?? [];
  const remove = (id: string | "all"): void => {
    if (revoke.isPending) return;
    setNotice(null);
    revoke.mutate(id, { onSuccess: () => { setConfirmAll(false); setNotice(id === "all" ? "removedAll" : "removed"); } });
  };
  return (
    <AccountFrame {...props} title={t("host.profile.devices.title")} intro={t("host.profile.devices.intro")}>
      {devices.isPending ? <Loading kind="list" /> : null}
      {devices.isError ? <><ErrorNotice error={devices.error} /><View style={{ alignSelf: "flex-start" }}><ActionButton icon="refresh" variant="secondary" label={t("common.retry")} onPress={() => { void devices.refetch(); }} testID="devices-retry" /></View></> : null}
      {notice ? <Notice kind="success">{t(`host.profile.devices.${notice}`)}</Notice> : null}
      {revoke.isError ? <ErrorNotice error={revoke.error} /> : null}
      {devices.isSuccess && !items.length ? <Text style={styles.muted} testID="devices-empty">{t("host.profile.devices.empty")}</Text> : null}
      {items.length ? (
        <View role="list" style={{ gap: spacing[3], maxWidth: 720 }}>
          {items.map((device) => <DeviceRow key={device.id} device={device} busy={revoke.isPending && revoke.variables === device.id} onRemove={() => remove(device.id)} />)}
        </View>
      ) : null}
      {items.length > 1 ? <View style={{ alignSelf: "flex-start" }}><ActionButton variant="danger" icon="trash" label={t("host.profile.devices.removeAll")} onPress={() => setConfirmAll(true)} testID="devices-remove-all" /></View> : null}
      <ConfirmDialog visible={confirmAll} danger title={t("host.profile.devices.confirmAllTitle")} body={t("host.profile.devices.confirmAllBody")} confirmLabel={t("host.profile.devices.removeAll")} busy={revoke.isPending && revoke.variables === "all"}
        confirmTestID="devices-confirm-all" onConfirm={() => remove("all")} onCancel={() => setConfirmAll(false)} />
    </AccountFrame>
  );
}

export function ProfileDeleteScreen(props: AccountScreenProps): ReactNode {
  const t = useT();
  const auth = useAuth();
  const remove = useDeleteAccount(useApiClient());
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const ask = (): void => {
    if (!password) { setError(t("auth.validation.required")); return; }
    setError(null); setAsking(true);
  };
  const confirm = (): void => {
    if (remove.isPending) return;
    remove.mutate({ password }, {
      // Every session already ended on the server: forget this one too (the guard then shows the sign-in).
      onSuccess: () => { setAsking(false); void auth.signOut(); },
      onError: (failure) => {
        setAsking(false);
        if (failure instanceof ApiError && failure.status === STATUS_INVALID) setError(t("host.profile.deleteAccount.wrongPassword"));
        else if (failure instanceof ApiError && failure.status === STATUS_CONFLICT) setError(t("host.profile.deleteAccount.lastAdmin"));
      }
    });
  };
  const handled = remove.error instanceof ApiError && [STATUS_INVALID, STATUS_CONFLICT].includes(remove.error.status);
  return (
    <AccountFrame {...props} title={t("host.profile.deleteAccount.title")} intro={t("host.profile.deleteAccount.intro")}>
      <Section title={t("host.profile.deleteAccount.title")}>
        <AuthField label={t("host.profile.deleteAccount.password")} value={password} onChange={(value) => { setPassword(value); setError(null); }} error={error ?? undefined} secret autoComplete="current-password" textContentType="password" editable={!remove.isPending} testID="delete-password" />
        {remove.isError && !handled ? <ErrorNotice error={remove.error} /> : null}
        <View style={{ alignSelf: "flex-start" }}><ActionButton variant="danger" icon="trash" label={remove.isPending ? t("host.profile.deleteAccount.deleting") : t("host.profile.deleteAccount.confirm")} busy={remove.isPending} onPress={ask} testID="delete-account" /></View>
      </Section>
      <ConfirmDialog visible={asking} danger title={t("host.profile.deleteAccount.dialogTitle")} body={t("host.profile.deleteAccount.dialogBody")} confirmLabel={t("host.profile.deleteAccount.confirm")} busy={remove.isPending}
        confirmTestID="delete-account-confirm" onConfirm={confirm} onCancel={() => setAsking(false)} />
    </AccountFrame>
  );
}
