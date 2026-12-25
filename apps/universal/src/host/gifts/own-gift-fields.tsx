import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image, Text, View } from "react-native";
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

/** The name, the only field a gift needs. */
export function OwnGiftName({ draft, problems, onChange, onSubmit, disabled = false, editing = false }: { readonly draft: OwnGiftDraft; readonly problems: OwnGiftProblems; readonly onChange: (next: OwnGiftDraft) => void; readonly onSubmit: () => void; readonly disabled?: boolean; /** Editing a gift that already has a name. */ readonly editing?: boolean }): ReactNode {
  const t = useT();
  return <Field label={t(editing ? "gifts.host.free.item.name" : "gifts.host.free.own.name")} {...(editing ? {} : { help: t("gifts.host.free.own.nameHelp") })} value={draft.title} onChange={(title) => onChange({ ...draft, title })} onSubmit={onSubmit} editable={!disabled} {...(problems.title ? { error: t(`gifts.host.free.own.${problems.title}`, { max: TITLE_MAX }) } : {})} testID="own-name" />;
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
        {shown ? <Image source={{ uri: shown }} accessibilityLabel={t("gifts.host.free.own.photoAlt")} resizeMode="cover" style={{ width: PHOTO, height: PHOTO, borderRadius: radius.md }} testID="own-photo" /> : null}
        <ActionButton icon="upload" variant="secondary" label={t(assetId ? "gifts.host.free.own.photoChange" : "gifts.host.free.own.photoPick")} busy={upload.isPending} disabled={disabled} onPress={() => { void pick(); }} testID="own-photo-pick" />
        {assetId ? <ActionButton icon="close" variant="secondary" label={t("gifts.host.free.own.photoRemove")} disabled={disabled || upload.isPending} onPress={() => { setPreview(null); release(); onChange(null); }} testID="own-photo-remove" /> : null}
      </View>
      <Text role="status" accessibilityLiveRegion="polite" style={styles.muted}>{upload.isPending ? t("gifts.host.free.own.photoUploading") : assetId ? t("gifts.host.free.own.photoReady") : ""}</Text>
      {problem ? <Text role="alert" accessibilityRole="alert" style={styles.body} testID="own-photo-error">{t(`gifts.host.free.own.${problem}`)}</Text> : null}
    </View>
  );
}

/** Everything else about a gift of the host's own, all optional. */
export function OwnGiftDetails({ celebration, draft, problems, photoUrl, minQuantity = 1, groupInUse = false, onChange, onPhotoBusy, disabled = false }: {
  readonly celebration: Celebration; readonly draft: OwnGiftDraft; readonly problems: OwnGiftProblems; readonly photoUrl?: string | undefined; readonly minQuantity?: number; readonly groupInUse?: boolean;
  readonly onChange: (update: (current: OwnGiftDraft) => OwnGiftDraft) => void; readonly onPhotoBusy: (busy: boolean) => void; readonly disabled?: boolean;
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
      <Field label={t("gifts.host.free.own.url")} value={draft.url} onChange={set("url")} keyboardType="url" editable={!disabled} {...(problems.url ? { error: t(`gifts.host.free.own.${problems.url}`) } : {})} testID="own-url" />
      <Field label={t("gifts.host.free.own.price", { currency: celebration.currency === "BOB" ? "Bs" : celebration.currency })} help={t("gifts.host.free.own.priceHelp")} value={draft.price} onChange={set("price")} keyboardType="decimal-pad" editable={!disabled} {...(problems.price ? { error: t(`gifts.host.free.own.${problems.price}`) } : {})} testID="own-price" />
      <PhotoField celebrationId={celebration.id} assetId={draft.photoAssetId} url={photoUrl} onChange={set("photoAssetId")} onBusy={onPhotoBusy} disabled={disabled} />
      <QuantityStepper value={draft.quantity} min={minQuantity} onChange={set("quantity")} disabled={disabled} />
      <GroupSwitch value={draft.group} inUse={groupInUse} onChange={set("group")} disabled={disabled} />
      <View style={{ gap: spacing[2], alignItems: "flex-start" }}>
        <Text style={styles.label}>{t("gifts.host.free.own.kind")}</Text>
        <FilterSelect label={t("gifts.host.free.own.kind")} value={draft.kind} onChange={set("kind")} testID="own-kind" compactOnDesktop sheetTitle
          options={[{ value: NO_KIND, label: t("gifts.host.free.own.kindNone") }, ...(known ? [] : [{ value: draft.kind, label: draft.kind }]), ...kinds, { value: OTHER_KIND, label: t("gifts.host.free.own.kindOther") }]} />
      </View>
      {draft.kind === OTHER_KIND ? <Field label={t("gifts.host.free.own.category")} value={draft.category} onChange={set("category")} editable={!disabled} {...(problems.category ? { error: t(`gifts.host.free.own.${problems.category}`, { max: CATEGORY_MAX }) } : {})} testID="own-category" /> : null}
      <Field label={t("gifts.host.free.own.note")} help={t("gifts.host.free.own.noteHelp")} value={draft.note} onChange={set("note")} multiline editable={!disabled} {...(problems.note ? { error: t(`gifts.host.free.own.${problems.note}`, { max: NOTE_MAX }) } : {})} testID="own-note" />
    </View>
  );
}
