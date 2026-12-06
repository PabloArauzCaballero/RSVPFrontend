import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useT } from "../platform/providers";
import { ActionButton, Notice, useStyles } from "../host/ui";

/**
 * W4-8 (provider-catalog 3.20.0) · Whether the owner must enter an offer's WhatsApp again. Only an explicit `false` warns: the catalog leaves
 * the field out when the offer stores no WhatsApp, and a catalog older than 3.20.0 never sends it, so an absent field is never a problem.
 */
export const whatsappNeedsFix = (offer: { readonly whatsappReadable?: boolean | undefined } | undefined): boolean => offer?.whatsappReadable === false;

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
