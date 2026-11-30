import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { design } from "@rsvp/celebration-theme/model";
import { applyFontPair, applyPalettes, FONT_PAIRS, matchingPalette, setBasicColour, setFontFamily, suggestedPalettes } from "@rsvp/design-editor/core";
import { radius, spacing } from "@rsvp/design-tokens";
import { Input, NavIcon, useColors } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import type { MediaSource } from "@rsvp/design-editor/ui";
import { ActionButton, ChoiceGroup, useStyles } from "../ui";
import { CoverPhoto } from "./cover-photo";
import type { DesignSession } from "./use-design-session";
import { useCatalogueFont } from "./catalogue-fonts";
import { chosenStyle, SheetGroup, smallText, TOUCH } from "./parts";

const COLOUR_ROLES = ["accent", "canvas", "text", "surface", "muted"] as const;
const SWATCH_ROLES: readonly design.PaletteRole[] = ["canvas", "accent", "text", "muted", "surface"];
const HEX = /^#[0-9a-fA-F]{6}$/;
const HEADING_CATEGORIES: readonly design.FontCategory[] = ["serif", "script", "sans"];

/** A family's name written in that family (once its file is on the phone), so the host chooses by the letters themselves. */
function FontName({ familyId, size = 17, children }: { readonly familyId: string; readonly size?: number; readonly children: string }): ReactNode {
  const palette = useColors();
  const family = useCatalogueFont(familyId);
  return <Text numberOfLines={1} style={{ color: palette.text, fontSize: size, lineHeight: Math.round(size * 1.35), ...(family ? { fontFamily: family, fontWeight: "normal" } : {}) }}>{children}</Text>;
}

/** One colour of the palette: a swatch and its #RRGGBB code. Only a full, valid code is applied; quick typing is one undo step. */
function ColourRow({ session, scheme, role }: { readonly session: DesignSession; readonly scheme: design.ColourScheme; readonly role: (typeof COLOUR_ROLES)[number] }): ReactNode {
  const t = useT();
  const palette = useColors();
  const value = session.document.tokens.palettes[scheme][role];
  const [draft, setDraft] = useState(value);
  // The error waits until the host leaves the field: a code being typed is not wrong yet.
  const [left, setLeft] = useState(false);
  useEffect(() => { setDraft(value); }, [value]);
  const name = t(`designEditor.basic.role.${role}`);
  const invalid = left && !HEX.test(draft);
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing[3] }}>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: TOUCH, height: TOUCH, marginTop: 22, borderRadius: radius.control, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: HEX.test(draft) ? draft : value }} />
      <View style={{ flex: 1 }}>
        <Input label={name} accessibilityLabel={t("designEditor.native.style.hexLabel", { role: name })} value={draft} autoCapitalize="characters" autoCorrect={false} maxLength={7} testID={`colour-${scheme}-${role}`}
          error={invalid ? t("designEditor.native.style.hexInvalid") : undefined}
          onChangeText={(text: string) => {
            const next = text.startsWith("#") ? text : `#${text}`;
            setDraft(next);
            setLeft(false);
            if (HEX.test(next)) session.edit(setBasicColour(scheme, role, next), `palette:${scheme}:${role}`);
          }}
          onBlur={() => setLeft(true)} />
      </View>
    </View>
  );
}

/** «Estilo»: palettes made for the event, the host's own colours, font pairs and each font, every sample in its real letters. */
export function StyleTool({ session, tags, media }: { readonly session: DesignSession; readonly tags: readonly string[]; readonly media: MediaSource }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const [scheme, setScheme] = useState<design.ColourScheme>("light");
  const [role, setRole] = useState<"heading" | "body">("heading");
  // Each family is a download: the whole list (up to 37) only comes when the host asks for it.
  const [allFonts, setAllFonts] = useState(false);
  const options = suggestedPalettes(tags);
  const current = matchingPalette(session.document, options);
  const { heading, body } = session.document.tokens.typography;
  const roleName = t(role === "heading" ? "designEditor.native.style.heading" : "designEditor.native.style.body");
  const families = design.FONT_FAMILIES.filter((family) => (role === "heading" ? HEADING_CATEGORIES.includes(family.category) : family.category !== "script"));
  return (
    <View style={{ gap: spacing[6] }}>
      <CoverPhoto session={session} media={media} />
      <SheetGroup title={t("designEditor.looks.palettes")} hint={t("designEditor.looks.palettesHint")}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
          {options.map((option) => {
            const name = t(`designEditor.looks.palette.${option.id}`);
            const chosen = current === option.id;
            return (
              <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected: chosen }} aria-selected={chosen} testID={`palette-${option.id}`}
                accessibilityLabel={chosen ? t("designEditor.looks.paletteInUse", { name }) : t("designEditor.looks.paletteUse", { name })}
                onPress={() => session.edit(applyPalettes(option.palettes))}
                style={[{ flexGrow: 1, flexBasis: "45%", minHeight: TOUCH + 12, padding: spacing[2], borderRadius: radius.md, gap: spacing[1] }, chosenStyle(chosen, palette)]}>
                <View aria-hidden style={{ flexDirection: "row", height: 20, borderRadius: radius.sm, overflow: "hidden" }}>{SWATCH_ROLES.map((swatch) => <View key={swatch} style={{ flex: 1, backgroundColor: option.palettes.light[swatch] }} />)}</View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[1] }}>
                  <Text numberOfLines={1} style={[styles.label, { flex: 1 }]}>{name}</Text>
                  {chosen ? <NavIcon name="check" size={16} color={palette.text} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </SheetGroup>

      <SheetGroup title={t("designEditor.native.style.colours")}>
        <ChoiceGroup label={t("designEditor.native.style.scheme")} value={scheme} onChange={setScheme} fill choices={[{ value: "light", label: t("designEditor.basic.schemeLight") }, { value: "dark", label: t("designEditor.basic.schemeDark") }]} />
        {COLOUR_ROLES.map((colour) => <ColourRow key={`${scheme}-${colour}`} session={session} scheme={scheme} role={colour} />)}
      </SheetGroup>

      <SheetGroup title={t("designEditor.looks.fontPairs")}>
        {FONT_PAIRS.map((pair) => {
          const name = t(`designEditor.looks.pair.${pair.id}`);
          const chosen = heading.family === pair.heading && body.family === pair.body;
          const headingName = design.familyById(pair.heading)?.family ?? pair.heading;
          const bodyName = design.familyById(pair.body)?.family ?? pair.body;
          return (
            <Pressable key={pair.id} accessibilityRole="button" accessibilityState={{ selected: chosen }} aria-selected={chosen} testID={`pair-${pair.id}`}
              accessibilityLabel={`${chosen ? t("designEditor.looks.pairInUse", { name }) : t("designEditor.looks.pairUse", { name })} (${headingName} · ${bodyName})`}
              onPress={() => session.edit(applyFontPair(pair.heading, pair.body))}
              style={[{ minHeight: TOUCH + 20, flexDirection: "row", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radius.md }, chosenStyle(chosen, palette)]}>
              <View style={{ width: 48, alignItems: "center" }}><FontName familyId={pair.heading} size={28}>{t("designEditor.native.style.sample")}</FontName></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.label}>{name}</Text>
                <FontName familyId={pair.heading} size={15}>{headingName}</FontName>
                <FontName familyId={pair.body} size={14}>{bodyName}</FontName>
              </View>
              {chosen ? <NavIcon name="check" size={18} color={palette.text} /> : null}
            </Pressable>
          );
        })}
      </SheetGroup>

      <SheetGroup title={t("designEditor.looks.ownFonts")}>
        {allFonts ? (
          <>
            <ChoiceGroup label={t("designEditor.native.style.fontsTitle")} value={role} onChange={setRole} fill choices={[{ value: "heading", label: t("designEditor.native.style.heading") }, { value: "body", label: t("designEditor.native.style.body") }]} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
              {families.map((family) => {
                const chosen = session.document.tokens.typography[role].family === family.id;
                return (
                  <Pressable key={family.id} accessibilityRole="button" accessibilityState={{ selected: chosen }} aria-selected={chosen} testID={`font-${role}-${family.id}`}
                    accessibilityLabel={t("designEditor.native.style.fontUse", { name: family.family, role: roleName })}
                    onPress={() => session.edit(setFontFamily(role, family.id))}
                    style={[{ minHeight: TOUCH, justifyContent: "center", paddingHorizontal: spacing[3], borderRadius: radius.control, maxWidth: "100%" }, chosenStyle(chosen, palette)]}>
                    <FontName familyId={family.id}>{family.family}</FontName>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <ActionButton variant="secondary" icon="text" label={t("designEditor.native.style.allFonts")} onPress={() => setAllFonts(true)} testID="fonts-all" />
        )}
        <Text style={[styles.muted, smallText]}>{t("designEditor.basic.hint")}</Text>
      </SheetGroup>
    </View>
  );
}
