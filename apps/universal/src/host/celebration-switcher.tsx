import { useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, findNodeHandle, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Celebration } from "@rsvp/query-hooks";
import { radius, spacing, typography } from "@rsvp/design-tokens";
import { fonts, NavIcon, OverlayEnter, overlayAnimation, pressVisual, StatefulPressable, useColors, useReducedMotion } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { asText } from "./content-draft";
import { ActionButton, ErrorNotice, Notice, useStyles } from "./ui";

/** Touch target of the controls here (Apple HIG and WCAG 2.5.8 ask for at least 44). */
const MIN_TOUCH = 44;

export const celebrationName = (celebration: Pick<Celebration, "content">, untitled: string): string => asText(celebration.content["title"]) || untitled;

/** Gives the focus back to the control that opened a dialog once it closed (web: DOM focus; native: the screen reader's cursor). */
function focusBack(ref: { readonly current: View | null }): void {
  setTimeout(() => {
    const node = ref.current;
    if (!node) return;
    if (Platform.OS === "web") { (node as unknown as HTMLElement).focus?.(); return; }
    const handle = findNodeHandle(node);
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
  }, 0);
}

/** One celebration as a radio row: its name, and «La que estás viendo» on the current one. 48 px tall, the whole row is the target. */
function CelebrationOption({ celebration, checked, onPress }: { readonly celebration: Celebration; readonly checked: boolean; readonly onPress: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const reduced = useReducedMotion();
  const name = celebrationName(celebration, t("hostCelebration.untitled"));
  return (
    <StatefulPressable role="radio" aria-checked={checked} accessibilityLabel={name} accessibilityHint={checked ? t("hostCelebration.switcher.current") : undefined} onPress={onPress} testID={`celebration-option-${celebration.id}`}
      style={({ pressed }) => [styles.option, checked && styles.optionSelected, local.option, pressVisual(pressed, reduced)]}>
      <View style={local.optionText}>
        <Text style={styles.itemTitle} numberOfLines={2}>{name}</Text>
        {checked ? <Text style={styles.muted}>{t("hostCelebration.switcher.current")}</Text> : null}
      </View>
      {checked ? <NavIcon name="check" size={20} color={palette.text} /> : null}
    </StatefulPressable>
  );
}

/**
 * The header control that says which celebration the screen shows and switches it (only with two or more: with one there is nothing to choose).
 * A button with the celebration's name; it opens a dialog with the person's celebrations as a radio group. Choosing one opens the SAME
 * section for it (`onChoose`), so the whole frame follows. Escape, «Cerrar» or the scrim close it and the focus returns to the button.
 */
export function CelebrationSwitcher({ current, choices, onChoose, onSeeAll }: { readonly current: Celebration; readonly choices: readonly Celebration[]; readonly onChoose: (celebrationId: string) => void; readonly onSeeAll: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const button = useRef<View>(null);
  const name = celebrationName(current, t("hostCelebration.untitled"));
  const close = (): void => { setOpen(false); focusBack(button); };
  const choose = (id: string): void => {
    setOpen(false);
    if (id === current.id) { focusBack(button); return; }
    onChoose(id);
  };
  return (
    <>
      <StatefulPressable ref={button} role="button" aria-haspopup="dialog" aria-expanded={open} accessibilityLabel={t("hostCelebration.switcher.label", { name })} onPress={() => setOpen(true)} testID="celebration-switcher"
        style={({ pressed }) => [local.trigger, { borderColor: palette.fieldBorder, backgroundColor: palette.surface }, pressVisual(pressed, reduced)]}>
        <NavIcon name="agenda" size={18} color={palette.textMuted} />
        <Text style={[local.triggerText, { color: palette.text }]} numberOfLines={1}>{name}</Text>
        <NavIcon name="chevronDown" size={18} color={palette.textMuted} />
      </StatefulPressable>
      <Modal visible={open} transparent animationType={overlayAnimation("fade")} onRequestClose={close} accessibilityLabel={t("hostCelebration.switcher.title")}>
        <Pressable accessibilityLabel={t("hostCelebration.switcher.close")} style={[styles.overlay, { padding: 0 }]} onPress={close}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={local.overlayContent}>
            <OverlayEnter from="none">
              <Pressable accessibilityViewIsModal role="dialog" aria-modal aria-label={t("hostCelebration.switcher.title")} style={styles.dialog} onPress={(event) => event.stopPropagation()} testID="celebration-switcher-dialog">
                <Text accessibilityRole="header" style={styles.subtitle}>{t("hostCelebration.switcher.title")}</Text>
                <Text style={styles.muted}>{t("hostCelebration.switcher.intro")}</Text>
                <View role="radiogroup" aria-label={t("hostCelebration.switcher.title")} style={local.options}>
                  {choices.map((celebration) => <CelebrationOption key={celebration.id} celebration={celebration} checked={celebration.id === current.id} onPress={() => choose(celebration.id)} />)}
                </View>
                <View style={styles.row}>
                  <ActionButton variant="secondary" icon="agenda" label={t("hostCelebration.switcher.all")} onPress={() => { setOpen(false); onSeeAll(); }} testID="celebration-switcher-all" />
                  <ActionButton variant="secondary" icon="close" label={t("hostCelebration.switcher.close")} onPress={close} testID="celebration-switcher-close" />
                </View>
              </Pressable>
            </OverlayEnter>
          </ScrollView>
        </Pressable>
      </Modal>
    </>
  );
}

/**
 * A host screen opened without a celebration while the person has several and none is remembered: the choice happens HERE, and the
 * person stays in this section (before, «Elegir celebración» sent them to the list and the list sent them to Inicio).
 */
export function CelebrationChooser({ choices, failed, error, onRetry, onChoose, onCreate }: { readonly choices: readonly Celebration[]; readonly failed: boolean; readonly error?: unknown; readonly onRetry: () => void; readonly onChoose: (celebrationId: string) => void; readonly onCreate: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  if (failed) {
    return (
      <View style={{ gap: spacing[2] }} testID="celebration-chooser">
        {error ? <ErrorNotice error={error} /> : <Notice kind="error">{t("hostCelebration.chooser.failed")}</Notice>}
        <ActionButton icon="refresh" variant="secondary" label={t("host.common.retry")} onPress={onRetry} testID="celebration-chooser-retry" />
      </View>
    );
  }
  if (!choices.length) {
    return (
      <View style={styles.card} testID="celebration-chooser">
        <Text style={styles.body}>{t("hostCelebration.chooser.empty")}</Text>
        <ActionButton icon="plus" label={t("hostCelebration.chooser.create")} onPress={onCreate} testID="celebration-chooser-create" />
      </View>
    );
  }
  return (
    <View style={styles.card} testID="celebration-chooser">
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("hostCelebration.chooser.title")}</Text>
      <Text style={styles.muted}>{t("hostCelebration.chooser.body")}</Text>
      <View role="radiogroup" aria-label={t("hostCelebration.chooser.title")} style={local.options}>
        {choices.map((celebration) => <CelebrationOption key={celebration.id} celebration={celebration} checked={false} onPress={() => onChoose(celebration.id)} />)}
      </View>
    </View>
  );
}

const local = StyleSheet.create({
  trigger: { alignSelf: "flex-start", maxWidth: "100%", minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing[2], paddingHorizontal: spacing[3], borderWidth: 1, borderRadius: radius.button },
  triggerText: { flexShrink: 1, fontSize: typography.fontSize.sm, lineHeight: typography.lineHeight.sm, fontWeight: "600", fontFamily: fonts.sans },
  overlayContent: { flexGrow: 1, justifyContent: "center", padding: spacing[4] },
  options: { gap: spacing[2] },
  option: { flexDirection: "row", alignItems: "center", gap: spacing[3] },
  optionText: { flex: 1, gap: spacing[1] }
});
