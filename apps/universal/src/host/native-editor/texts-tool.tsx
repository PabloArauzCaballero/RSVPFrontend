import { useEffect, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { GIFTS_CTA_KEYS } from "@rsvp/celebration-theme/model";
import { editableTexts, setBlockText, textLimit, type TextField } from "@rsvp/design-editor/core";
import { spacing } from "@rsvp/design-tokens";
import { Input } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { useStyles } from "../ui";
import type { DesignSession } from "./use-design-session";
import { SheetGroup, smallText } from "./parts";

/**
 * One text with its own draft, the same rules as the web editor's: a required text left empty says why and, on leaving the box,
 * goes back to the last text (never silently); an optional one (the automatic button label) may be emptied to get the automatic
 * text. Quick typing is one undo step (`text:<block>:<field>`), exactly like the web.
 */
function TextRow({ entry, session }: { readonly entry: TextField; readonly session: DesignSession }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const [draft, setDraft] = useState(entry.value);
  const [problem, setProblem] = useState<"empty" | "restored" | null>(null);
  useEffect(() => { setDraft(entry.value); setProblem(null); }, [entry.value]);
  const limit = textLimit(entry.type, entry.field);
  const label = t(`designEditor.basic.texts.${entry.type}.${entry.field}`);
  const note = problem === "empty" ? "" : problem === "restored" ? t("designEditor.basic.texts.restored") : draft.length >= limit ? t("designEditor.basic.texts.atLimit", { max: limit }) : entry.optional ? t("designEditor.basic.texts.automatic") : "";
  const long = entry.type === "text" && entry.field === "text";
  /** What the invitation says when the box is empty (the automatic text), shown in the box so the host knows it. */
  const automatic = entry.type === "giftsCta" ? t(GIFTS_CTA_KEYS.OPEN) : entry.type === "rsvpCta" ? t("celebration.rsvp.cta") : undefined;
  return (
    <View style={{ gap: spacing[1] }}>
      <Input label={label} value={draft} maxLength={limit} multiline={long || entry.type === "quote"} {...(entry.optional && automatic ? { placeholder: automatic } : {})} testID={`text-${entry.blockId}-${entry.field}`}
        error={problem === "empty" ? t("designEditor.basic.texts.empty") : undefined}
        style={long ? { minHeight: 112, paddingVertical: spacing[3], textAlignVertical: "top" } : undefined}
        onChangeText={(value: string) => {
          setDraft(value);
          if (value.trim() === "" && !entry.optional) { setProblem("empty"); return; }
          setProblem(null);
          session.edit(setBlockText(entry.blockId, entry.field, entry.optional && value.trim() === "" ? null : value), `text:${entry.blockId}:${entry.field}`);
        }}
        onBlur={() => { if (problem === "empty") { setDraft(entry.value); setProblem("restored"); } }} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing[2] }}>
        <Text role="status" style={[styles.muted, smallText, { flex: 1 }]}>{note}</Text>
        <Text style={[styles.muted, smallText]} accessibilityLabel={t("designEditor.basic.texts.count", { current: draft.length, max: limit })}>{`${draft.length}/${limit}`}</Text>
      </View>
    </View>
  );
}

/** «Textos»: the texts of the design's own blocks (titles, buttons, quotes). The celebration's data is edited with the celebration. */
export function TextsTool({ session }: { readonly session: DesignSession }): ReactNode {
  const t = useT();
  // V54 · with the theme's ink: an unstyled <Text> is black, unreadable on the dark sheet.
  const styles = useStyles();
  const texts = editableTexts(session.document);
  return (
    <SheetGroup hint={t("designEditor.basic.texts.celebrationData")}>
      {texts.length === 0 ? <Text style={styles.body}>{t("designEditor.basic.texts.none")}</Text> : texts.map((entry) => <TextRow key={`${entry.blockId}-${entry.field}`} entry={entry} session={session} />)}
    </SheetGroup>
  );
}
