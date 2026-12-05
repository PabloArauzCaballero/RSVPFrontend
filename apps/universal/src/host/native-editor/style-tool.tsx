import { useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { design } from "@rsvp/celebration-theme/model";
import { applyFontPair, applyPalettes, FONT_PAIRS, matchingPalette, PALETTE_TAGS, setBasicColour, setFontFamily, suggestedPalettes } from "@rsvp/design-editor/core";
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

/** Which roles of the curated palettes feed each colour's swatches: backgrounds with backgrounds, inks with inks, accents with accents. */
const SWATCH_SOURCES: Readonly<Record<(typeof COLOUR_ROLES)[number], readonly design.PaletteRole[]>> = {
  canvas: ["canvas", "surface"], surface: ["surface", "canvas"], text: ["text", "muted"], muted: ["muted", "text"], accent: ["accent"]
};

/**
 * V52 · the colours a host can tap for one role: those of the palettes made for every kind of event (the event's own first), each named
 * by its palette. They come from the curated set in @rsvp/design-editor, so every one passed its contrast check; no colour is invented here.
 * Any other colour is still possible by its code, behind «Otro color».
 */
export function colourSwatches(tags: readonly string[], scheme: design.ColourScheme, role: (typeof COLOUR_ROLES)[number]): readonly { readonly paletteId: string; readonly hex: string }[] {
  const seen = new Set<string>();
  const swatches: { paletteId: string; hex: string }[] = [];
  for (const option of [...suggestedPalettes(tags), ...PALETTE_TAGS.flatMap((tag) => suggestedPalettes([tag]))]) {
    for (const source of SWATCH_SOURCES[role]) {
      const hex = option.palettes[scheme][source].toUpperCase();
      if (seen.has(hex)) continue;
      seen.add(hex);
      swatches.push({ paletteId: option.id, hex });
    }
  }
  return swatches;
}
const sameColour = (left: string, right: string): boolean => left.toUpperCase() === right.toUpperCase();

/** One colour of the palette: a row of named swatches to tap and, for any other colour, its #RRGGBB code. Quick typing is one undo step. */
function ColourRow({ session, scheme, role, tags }: { readonly session: DesignSession; readonly scheme: design.ColourScheme; readonly role: (typeof COLOUR_ROLES)[number]; readonly tags: readonly string[] }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const value = session.document.tokens.palettes[scheme][role];
  const [draft, setDraft] = useState(value);
  // The error waits until the host leaves the field: a code being typed is not wrong yet.
  const [left, setLeft] = useState(false);
  const offered = colourSwatches(tags, scheme, role);
  const listed = offered.some((swatch) => sameColour(swatch.hex, value));
  // The code is the exception: it opens by itself only when the colour in use is not one of the swatches.
  const [typing, setTyping] = useState(!listed);
  useEffect(() => { setDraft(value); }, [value]);
  const name = t(`designEditor.basic.role.${role}`);
  const invalid = left && !HEX.test(draft);
  const choose = (hex: string): void => { setDraft(hex); setLeft(false); session.edit(setBasicColour(scheme, role, hex), `palette:${scheme}:${role}`); };
  const swatches = listed ? offered : [{ paletteId: "", hex: value }, ...offered];
  return (
    <View style={{ gap: spacing[2] }}>
      <Text style={styles.label}>{name}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" aria-label={name} contentContainerStyle={{ gap: spacing[2], paddingVertical: 2 }}>
        {swatches.map((swatch) => {
          const chosen = sameColour(swatch.hex, value);
          const colourName = swatch.paletteId ? t("designEditor.native.style.paletteColour", { palette: t(`designEditor.looks.palette.${swatch.paletteId}`) }) : t("designEditor.native.style.currentColour");
          return (
            <Pressable key={swatch.hex} accessibilityRole="radio" accessibilityState={{ checked: chosen }} aria-checked={chosen} accessibilityLabel={t("designEditor.native.style.swatchUse", { colour: colourName, role: name })}
              onPress={() => choose(swatch.hex)} testID={`swatch-${scheme}-${role}-${swatch.hex.slice(1)}`}
              style={{ width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, borderWidth: chosen ? 3 : 1, borderColor: chosen ? palette.text : palette.fieldBorder, padding: 3 }}>
              <View style={{ flex: 1, borderRadius: TOUCH / 2, backgroundColor: swatch.hex, alignItems: "center", justifyContent: "center" }}>
                {chosen ? <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.text }} /> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {typing ? (
        <Input label={t("designEditor.native.style.otherColour")} accessibilityLabel={t("designEditor.native.style.hexLabel", { role: name })} value={draft} autoCapitalize="characters" autoCorrect={false} maxLength={7} testID={`colour-${scheme}-${role}`}
          error={invalid ? t("designEditor.native.style.hexInvalid") : undefined}
          onChangeText={(text: string) => {
            const next = text.startsWith("#") ? text : `#${text}`;
            setDraft(next);
            setLeft(false);
            if (HEX.test(next)) session.edit(setBasicColour(scheme, role, next), `palette:${scheme}:${role}`);
          }}
          onBlur={() => setLeft(true)} />
      ) : (
        // V52 · a secondary button (border, 44 pt), never bold text that reads as a heading in the light theme.
        <View style={{ alignSelf: "flex-start" }}>
          <ActionButton variant="secondary" label={t("designEditor.native.style.otherColour")} onPress={() => setTyping(true)} testID={`colour-other-${scheme}-${role}`} />
        </View>
      )}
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
              <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected: chosen }} aria-pressed={chosen} testID={`palette-${option.id}`}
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
        {COLOUR_ROLES.map((colour) => <ColourRow key={`${scheme}-${colour}`} session={session} scheme={scheme} role={colour} tags={tags} />)}
      </SheetGroup>

      <SheetGroup title={t("designEditor.looks.fontPairs")}>
        {FONT_PAIRS.map((pair) => {
          const name = t(`designEditor.looks.pair.${pair.id}`);
          const chosen = heading.family === pair.heading && body.family === pair.body;
          const headingName = design.familyById(pair.heading)?.family ?? pair.heading;
          const bodyName = design.familyById(pair.body)?.family ?? pair.body;
          return (
            <Pressable key={pair.id} accessibilityRole="button" accessibilityState={{ selected: chosen }} aria-pressed={chosen} testID={`pair-${pair.id}`}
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
                  <Pressable key={family.id} accessibilityRole="button" accessibilityState={{ selected: chosen }} aria-pressed={chosen} testID={`font-${role}-${family.id}`}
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
