import type { ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { MOTION, NavIcon, useColors } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { WhatsappSheet } from "../../platform/whatsapp-fallback";
import { useStyles } from "../ui";

export interface InviteChoice { readonly key: string; readonly icon: string; readonly title: string; readonly hint: string; readonly testID: string; readonly onPress: () => void }

/**
 * What a choice opens is often another sheet. iOS drops a sheet presented while the previous one is still leaving, so there it waits for it;
 * a browser only lets a tap open WhatsApp in the instant of the tap, so there it does not.
 */
export function afterSheet(run: () => void): void {
  if (Platform.OS === "ios") setTimeout(run, MOTION.overlayMs + 100);
  else run();
}

/** AN-1 · every way to invite, behind the one «Invitar» of the list: they took the place of the guests. */
export function InviteSheet({ choices, onClose }: { readonly choices: readonly InviteChoice[]; readonly onClose: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  return (
    <WhatsappSheet visible title={t("guests.invite.title")} closeLabel={t("common.close")} onClose={onClose} testID="invite-sheet">
      <View style={{ gap: spacing[3] }}>
        {choices.map((choice) => (
          <Pressable key={choice.key} accessibilityRole="button" accessibilityLabel={`${choice.title}. ${choice.hint}`} testID={choice.testID} onPress={() => { onClose(); afterSheet(choice.onPress); }}
            style={{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: spacing[4], paddingHorizontal: spacing[4], paddingVertical: spacing[3], borderWidth: 1, borderColor: palette.fieldBorder, borderRadius: radius.md, backgroundColor: palette.surface }}>
            <NavIcon name={choice.icon} size={22} color={palette.text} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Text style={styles.itemTitle}>{choice.title}</Text><Text style={styles.muted}>{choice.hint}</Text></View>
          </Pressable>
        ))}
      </View>
    </WhatsappSheet>
  );
}
