import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Image, Text, View, type TextInput } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { useAllGiftIdeas, useUploadMedia, type Celebration } from "@rsvp/query-hooks";
import { MediaPermissionError } from "../../platform/media-file";
import { pickMedia } from "../../platform/pick-media";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { ActionButton, Field, FilterSelect, useStyles } from "../ui";
import { GroupSwitch, QuantityStepper } from "./gift-options";
import { CATEGORY_MAX, NOTE_MAX, TITLE_MAX } from "./money";
import { NO_KIND, OTHER_KIND, type OwnGiftDraft, type OwnGiftProblems } from "./own-gift";

const PHOTO = 72;

type OwnGiftField = keyof OwnGiftProblems;
export type OwnGiftFields = Readonly<Record<OwnGiftField, RefObject<TextInput | null>>>;
/** Top to bottom, as they are drawn: the first one that is wrong is where the host is taken. */
const FIELD_ORDER: readonly OwnGiftField[] = ["title", "url", "price", "category", "note"];
/** The fields of the form, and the way to the first one that is wrong (a folded one is not there to go to). */
export function useOwnGiftFields(): { readonly fields: OwnGiftFields; readonly focusFirst: (problems: OwnGiftProblems) => void } {
  const title = useRef<TextInput>(null), url = useRef<TextInput>(null), price = useRef<TextInput>(null), category = useRef<TextInput>(null), note = useRef<TextInput>(null);
  return useMemo(() => {
    const fields = { title, url, price, category, note };
    return { fields, focusFirst: (problems) => { const wrong = FIELD_ORDER.find((field) => problems[field]); if (wrong) fields[wrong].current?.focus(); } };
  }, []);
}

/** «Bs» is how the host reads bolivianos; every other currency goes by its code. */
const currencyLabel = (currency: string): string => (currency === "BOB" ? "Bs" : currency);

/** What is wrong with the first field, in words: said next to «Guardar», which is always in sight. */
export function useOwnGiftProblem(problems: OwnGiftProblems, currency: string): string | null {
  const t = useT();
  const wrong = FIELD_ORDER.map((field) => problems[field]).find(Boolean);
  return wrong ? t(`gifts.host.free.own.${wrong}`, { max: { nameTooLong: TITLE_MAX, categoryTooLong: CATEGORY_MAX, noteTooLong: NOTE_MAX }[wrong as string] ?? 0, currency: currencyLabel(currency) }) : null;
}

/** The name, the only field a gift needs. */
export function OwnGiftName({ draft, problems, onChange, onSubmit, disabled = false, editing = false, fields }: { readonly fields: OwnGiftFields; readonly draft: OwnGiftDraft; readonly problems: OwnGiftProblems; readonly onChange: (next: OwnGiftDraft) => void; readonly onSubmit: () => void; readonly disabled?: boolean; /** Editing a gift that already has a name. */ readonly editing?: boolean }): ReactNode {
  const t = useT();
  return <Field inputRef={fields.title} label={t(editing ? "gifts.host.free.item.name" : "gifts.host.free.own.name")} {...(editing ? {} : { help: t("gifts.host.free.own.nameHelp") })} value={draft.title} onChange={(title) => onChange({ ...draft, title })} onSubmit={onSubmit} editable={!disabled} {...(problems.title ? { error: t(`gifts.host.free.own.${problems.title}`, { max: TITLE_MAX }) } : {})} testID="own-name" />;
}

/** The photo goes up as soon as it is chosen (a file of the celebration, never an address of another site), so saving never waits for it unless it is still on its way. */
function PhotoField({ celebrationId, assetId, url, onChange, onBusy, disabled }: { readonly celebrationId: string; readonly assetId: string | null; readonly url: string | undefined; readonly onChange: (assetId: string | null) => void; readonly onBusy: (busy: boolean) => void; readonly disabled: boolean }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const upload = useUploadMedia(client, celebrationId);
  const [preview, setPreview] = useState<{ readonly uri: string; readonly assetId: string | null } | null>(null);
  const [problem, setProblem] = useState<"photoFailed" | "photoDenied" | null>(null);
  // A picture drawn from a file of the browser holds memory until its address is released.
  const drawn = useRef<string | null>(null);
  const release = (): void => { if (drawn.current) URL.revokeObjectURL(drawn.current); drawn.current = null; };
  useEffect(() => release, []);
  const pick = async (): Promise<void> => {
    setProblem(null);
    try {
      const photo = (await pickMedia("image"))[0];
      if (!photo) return;
      onBusy(true);
      release();
      const uri = photo.previewUri ?? (drawn.current = URL.createObjectURL(photo.file));
      setPreview({ uri, assetId: null });
      const asset = await upload.mutateAsync({ file: photo.file, filename: photo.name, contentType: photo.type, size: photo.size, purpose: "element", onProgress: () => undefined });
      setPreview({ uri, assetId: asset.id });
      onChange(asset.id);
    } catch (error) {
      setPreview(null);
      setProblem(error instanceof MediaPermissionError ? "photoDenied" : "photoFailed");
    } finally { onBusy(false); }
  };
  const shown = upload.isPending || (preview && preview.assetId === assetId) ? preview?.uri : assetId ? url : undefined;
  return (
    <View style={{ gap: spacing[2] }}>
      <Text style={styles.label}>{t("gifts.host.free.own.photo")}</Text>
      <View style={styles.row}>
        {shown ? <Image source={{ uri: shown }} accessibilityRole="image" accessibilityLabel={t("gifts.host.free.own.photoAlt")} resizeMode="cover" style={{ width: PHOTO, height: PHOTO, borderRadius: radius.md }} testID="own-photo" /> : null}
        <ActionButton icon="upload" variant="secondary" label={t(assetId ? "gifts.host.free.own.photoChange" : "gifts.host.free.own.photoPick")} busy={upload.isPending} disabled={disabled} onPress={() => { void pick(); }} testID="own-photo-pick" />
        {assetId ? <ActionButton icon="close" variant="secondary" label={t("gifts.host.free.own.photoRemove")} disabled={disabled || upload.isPending} onPress={() => { setPreview(null); release(); onChange(null); }} testID="own-photo-remove" /> : null}
      </View>
      <Text role="status" accessibilityLiveRegion="polite" style={styles.muted}>{upload.isPending ? t("gifts.host.free.own.photoUploading") : assetId ? t("gifts.host.free.own.photoReady") : ""}</Text>
      {problem ? <Text role="alert" accessibilityRole="alert" style={styles.body} testID="own-photo-error">{t(`gifts.host.free.own.${problem}`)}</Text> : null}
    </View>
  );
}

/** Everything else about a gift of the host's own, all optional. */
export function OwnGiftDetails({ celebration, currency = celebration.currency, draft, problems, photoUrl, minQuantity = 1, groupInUse = false, onChange, onPhotoBusy, disabled = false, fields }: {
  readonly celebration: Celebration; /** Of the price: the gift's own when it already has one. */ readonly currency?: string; readonly draft: OwnGiftDraft; readonly problems: OwnGiftProblems; readonly photoUrl?: string | undefined; readonly minQuantity?: number; readonly groupInUse?: boolean;
  readonly onChange: (update: (current: OwnGiftDraft) => OwnGiftDraft) => void; readonly onPhotoBusy: (busy: boolean) => void; readonly disabled?: boolean; readonly fields: OwnGiftFields;
}): ReactNode {
  const styles = useStyles();
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  // The ideas give the gift a type in one tap, whether or not a partner sells it; whatever is not there is written in the host's words.
  // One that the administrator deactivated is only listed for the gift that already has it, with its name.
  const ideas = useAllGiftIdeas(client, locale);
  const kinds = (ideas.data ?? []).filter((idea) => idea.active !== false || idea.code === draft.kind).map((idea) => ({ value: idea.code, label: idea.name }));
  const known = draft.kind === NO_KIND || draft.kind === OTHER_KIND || kinds.some((kind) => kind.value === draft.kind);
  const set = <K extends keyof OwnGiftDraft>(key: K) => (value: OwnGiftDraft[K]): void => onChange((current) => ({ ...current, [key]: value }));
  return (
    <View style={{ gap: spacing[5] }} testID="own-details">
      <Field inputRef={fields.url} label={t("gifts.host.free.own.url")} value={draft.url} onChange={set("url")} keyboardType="url" editable={!disabled} {...(problems.url ? { error: t(`gifts.host.free.own.${problems.url}`) } : {})} testID="own-url" />
      <Field inputRef={fields.price} label={t("gifts.host.free.own.price", { currency: currencyLabel(currency) })} help={t("gifts.host.free.own.priceHelp")} value={draft.price} onChange={set("price")} keyboardType="decimal-pad" editable={!disabled} {...(problems.price ? { error: t(`gifts.host.free.own.${problems.price}`, { currency: currencyLabel(currency) }) } : {})} testID="own-price" />
      <PhotoField celebrationId={celebration.id} assetId={draft.photoAssetId} url={photoUrl} onChange={set("photoAssetId")} onBusy={onPhotoBusy} disabled={disabled} />
      <QuantityStepper value={draft.quantity} min={minQuantity} onChange={set("quantity")} disabled={disabled} />
      <GroupSwitch value={draft.group} inUse={groupInUse} onChange={set("group")} disabled={disabled} />
      <View style={{ gap: spacing[2], alignItems: "flex-start" }}>
        <Text style={styles.label}>{t("gifts.host.free.own.kind")}</Text>
        <FilterSelect label={t("gifts.host.free.own.kind")} value={draft.kind} onChange={set("kind")} testID="own-kind" compactOnDesktop sheetTitle
          // Never a dead end: whatever is looked for and is not there becomes the host's own words.
          onPickPinned={(kind, words) => onChange((current) => ({ ...current, kind, category: [...words].slice(0, CATEGORY_MAX).join("") }))}
          options={[{ value: NO_KIND, label: t("gifts.host.free.own.kindNone") }, ...(known ? [] : [{ value: draft.kind, label: draft.kind }]), ...kinds, { value: OTHER_KIND, label: t("gifts.host.free.own.kindOther"), pinned: true }]} />
      </View>
      {draft.kind === OTHER_KIND ? <Field inputRef={fields.category} label={t("gifts.host.free.own.category")} value={draft.category} onChange={set("category")} editable={!disabled} {...(problems.category ? { error: t(`gifts.host.free.own.${problems.category}`, { max: CATEGORY_MAX }) } : {})} testID="own-category" /> : null}
      <Field inputRef={fields.note} label={t("gifts.host.free.own.note")} help={t("gifts.host.free.own.noteHelp")} value={draft.note} onChange={set("note")} multiline editable={!disabled} {...(problems.note ? { error: t(`gifts.host.free.own.${problems.note}`, { max: NOTE_MAX }) } : {})} testID="own-note" />
    </View>
  );
}
