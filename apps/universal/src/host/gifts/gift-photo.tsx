import { useMemo, useState, type ReactNode } from "react";
import { Image, Text, View } from "react-native";
import { radius } from "@rsvp/design-tokens";
import { fonts, useColors } from "@rsvp/ui";
import { useMediaAssets, usePublicListing, type GiftItem } from "@rsvp/query-hooks";
import { useApiClient } from "../../platform/providers";
import { isSafeHttps } from "../../platform/safe-https";

/**
 * The host's own photos of their gifts, by asset id. Read with the session: the public address of a photo only answers once the celebration is published,
 * and the host builds the list before. Nothing is asked for a list without own photos.
 */
export function useOwnGiftPhotos(celebrationId: string, assetIds: readonly (string | null | undefined)[]): ReadonlyMap<string, string> {
  const client = useApiClient();
  const wanted = assetIds.some(Boolean);
  const media = useMediaAssets(client, wanted ? celebrationId : "");
  return useMemo(() => new Map((media.data?.items ?? []).flatMap((asset) => { const url = asset.variants?.medium ?? asset.variants?.full ?? asset.variants?.thumb; return url && !asset.hidden ? [[asset.id, url] as const] : []; })), [media.data]);
}

/** A square monogram: the first letter of the gift on a quiet ground, so every row has a face before it has a photo. */
function Monogram({ title, size }: { readonly title: string; readonly size: number }): ReactNode {
  const palette = useColors();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, flexShrink: 0, borderRadius: radius.md, backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: palette.text, fontSize: size * 0.46, lineHeight: size * 0.56, fontWeight: "500", fontFamily: fonts.display }}>{title.trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

/** The gift's face: the catalog's photo of a partner product, the host's own one, or a monogram. A photo that fails never leaves a broken image. */
export function GiftThumbnail({ item, own, size = 48 }: { readonly item: Pick<GiftItem, "id" | "title" | "source" | "productListingId" | "photoAssetId">; readonly own: ReadonlyMap<string, string>; readonly size?: number }): ReactNode {
  const client = useApiClient();
  const listing = usePublicListing(client, item.source === "CATALOGED" ? item.productListingId ?? undefined : undefined);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const catalog = listing.isError ? undefined : listing.data?.imageUrl;
  const url = item.source === "CATALOGED" ? (catalog && isSafeHttps(catalog) ? catalog : undefined) : item.photoAssetId ? own.get(item.photoAssetId) : undefined;
  if (!url || url === failedUrl) return <Monogram title={item.title} size={size} />;
  return <Image source={{ uri: url }} onError={() => setFailedUrl(url)} resizeMode="cover" accessible={false} aria-hidden style={{ width: size, height: size, borderRadius: radius.md, flexShrink: 0 }} testID={`gift-thumbnail-${item.id}`} />;
}
