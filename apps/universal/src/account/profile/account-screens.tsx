import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { fieldErrorsOf, passwordChangeSchema, passwordConfirmationError, passwordRuleOf, validate } from "@rsvp/auth";
import { spacing } from "@rsvp/design-tokens";
import { formatCelebrationDate } from "@rsvp/i18n";
import { PROFILE_NAME_MAX, useDeleteAccount, useMe, useRevokeTrustedDevice, useTrustedDevices, useUpdateMe, type Me, type ProfilePatch, type TrustedDevice } from "@rsvp/query-hooks";
import { useAuth } from "../../auth/auth-context";
import { Illustration, NavIcon, useColors } from "@rsvp/ui";
import { AuthField, NewPasswordFields } from "../../auth/auth-ui";
import { deviceTokens } from "../../platform/device-tokens";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { CountryCityField, placeCity, placeDraft, type PlaceDraft } from "../../platform/country-city-field";
import { PhoneField } from "../../platform/phone-field";
import { isValidPhone, normalizePhone } from "@rsvp/forms";
import { ActionButton, ConfirmDialog, ErrorNotice, Field, Loading, Notice, Screen, ScreenActions, Section, useStyles } from "../../host/ui";
import type { AccountArea } from "./area";

/**
 * M3 · The account screens behind the Profile rows (identity.openapi.json): personal details (PATCH /users/me), password
 * (POST /auth/password, which answers a new session), trusted devices (GET/DELETE /auth/devices) and account deletion
 * (DELETE /users/me with the password, D-5). They light the Profile tab and lead back to it.
 * U1 · Shared by every signed-in role: `area` says which menu frames them and where the Profile is (see `AccountArea`).
 */

const STATUS_INVALID = 422;
const STATUS_CONFLICT = 409;
const CITY_MAX = 80;

export interface AccountScreenProps { readonly area: AccountArea; readonly onNavigate: (href: string) => void }

function AccountFrame({ title, intro, area, onNavigate, children }: AccountScreenProps & { readonly title: string; readonly intro: string; readonly children: ReactNode }): ReactNode {
  const t = useT();
  return (
    <Screen title={title} intro={intro} nav={area.nav} current={area.current} onNavigate={onNavigate}
      back={{ label: t("host.profile.title"), accessibilityLabel: t("host.profile.back"), onPress: () => onNavigate(area.routes.profile), testID: "profile-back" }}>
      {children}
    </Screen>
  );
}

const clean = (value: string): string | null => (value.trim() ? value.trim() : null);
/** Separators people type in a phone number; Identity strips them too. */
const compactPhone = (value: string): string => value.replace(/[\s().-]/g, "");

/**
 * Only the keys that changed, so a save never rewrites what the person did not touch. The saved phone is compared in the form the
 * phone field shows it (V1: an older `71234567` is shown as +591 71234567), so opening and saving never rewrites it either.
 */
export function profilePatch(me: Pick<Me, "profile">, draft: { readonly givenName: string; readonly familyName: string; readonly phone: string; readonly city: string; readonly country?: string }): ProfilePatch {
  const next = { givenName: clean(draft.givenName), familyName: clean(draft.familyName), phone: clean(compactPhone(draft.phone)), city: clean(draft.city), ...(draft.country ? { country: draft.country.toUpperCase() } : {}) };
  const saved = { ...me.profile, phone: me.profile.phone ? normalizePhone(me.profile.phone) : null };
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => (saved[key as keyof typeof next] ?? null) !== value)) as ProfilePatch;
}

function DetailsForm({ me }: { readonly me: Me }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const update = useUpdateMe(useApiClient());
  const [draft, setDraft] = useState({ givenName: me.profile.givenName ?? "", familyName: me.profile.familyName ?? "", phone: normalizePhone(me.profile.phone) });
  const [place, setPlace] = useState<PlaceDraft>(() => placeDraft(me.profile.country, me.profile.city));
  const city = placeCity(place);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<"saved" | "unchanged" | null>(null);
  const inFlight = useRef(false);
  // V2: editing a field hides its message; the phone is checked again on leaving it, every field on saving.
  const set = (key: keyof typeof draft) => (value: string): void => { setDraft((current) => ({ ...current, [key]: value })); setErrors((current) => (current[key] ? Object.fromEntries(Object.entries(current).filter(([field]) => field !== key)) : current)); setMessage(null); };
  const phoneProblem = (phone: string): string | null => (phone && !isValidPhone(phone) ? t("host.profile.details.invalidPhone") : null);
  const checkPhone = (): void => { const problem = phoneProblem(draft.phone); if (problem) setErrors((current) => ({ ...current, phone: problem })); };
  const save = (): void => {
    if (inFlight.current) return;
    const found: Record<string, string> = {};
    for (const key of ["givenName", "familyName"] as const) if (draft[key].trim().length > PROFILE_NAME_MAX) found[key] = t("host.profile.details.tooLong", { max: PROFILE_NAME_MAX });
    if (city.trim().length > CITY_MAX) found["city"] = t("host.profile.details.tooLong", { max: CITY_MAX });
    const phone = phoneProblem(draft.phone);
    if (phone) found["phone"] = phone;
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
        <PhoneField label={t("host.profile.details.phone")} help={t("host.profile.details.phoneHelp")} value={draft.phone} onChange={set("phone")} onBlur={checkPhone} error={errors["phone"]} own testID="details-phone" />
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

export function AccountDetailsScreen(props: AccountScreenProps): ReactNode {
  const t = useT();
  const me = useMe(useApiClient());
  return (
    <AccountFrame {...props} title={t("host.profile.details.title")} intro={t(props.area.copy?.detailsIntro ?? "host.profile.details.intro")}>
      {me.isPending ? <Loading kind="form" /> : null}
      {me.isError ? <><ErrorNotice error={me.error} /><View style={{ alignSelf: "flex-start" }}><ActionButton icon="refresh" variant="secondary" label={t("common.retry")} onPress={() => { void me.refetch(); }} testID="details-retry" /></View></> : null}
      {me.data ? <DetailsForm key={me.data.updatedAt} me={me.data} /> : null}
    </AccountFrame>
  );
}

export function AccountPasswordScreen(props: AccountScreenProps): ReactNode {
  const t = useT();
  const styles = useStyles();
  const auth = useAuth();
  const me = useMe(useApiClient());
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
    const mismatch = found["newPassword"] ? null : passwordConfirmationError(next, repeat);
    if (mismatch) found["repeat"] = t(`auth.validation.${mismatch}`);
    setErrors(found);
    if (Object.keys(found).length) return;
    inFlight.current = true; setBusy(true);
    try {
      await auth.changePassword({ currentPassword: current, newPassword: next }, me.data?.email);
      setCurrent(""); setNext(""); setRepeat(""); setDone(true);
    } catch (error) {
      const rule = error instanceof ApiError && error.status === STATUS_INVALID ? passwordRuleOf(error, next) : null;
      if (error instanceof ApiError && error.status === STATUS_INVALID && "currentPassword" in fieldErrorsOf(error)) setErrors({ currentPassword: t("host.profile.password.wrongCurrent") });
      else if (rule) setErrors({ newPassword: t(`auth.validation.${rule}`) });
      else setFailure(error);
    } finally { inFlight.current = false; setBusy(false); }
  };
  return (
    <AccountFrame {...props} title={t("host.profile.password.title")} intro={t("host.profile.password.intro")}>
      <View style={[styles.card, { maxWidth: 720 }]}>
        <AuthField label={t("host.profile.password.current")} value={current} onChange={setCurrent} error={errors["currentPassword"]} secret autoComplete="current-password" textContentType="password" editable={!busy} testID="password-current" />
        <NewPasswordFields password={next} confirmation={repeat} onPassword={setNext} onConfirmation={setRepeat} errors={{ password: errors["newPassword"], confirmation: errors["repeat"] }}
          labels={{ password: t("host.profile.password.next"), confirmation: t("host.profile.password.confirm") }} editable={!busy} onSubmit={() => { void submit(); }} testID="password-new" />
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

/** A browser reads as a computer, the app (or a phone/tablet name) as a phone: only the drawing, the name says the rest. */
function deviceIcon(label: string | null): "device" | "laptop" {
  return label && /app DOne|iPhone|iPad|Android|Pixel|Galaxy|Phone/i.test(label) ? "device" : "laptop";
}

function DeviceRow({ device, onRemove, busy, last }: { readonly device: TrustedDevice; readonly onRemove: () => void; readonly busy: boolean; readonly last: boolean }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const locale = useLocale();
  // On purpose the device's zone, not a celebration's: these are account data, the «celebration zone» rule does not apply here.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const name = device.label?.trim() || t("host.profile.devices.unnamed");
  const lastUsed = t("host.profile.devices.lastUsed", { date: formatCelebrationDate(device.lastUsedAt, { locale, timeZone: zone }) });
  return (
    <View role="listitem" testID={`trusted-${device.id}`} accessibilityLabel={[name, device.current ? t("host.profile.devices.current") : null, lastUsed].filter(Boolean).join(". ")}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing[3], paddingVertical: spacing[3], paddingLeft: spacing[4], paddingRight: spacing[1], minHeight: 64, borderBottomWidth: last ? 0 : 1, borderBottomColor: palette.border }}>
      <View aria-hidden style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: palette.surfaceMuted }}>
        <NavIcon name={deviceIcon(device.label)} size={22} color={palette.text} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing[2], rowGap: 2 }}>
          <Text style={styles.itemTitle} numberOfLines={2}>{name}</Text>
          {device.current ? <View style={{ borderRadius: 999, paddingHorizontal: spacing[2], paddingVertical: 2, backgroundColor: palette.successBg }}><Text style={[styles.label, { color: palette.text, fontSize: 12 }]} testID={`trusted-current-${device.id}`}>{t("host.profile.devices.current")}</Text></View> : null}
        </View>
        <Text style={styles.muted}>{lastUsed}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("host.profile.devices.removeLabel", { name })} aria-busy={busy} disabled={busy} onPress={onRemove} testID={`trusted-remove-${device.id}`}
        style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, opacity: busy ? 0.5 : 1 }}>
        <NavIcon name="trash" size={20} color={palette.danger} />
      </Pressable>
    </View>
  );
}

/** Native: the token this phone keeps for the signed-in address, so the list can mark «Este dispositivo». Web: always null (the cookie does it). */
function useOwnDeviceToken(email: string | undefined): { readonly ready: boolean; readonly token: string | null } {
  const [state, setState] = useState<{ readonly email: string | undefined; readonly token: string | null } | null>(null);
  useEffect(() => {
    if (!email) return undefined;
    let alive = true;
    deviceTokens.get(email).then((token) => { if (alive) setState({ email, token }); }, () => { if (alive) setState({ email, token: null }); });
    return () => { alive = false; };
  }, [email]);
  return state && state.email === email ? { ready: true, token: state.token } : { ready: false, token: null };
}

/**
 * E7 · Trusted devices. A sub-screen with the standard way back at the top left; each device reads by its name («iPhone · app DOne»,
 * «Chrome · Windows»), «Este dispositivo» first and marked, the last use, and a trash button that asks before removing. The empty state
 * says how a device gets here. The app sends its own device token so the list can tell which row is this phone.
 */
export function AccountDevicesScreen(props: AccountScreenProps): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const me = useMe(client);
  const own = useOwnDeviceToken(me.data?.email);
  // The list waits for the account (and, on native, for the keychain) only so the first answer can already mark this device; if the account
  // does not load, the list is still asked for without the token.
  const devices = useTrustedDevices(client, { enabled: own.ready || me.isError, deviceToken: own.token });
  // The token is not part of the cache key (it is a secret): when it changes (a new sign-in rotated it), ask again so «Este dispositivo» stays right.
  const lastToken = useRef(own.token);
  useEffect(() => { if (lastToken.current !== own.token) { lastToken.current = own.token; if (devices.isFetched) void devices.refetch(); } }, [own.token, devices]);
  const revoke = useRevokeTrustedDevice(client);
  const [confirmAll, setConfirmAll] = useState(false);
  const [asking, setAsking] = useState<TrustedDevice | null>(null);
  const [notice, setNotice] = useState<"removed" | "removedAll" | null>(null);
  const items = [...(devices.data?.items ?? [])].sort((a, b) => Number(b.current) - Number(a.current) || b.lastUsedAt.localeCompare(a.lastUsedAt));
  const remove = (id: string | "all"): void => {
    if (revoke.isPending) return;
    setNotice(null);
    revoke.mutate(id, { onSuccess: () => { setConfirmAll(false); setAsking(null); setNotice(id === "all" ? "removedAll" : "removed"); } });
  };
  const askingName = asking ? asking.label?.trim() || t("host.profile.devices.unnamed") : "";
  const loading = !devices.isFetched && !devices.isError;
  return (
    <AccountFrame {...props} title={t("host.profile.devices.title")} intro={t("host.profile.devices.intro")}>
      {loading ? <Loading kind="list" /> : null}
      {devices.isError ? <><ErrorNotice error={devices.error} /><View style={{ alignSelf: "flex-start" }}><ActionButton icon="refresh" variant="secondary" label={t("common.retry")} onPress={() => { void devices.refetch(); }} testID="devices-retry" /></View></> : null}
      {notice ? <Notice kind="success">{t(`host.profile.devices.${notice}`)}</Notice> : null}
      {revoke.isError ? <ErrorNotice error={revoke.error} /> : null}
      {devices.isSuccess && !items.length ? (
        <View style={[styles.card, { alignItems: "center", maxWidth: 720 }]} testID="devices-empty">
          <Illustration name="verified" tone="auto" size="md" />
          <Text accessibilityRole="header" aria-level={2} style={[styles.itemTitle, { textAlign: "center" }]}>{t("host.profile.devices.emptyTitle")}</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>{t("host.profile.devices.emptyBody")}</Text>
        </View>
      ) : null}
      {items.length && !items.some((device) => device.current) ? <Notice kind="info">{t("host.profile.devices.thisNotRemembered")}</Notice> : null}
      {items.length ? (
        <View role="list" aria-label={t("host.profile.devices.listLabel")} style={{ maxWidth: 720, borderWidth: 1, borderColor: palette.border, borderRadius: 16, backgroundColor: palette.surface, overflow: "hidden" }}>
          {items.map((device, index) => <DeviceRow key={device.id} device={device} last={index === items.length - 1} busy={revoke.isPending && revoke.variables === device.id} onRemove={() => setAsking(device)} />)}
        </View>
      ) : null}
      {items.length > 1 ? <View style={{ alignSelf: "flex-start" }}><ActionButton variant="danger" icon="trash" label={t("host.profile.devices.removeAll")} onPress={() => setConfirmAll(true)} testID="devices-remove-all" /></View> : null}
      <ConfirmDialog visible={asking !== null} danger title={t("host.profile.devices.confirmTitle", { name: askingName })} body={asking?.current ? t("host.profile.devices.confirmCurrentBody") : t("host.profile.devices.confirmBody")}
        confirmLabel={t("host.profile.devices.remove")} busy={revoke.isPending && asking !== null && revoke.variables === asking.id} confirmTestID="device-confirm-remove"
        onConfirm={() => { if (asking) remove(asking.id); }} onCancel={() => setAsking(null)} />
      <ConfirmDialog visible={confirmAll} danger title={t("host.profile.devices.confirmAllTitle")} body={t("host.profile.devices.confirmAllBody")} confirmLabel={t("host.profile.devices.removeAll")} busy={revoke.isPending && revoke.variables === "all"}
        confirmTestID="devices-confirm-all" onConfirm={() => remove("all")} onCancel={() => setConfirmAll(false)} />
    </AccountFrame>
  );
}

export function AccountDeleteScreen(props: AccountScreenProps): ReactNode {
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
    <AccountFrame {...props} title={t("host.profile.deleteAccount.title")} intro={t(props.area.copy?.deleteIntro ?? "host.profile.deleteAccount.intro")}>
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
