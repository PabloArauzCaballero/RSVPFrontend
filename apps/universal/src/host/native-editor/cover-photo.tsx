import { useState, type ReactNode } from "react";
import { FlatList, Image, Pressable, Text, View } from "react-native";
import { coverPhotoOf, setCoverPhoto } from "@rsvp/design-editor/core";
import type { MediaChoice, MediaSource } from "@rsvp/design-editor/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import { NavIcon, useColors } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { ActionButton, useStyles } from "../ui";
import type { DesignSession } from "./use-design-session";
import { chosenStyle, SheetGroup, SheetStatus, smallText, useSourceList } from "./parts";

const THUMB = 88;

/**
 * The cover photo: upload one (the same queue and camera as the gallery) or pick one already uploaded by looking at it, and take
 * it off. The same operation as the web editor (`setCoverPhoto`), so the veil the host chose is kept and the scrim keeps text legible.
 */
export function CoverPhoto({ session, media }: { readonly session: DesignSession; readonly media: MediaSource }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const [load, retry] = useSourceList(media);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const current = coverPhotoOf(session.document);
  const pick = (item: MediaChoice): void => session.edit(setCoverPhoto(item.id));
  return (
    <SheetGroup title={t("designEditor.basic.photos.cover")}>
      {load.state === "loading" ? <SheetStatus busy text={t("designEditor.basic.photos.loading")} /> : null}
      {load.state === "error" ? <SheetStatus text={t("designEditor.basic.photos.failed")} retry={retry} retryLabel={t("designEditor.basic.retry")} /> : null}
      {load.state === "ready" && load.items.length === 0 ? <Text style={styles.muted}>{t("designEditor.basic.photos.empty")}</Text> : null}
      {load.state === "ready" && load.items.length > 0 ? (
        <FlatList horizontal data={load.items} keyExtractor={(item) => item.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing[2] }} initialNumToRender={6}
          renderItem={({ item }) => {
            const chosen = current === item.id;
            return (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: chosen }} aria-selected={chosen} accessibilityLabel={chosen ? t("designEditor.native.photos.inUse", { name: item.name }) : t("designEditor.native.photos.use", { name: item.name })}
                onPress={() => pick(item)} testID={`cover-photo-${item.id}`}
                style={[{ width: THUMB + 6, height: THUMB + 6, padding: 2, borderRadius: radius.md, alignItems: "center", justifyContent: "center" }, chosenStyle(chosen, palette)]}>
                {item.thumbUrl ? <Image source={{ uri: item.thumbUrl }} accessibilityIgnoresInvertColors style={{ width: THUMB, height: THUMB, borderRadius: radius.sm }} resizeMode="cover" />
                  : <Text numberOfLines={3} style={[styles.muted, smallText, { textAlign: "center" }]}>{item.name}</Text>}
                {chosen ? <View aria-hidden style={{ position: "absolute", top: 4, right: 4, borderRadius: 12, backgroundColor: palette.surface, padding: 2 }}><NavIcon name="check" size={16} color={palette.text} /></View> : null}
              </Pressable>
            );
          }} />
      ) : null}
      {current !== null ? (
        <View>
          <ActionButton variant="secondary" icon="trash" label={t("designEditor.basic.photos.remove")} onPress={() => session.edit(setCoverPhoto(null))} testID="cover-photo-remove" />
        </View>
      ) : null}
      {media.renderUploader ? (
        <View testID="cover-uploader" style={{ gap: spacing[2] }}>
          {media.renderUploader({ onUploaded: (choice) => { setUploaded(choice.name); retry(); session.edit(setCoverPhoto(choice.id)); } })}
          {uploaded ? <Text role="status" style={[styles.muted, smallText]}>{t("designEditor.basic.photos.uploaded", { name: uploaded })}</Text> : null}
        </View>
      ) : null}
    </SheetGroup>
  );
}
