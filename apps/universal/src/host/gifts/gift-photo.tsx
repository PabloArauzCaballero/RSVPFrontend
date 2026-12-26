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

/**
 * The gift's face: the catalog's photo of a partner product, the host's own one, or a monogram. A photo that fails never leaves a broken image.
 * `known` is what the list already read for this product (AN-4: all of them in one or two requests). Only `null`, a product the catalog no longer
 * offers, asks for its own sheet; without `known` (the page of one gift) it does too.
 */
export function GiftThumbnail({ item, own, known, size = 48 }: { readonly item: Pick<GiftItem, "id" | "title" | "source" | "productListingId" | "photoAssetId">; /** The host's own photo of this gift, if it has one. */ readonly own?: string | undefined; readonly known?: { readonly photo: string | null | undefined }; readonly size?: number }): ReactNode {
  const client = useApiClient();
  const cataloged = item.source === "CATALOGED";
  const alone = cataloged && (!known || known.photo === null);
  const listing = usePublicListing(client, alone ? item.productListingId ?? undefined : undefined);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const catalog = known?.photo ?? (listing.isError ? undefined : listing.data?.imageUrl);
  const url = cataloged ? (catalog && isSafeHttps(catalog) ? catalog : undefined) : own;
  if (!url || url === failedUrl) return <Monogram title={item.title} size={size} />;
  return <Image source={{ uri: url }} onError={() => setFailedUrl(url)} resizeMode="cover" accessible={false} aria-hidden style={{ width: size, height: size, borderRadius: radius.md, flexShrink: 0 }} testID={`gift-thumbnail-${item.id}`} />;
}
