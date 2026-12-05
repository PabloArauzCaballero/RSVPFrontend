import { useEffect, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { spacing } from "@rsvp/design-tokens";
import { useMicrosite, useProviderMedia, useSaveMicrosite, type Microsite, type MicrositeInput, type Provider } from "@rsvp/query-hooks";
import { useApiClient, useT } from "../platform/providers";
import type { MapPoint } from "@rsvp/celebration-theme/model";
import { useColors } from "@rsvp/ui";
import { ActionButton, Field, Notice, TimeInput, ToggleChip, useStyles } from "../host/ui";
import { MapPicker } from "../host/map-picker";
import { PortalErrorNotice as ErrorNotice } from "./errors";
import { PortalScreen, usePortalHeader } from "./frame";
import { useSingleMutation } from "../platform/single-flight";
import { MoreToggle, RowsSkeleton } from "./parts";
import { MicrositePhotos, picturesOf, type Pictures } from "./microsite-photos";
import { PhoneField } from "../platform/phone-field";
import { isValidPhone } from "@rsvp/forms";

const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/;
const PHONE = /^\+?[0-9]{6,15}$/;
/** The catalog's rule, and (V1) a number with its `+` must be a complete E.164 one: the phone field always sends the code. */
const whatsappOk = (text: string): boolean => PHONE.test(text) && (!text.startsWith("+") || isValidPhone(text));
/** The days of the week the catalog stores: 0 = Sunday … 6 = Saturday. The screen shows them as day buttons, never as numbers (V67). */
const WEEK: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
/** V65 · a phone writes «Https://…» with its first capital: the scheme is case-insensitive (RFC 3986), so it is accepted and saved in lower case. */
const HTTPS = /^https:\/\/[^\s]+$/i;
export const normalizeHttps = (text: string): string => text.trim().replace(/^https:\/\//i, "https://");
const CONFLICT = 409;
const MAX_DESCRIPTION = 2000;

interface Form { es: string; en: string; website: string; instagram: string; facebook: string; whatsapp: string; line: string; reference: string; days: readonly number[]; opens: string; closes: string; note: string }
const toForm = (m: Microsite): Form => ({
  es: m.descriptions["es-BO"] ?? "", en: m.descriptions["en-US"] ?? "", website: m.social["website"] ?? "", instagram: m.social["instagram"] ?? "", facebook: m.social["facebook"] ?? "", whatsapp: m.social["whatsapp"] ?? "",
  line: m.address?.line ?? "", reference: m.address?.reference ?? "", days: [...(m.hours.weekly[0]?.weekdays ?? [])].sort((a, b) => a - b), opens: m.hours.weekly[0]?.opens ?? "", closes: m.hours.weekly[0]?.closes ?? "", note: m.hours.note ?? ""
});

/** Validation mirrors MicrositeInput; returns i18n keys by field so the screen shows them next to the field. */
export function validateMicrosite(form: Form): { readonly input: MicrositeInput; readonly errors: Partial<Record<keyof Form, string>> } {
  const errors: Partial<Record<keyof Form, string>> = {};
  const https = (key: "website" | "instagram" | "facebook"): void => { if (form[key].trim() && !HTTPS.test(form[key].trim())) errors[key] = "portal.microsite.invalidUrl"; };
  https("website"); https("instagram"); https("facebook");
  if (form.whatsapp.trim() && !whatsappOk(form.whatsapp.trim())) errors.whatsapp = "portal.microsite.invalidPhone";
  const hasHours = Boolean(form.days.length || form.opens.trim() || form.closes.trim());
  if (hasHours) {
    if (!form.days.length) errors.days = "portal.microsite.invalidDays";
    if (!HOUR.test(form.opens.trim()) || !HOUR.test(form.closes.trim()) || form.opens.trim() >= form.closes.trim()) errors.opens = "portal.microsite.invalidHour";
  }
  const descriptions: Record<string, string> = {};
  if (form.es.trim()) descriptions["es-BO"] = form.es.trim();
  if (form.en.trim()) descriptions["en-US"] = form.en.trim();
  if (form.es.trim().length > MAX_DESCRIPTION) errors.es = "portal.microsite.tooLong";
  if (form.en.trim().length > MAX_DESCRIPTION) errors.en = "portal.microsite.tooLong";
  const social: Record<string, string> = {};
  for (const key of ["website", "instagram", "facebook"] as const) if (form[key].trim()) social[key] = normalizeHttps(form[key]);
  if (form.whatsapp.trim()) social["whatsapp"] = form.whatsapp.trim();
  const input: MicrositeInput = {
    descriptions, social,
    hours: hasHours ? { weekly: [{ weekdays: [...new Set(form.days)].sort((a, b) => a - b), opens: form.opens.trim(), closes: form.closes.trim() }], ...(form.note.trim() ? { note: form.note.trim() } : {}) } : { weekly: [] },
    ...(form.line.trim() ? { address: { line: form.line.trim(), ...(form.reference.trim() ? { reference: form.reference.trim() } : {}) } } : {})
  };
  return { input, errors };
}

/**
 * The PUT replaces the whole document, and this form edits only part of it: the gallery, the weekly hours blocks after the first and
 * the address city/coordinates are carried over from the version loaded so saving the form never erases what it cannot show.
 */
export function mergeMicrosite(input: MicrositeInput, loaded: Microsite, point?: MapPoint | null, pictures: Pictures = picturesOf(loaded), uploaded: ReadonlySet<string> = new Set()): MicrositeInput {
  const rest = loaded.hours.weekly.slice(1);
  const weekly = input.hours?.weekly.length ? [...input.hours.weekly, ...rest] : [];
  // `point` undefined keeps the loaded coordinates; a point replaces them; null removes them (the host took the pin off).
  const { city } = loaded.address ?? {};
  const latitude = point === undefined ? loaded.address?.latitude : point?.lat;
  const longitude = point === undefined ? loaded.address?.longitude : point?.lng;
  return {
    ...input,
    // The pictures are uploaded files named by id (the server derives their address): the draft of the photos section, not typed links.
    // An uploaded photo travels by id only (the server derives its address); only an entry saved before uploads carries its address back unchanged.
    gallery: pictures.gallery.map((entry) => ({ mediaId: entry.mediaId, ...(entry.url && !uploaded.has(entry.mediaId) ? { url: entry.url } : {}), ...(entry.alt && Object.keys(entry.alt).length ? { alt: entry.alt } : {}) })),
    logo: pictures.logo ? { mediaId: pictures.logo.mediaId } : null,
    ...(input.hours ? { hours: { ...input.hours, weekly } } : {}),
    ...(input.address ? { address: { ...input.address, ...(city ? { city } : {}), ...(latitude !== undefined ? { latitude } : {}), ...(longitude !== undefined ? { longitude } : {}) } } : {})
  };
}

/** Fields kept behind "More options": the second language, the other networks, the weekly hours and the reference. The first four are what couples read first. */
const ADVANCED: readonly (keyof Form)[] = ["en", "instagram", "facebook", "reference", "days", "opens", "closes", "note"];
const hasAdvanced = (form: Form): boolean => ADVANCED.some((key) => { const value = form[key]; return typeof value === "string" ? value.trim() !== "" : value.length > 0; });

function Editor({ microsite, providerId, onReload }: { readonly microsite: Microsite; readonly providerId: string; readonly onReload: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const save = useSaveMicrosite(client, providerId);
  const saveOnce = useSingleMutation(save);
  const media = useProviderMedia(client, providerId);
  const [form, setForm] = useState<Form>(() => toForm(microsite));
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [saved, setSaved] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [more, setMore] = useState(() => hasAdvanced(toForm(microsite)));
  /** The exact point of the public address (optional): marked on the map, searched or kept from before. Never a link. */
  const [point, setPoint] = useState<MapPoint | null>(() => (microsite.address?.latitude !== undefined && microsite.address.longitude !== undefined ? { lat: microsite.address.latitude, lng: microsite.address.longitude } : null));
  const [markedFor, setMarkedFor] = useState(() => toForm(microsite).line.trim());
  const [picking, setPicking] = useState(false);
  const [pictures, setPictures] = useState<Pictures>(() => picturesOf(microsite));
  useEffect(() => {
    setForm(toForm(microsite));
    setPictures(picturesOf(microsite));
    setPoint(microsite.address?.latitude !== undefined && microsite.address.longitude !== undefined ? { lat: microsite.address.latitude, lng: microsite.address.longitude } : null);
    setMarkedFor(toForm(microsite).line.trim());
  }, [microsite.version]);
  const set = (patch: Partial<Form>): void => { setForm((current) => ({ ...current, ...patch })); setSaved(false); };
  const weekdayNames = t("portal.agenda.weekday", { returnObjects: true } as never) as unknown as readonly string[];
  const dayName = (day: number): string => (Array.isArray(weekdayNames) ? weekdayNames[day] : undefined) ?? String(day);
  const toggleDay = (day: number): void => set({ days: form.days.includes(day) ? form.days.filter((other) => other !== day) : [...form.days, day].sort((a, b) => a - b) });
  const text = (key: keyof Form): string | undefined => (errors[key] ? t(errors[key] as string) : undefined);
  const submit = (): void => {
    const result = validateMicrosite(form);
    setErrors(result.errors); setConflict(false);
    if (ADVANCED.some((key) => result.errors[key])) setMore(true);
    if (Object.keys(result.errors).length) return;
    saveOnce({ input: mergeMicrosite(result.input, microsite, form.line.trim() ? point : null, pictures, new Set((media.data ?? []).map((item) => item.id))), version: microsite.version }, {
      onSuccess: () => setSaved(true),
      onError: (error) => { if (error instanceof ApiError && error.status === CONFLICT) { setConflict(true); onReload(); } }
    });
  };
  usePortalHeader({ label: save.isPending ? t("portal.microsite.saving") : t("portal.microsite.save"), busy: save.isPending, disabled: save.isPending, onPress: submit, testID: "microsite-save" });
  return (
    <View style={{ gap: spacing[4] }}>
      {/* A20: a rejected microsite is unpublished; the owner sees why and that it stays hidden until a newer version is approved. */}
      {microsite.moderation?.status === "REJECTED" && microsite.moderation.reason ? <View testID="microsite-moderation-rejected"><Notice kind="error">{t("portal.microsite.moderationRejected", { reason: microsite.moderation.reason })}</Notice></View>
        : microsite.moderation && !microsite.moderation.published ? <View testID="microsite-moderation-held"><Notice>{t("portal.microsite.moderationHeld")}</Notice></View> : null}
      <View style={{ gap: spacing[3] }}>
        <Field label={t("portal.microsite.descEs")} help={t("portal.microsite.descHelp")} multiline value={form.es} onChange={(es) => set({ es })} error={text("es")} testID="microsite-desc-es" />
        <Field label={t("portal.microsite.website")} value={form.website} onChange={(website) => set({ website })} error={text("website")} keyboardType="url" autoCapitalize="none" placeholder={t("portal.microsite.websitePlaceholder")} testID="microsite-website" />
        <PhoneField label={t("portal.microsite.whatsapp")} value={form.whatsapp} onChange={(whatsapp) => set({ whatsapp })} error={text("whatsapp")} own testID="microsite-whatsapp" />
        <Field label={t("portal.microsite.address")} help={t("portal.microsite.addressHelp")} value={form.line} onChange={(line) => set({ line })} testID="microsite-address" />
        {form.line.trim() ? (
          <View style={{ gap: spacing[2], alignItems: "flex-start" }}>
            <ActionButton variant="secondary" icon="pin" label={t(point ? "portal.microsite.pinChange" : "portal.microsite.pinMark")} onPress={() => setPicking(true)} testID="microsite-pin" />
            {point ? <ActionButton variant="secondary" icon="close" label={t("portal.microsite.pinRemove")} onPress={() => { setPoint(null); setSaved(false); }} testID="microsite-pin-remove" /> : null}
            <Notice>{point ? (markedFor !== form.line.trim() ? t("portal.microsite.pinReview") : t("portal.microsite.pinMarked")) : t("portal.microsite.pinNone")}</Notice>
          </View>
        ) : null}
        <MicrositePhotos providerId={providerId} pictures={pictures} onChange={(update) => { setPictures(update); setSaved(false); }} />
        <MoreToggle label={t(more ? "portal.home.less" : "portal.home.more")} onPress={() => setMore((current) => !current)} testID="microsite-more" />
        {more ? (
          <View style={{ gap: spacing[3] }}>
            <Field label={t("portal.microsite.descEn")} multiline value={form.en} onChange={(en) => set({ en })} error={text("en")} testID="microsite-desc-en" />
            <Field label={t("portal.microsite.instagram")} value={form.instagram} onChange={(instagram) => set({ instagram })} error={text("instagram")} keyboardType="url" autoCapitalize="none" placeholder={t("portal.microsite.instagramPlaceholder")} testID="microsite-instagram" />
            <Field label={t("portal.microsite.facebook")} value={form.facebook} onChange={(facebook) => set({ facebook })} error={text("facebook")} keyboardType="url" autoCapitalize="none" placeholder={t("portal.microsite.facebookPlaceholder")} testID="microsite-facebook" />
            <Field label={t("portal.microsite.reference")} value={form.reference} onChange={(reference) => set({ reference })} />
            {/* V67 · the same day buttons as the Agenda: a day is a name to tap, never a number to type. */}
            <View role="group" aria-label={t("portal.microsite.hoursDays")} style={{ gap: spacing[2] }} testID="microsite-days">
              <Text aria-hidden style={styles.label}>{t("portal.microsite.hoursDays")}</Text>
              <View style={styles.row}>{WEEK.map((day) => <ToggleChip key={day} on={form.days.includes(day)} label={dayName(day)} onPress={() => toggleDay(day)} testID={`microsite-day-${day}`} />)}</View>
              {text("days") ? <Text role="alert" style={[styles.muted, { color: palette.danger }]} testID="microsite-days-error">{text("days")}</Text> : null}
            </View>
            <TimeInput label={t("portal.microsite.hoursOpens")} value={form.opens} onChange={(opens) => set({ opens })} {...(text("opens") ? { error: text("opens") as string } : {})} testID="microsite-opens" />
            <TimeInput label={t("portal.microsite.hoursCloses")} value={form.closes} onChange={(closes) => set({ closes })} testID="microsite-closes" />
            <Field label={t("portal.microsite.hoursNote")} value={form.note} onChange={(note) => set({ note })} />
          </View>
        ) : null}
        {Object.keys(errors).length ? <Notice kind="error">{t("portal.microsite.invalid")}</Notice> : null}
        {conflict ? <Notice kind="error">{t("portal.microsite.conflict")}</Notice> : null}
        {save.isError && !conflict ? <ErrorNotice error={save.error} onRetry={submit} /> : null}
        {saved ? <Notice kind="success">{t("portal.microsite.saved")}</Notice> : null}
      </View>
      {picking ? <MapPicker initial={point} query={form.line.trim()} onClose={() => setPicking(false)} onPick={(next) => { setPoint(next); setMarkedFor(form.line.trim()); setSaved(false); setPicking(false); }} /> : null}
    </View>
  );
}

/** D5 · Public profile editor (REQ-F28-02): descriptions per locale, social networks, address and weekly hours; whole-document PUT guarded by If-Match. */
function Microsites({ provider }: { readonly provider: Provider }): ReactNode {
  const client = useApiClient();
  const microsite = useMicrosite(client, provider.id);
  if (microsite.isPending) return <RowsSkeleton count={3} minHeight={96} trailing={false} />;
  if (microsite.isError) return <ErrorNotice error={microsite.error} onRetry={() => { void microsite.refetch(); }} onReload={() => { void microsite.refetch(); }} />;
  return <Editor microsite={microsite.data} providerId={provider.id} onReload={() => { void microsite.refetch(); }} />;
}

export function MicrositeScreen(): ReactNode {
  const t = useT();
  return <PortalScreen title={t("portal.microsite.title")} intro={t("portal.microsite.intro")} current="microsite">{(provider) => <Microsites provider={provider} />}</PortalScreen>;
}
