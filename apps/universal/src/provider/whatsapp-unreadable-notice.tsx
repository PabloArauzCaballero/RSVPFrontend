import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useT } from "../platform/providers";
import { ActionButton, Notice, useStyles } from "../host/ui";

/**
 * W4-8 (provider-catalog 3.20.0) · Whether the stored WhatsApp cannot be read. Only an explicit `false` counts: the catalog leaves the field
 * out when the offer stores no WhatsApp, and a catalog older than 3.20.0 never sends it, so an absent field is never a problem.
 */
export const whatsappNeedsFix = (offer: { readonly whatsappReadable?: boolean | undefined } | undefined): boolean => offer?.whatsappReadable === false;

/** What `whatsappFixable` reads of an offer: the owner's row (`OwnListing`) or its sheet (`ProductSheet`, a superset of `Listing`). */
export interface WhatsappFixSubject {
  readonly whatsappReadable?: boolean | undefined;
  readonly type?: string;
  readonly hiddenReason?: string | null | undefined;
  readonly incompleteReason?: string | undefined;
  readonly completeness?: string | null | undefined;
}

/**
 * W4-8 · THE rule for showing «Revisa tu número de WhatsApp», used by every place that shows it (the row in Ofertas, the service's
 * «Contacto y mensaje», and the product sheet's summary and «Contacto» step): the number cannot be read AND the owner can fix it from
 * the portal, because the warning is only useful when its fix is at hand.
 * - Hidden by the platform (`hiddenReason`, R1 CATEGORY_TYPE_MISMATCH): the portal offers no editor (the provider creates it again), so no.
 * - A product of the own gift catalog without a sheet (`OWN_CATALOG_NO_SHEET`), or a product without completeness (no sheet): PATCH
 *   answers 409 LISTING_NOT_EDITABLE and the portal has no «Contacto» step for it, so no.
 * - Hidden by an administrator (`HIDDEN_BY_ADMIN`, R8b): YES. The owner still edits the sheet (the PATCH is accepted and «HIDDEN_BY_ADMIN
 *   survives the edit», provider-catalog 3.20.0), and showing the product again restores its publication: if the number stayed unreadable,
 *   its WhatsApp button would answer 404 the moment it is back. Fixing it now is the action the owner can take.
 */
export const whatsappFixable = (offer: WhatsappFixSubject | undefined): boolean => {
  if (!offer || !whatsappNeedsFix(offer)) return false;
  if (offer.hiddenReason) return false;
  if (offer.type === "PRODUCT" && (offer.incompleteReason === "OWN_CATALOG_NO_SHEET" || offer.completeness === undefined || offer.completeness === null)) return false;
  return true;
};

/**
 * «Revisa tu número de WhatsApp»: the stored number cannot be read, so the offer's WhatsApp button does not open the chat (`/r` answers 404).
 * It says what happens and how to fix it (type the number again with its country code and save), never the stored value (PF-1). A lasting
 * state of the offer, not the answer to a tap: a named `status` region, never an `alert` that would interrupt on every visit.
 * `onFix` opens the WhatsApp field; without it (the field is already on screen) the notice only points to it.
 */
export function WhatsappUnreadableNotice({ offerTitle, onFix, testID }: { readonly offerTitle?: string; readonly onFix?: () => void; readonly testID: string }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const title = t("providerMessages.unreadable.title");
  return (
    <Notice kind="error" role="status" label={title} testID={testID}>
      <Text style={[styles.body, { fontWeight: "600" }]} accessibilityRole="header" aria-level={3}>{title}</Text>
      <Text style={styles.body}>{offerTitle ? t("providerMessages.unreadable.bodyOffer", { title: offerTitle }) : t("providerMessages.unreadable.body")}</Text>
      <Text style={styles.body}>{t(onFix ? "providerMessages.unreadable.how" : "providerMessages.unreadable.howHere")}</Text>
      {onFix ? (
        <View style={{ alignSelf: "flex-start" }}>
          <ActionButton variant="secondary" icon="text" label={t("providerMessages.unreadable.fix")}
            accessibilityLabel={offerTitle ? t("providerMessages.unreadable.fixOffer", { title: offerTitle }) : t("providerMessages.unreadable.fix")} onPress={onFix} testID={`${testID}-fix`} />
        </View>
      ) : null}
    </Notice>
  );
}
