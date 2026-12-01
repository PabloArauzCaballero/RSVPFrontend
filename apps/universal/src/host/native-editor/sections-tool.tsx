import { useRef, type ReactNode } from "react";
import { AccessibilityInfo, Text, View } from "react-native";
import { moveSection, sectionRows, sectionSwitch } from "@rsvp/design-editor/core";
import { spacing } from "@rsvp/design-tokens";
import { NavIcon, SwitchRow, useColors } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { useStyles } from "../ui";
import type { DesignSession } from "./use-design-session";
import { IconButton, SheetGroup, smallText, TOUCH } from "./parts";

/**
 * «Secciones»: each part of the invitation on or off, and its place, with two 44 pt arrows (the same operations as the web
 * panel's). The section that holds the gifts button has no switch: it is always on the invitation (P22).
 */
export function SectionsTool({ session, onFocus }: { readonly session: DesignSession; /** Tells the editor which section changed, so the preview shows it. */ readonly onFocus?: (section: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  // What the host hid by hand inside a section is remembered while it is off, for this editing session (as on the web).
  const toggle = useRef(sectionSwitch());
  const rows = sectionRows(session.document);
  const name = (section: string): string => t(`celebration.sections.${section}`);
  const move = (section: string, by: -1 | 1, index: number): void => {
    session.edit(moveSection(section, by));
    onFocus?.(section);
    AccessibilityInfo.announceForAccessibility(t("designEditor.native.sections.moved", { section: name(section), position: index + by + 1, total: rows.length }));
  };
  return (
    <SheetGroup hint={t("designEditor.native.sections.hint")}>
      {rows.map((row, index) => (
        <View key={row.pageId} testID={`section-row-${row.section}`} style={{ flexDirection: "row", alignItems: "center", gap: spacing[1], borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {row.locked ? (
              <View style={{ minHeight: 56, justifyContent: "center", gap: 2 }} accessible accessibilityLabel={`${name(row.section)}. ${t("designEditor.basic.sections.locked")}. ${t("designEditor.native.sections.giftsLocked")}`}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[2] }}>
                  <Text style={styles.body}>{name(row.section)}</Text>
                  <NavIcon name="lock" size={16} color={palette.textMuted} />
                  <Text style={[styles.muted, smallText]}>{t("designEditor.basic.sections.locked")}</Text>
                </View>
                <Text style={[styles.muted, smallText]}>{t("designEditor.native.sections.giftsLocked")}</Text>
              </View>
            ) : (
              <SwitchRow label={name(row.section)} hint={row.on ? t("designEditor.native.sections.visible") : t("designEditor.native.sections.hidden")} value={row.on}
                onChange={(on) => { session.edit(toggle.current(session.document, row.section, on)); onFocus?.(row.section); }} testID={`section-switch-${row.section}`} />
            )}
          </View>
          <View style={{ flexDirection: "row", minHeight: TOUCH }}>
            <IconButton icon="chevronUp" label={t("designEditor.basic.sections.up", { section: name(row.section) })} disabled={index === 0} onPress={() => move(row.section, -1, index)} testID={`section-up-${row.section}`} />
            <IconButton icon="chevronDown" label={t("designEditor.basic.sections.down", { section: name(row.section) })} disabled={index === rows.length - 1} onPress={() => move(row.section, 1, index)} testID={`section-down-${row.section}`} />
          </View>
        </View>
      ))}
    </SheetGroup>
  );
}
