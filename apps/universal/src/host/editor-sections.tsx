import type { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import type { TranslatedEventType } from "@rsvp/query-hooks";
import { radius, spacing, tones } from "@rsvp/design-tokens";
import { CheckMark, PressFeedback, fonts, useColors, useTheme } from "@rsvp/ui";
import { useT } from "../platform/providers";
import { asRecord, asRecords, asText, type ScheduleDraft, type WallClock } from "./content-draft";
import { EDITOR_SECTIONS, editorSectionLabel, type EditorSection } from "./routes";
import { useStyles } from "./ui";

/**
 * The parts of the invitation as one list with their progress ("4 of 6 parts ready"). It replaces the second row of
 * tabs the editor used to draw under the frame's own: the frame owns "Content / Photos / Languages / Style / Preview",
 * this list owns what is inside Content. Wide screens show it beside the form; narrow ones open the form under the row.
 */

export type SectionState = "ready" | "missing" | "optional" | "review";
const MARKER = 24;
const TICK = 14;
const HOST_PREFIX = "hosts.";
const focusRing = (color: string): object => Platform.select({ web: { outlineColor: color, outlineWidth: 2, outlineOffset: -2 }, default: {} }) as object;

const filled = (value: unknown): boolean => asText(value).trim().length > 0;
const hasRows = (value: unknown, key: string): boolean => asRecords(value).some((row) => filled(row[key]));

export interface StateInput {
  readonly draft: Readonly<Record<string, unknown>>;
  readonly eventDate: WallClock;
  readonly schedule: readonly ScheduleDraft[];
  readonly eventType: TranslatedEventType | undefined;
  readonly invalidEventDate?: boolean;
  /** Parts where a value is refused (too long, or rejected by the server): they ask for a review whatever else they hold. */
  readonly review?: readonly EditorSection[];
}

/**
 * A part is "ready" when it has what it needs; "missing" only for the parts the event type requires to publish (the
 * basics and the hosts); optional parts that are empty say so instead of nagging.
 */
export function sectionStates({ draft, eventDate, schedule, eventType, invalidEventDate = false, review = [] }: StateInput): Record<EditorSection, SectionState> {
  const required = eventType?.requiredFieldsForPublish ?? [];
  const basics = required.filter((field) => !field.startsWith(HOST_PREFIX));
  const basicsFilled = (basics.length ? basics : ["title"]).every((field) => (field === "eventDate" ? Boolean(eventDate.date.trim() && eventDate.time.trim()) : filled(draft[field])));
  const hostRoles = required.filter((field) => field.startsWith(HOST_PREFIX)).map((field) => field.slice(HOST_PREFIX.length));
  const hosts = asRecord(draft["hosts"]);
  const hostsFilled = hostRoles.length ? hostRoles.every((role) => filled(hosts[role])) : Object.values(hosts).some(filled);
  const extras = filled(draft["dressCode"]) || hasRows(draft["faq"], "question") || hasRows(draft["recommendations"], "name");
  const optional = (has: boolean): SectionState => (has ? "ready" : "optional");
  const states: Record<EditorSection, SectionState> = {
    general: basicsFilled && !invalidEventDate ? "ready" : "missing",
    anfitriones: hostsFilled ? "ready" : hostRoles.length ? "missing" : "optional",
    lugares: optional(hasRows(draft["venues"], "name")),
    historia: optional(filled(draft["story"])),
    itinerario: optional(schedule.some((item) => item.title.trim())),
    secciones: optional(extras)
  };
  for (const section of review) states[section] = "review";
  return states;
}

export const readyCount = (states: Readonly<Record<EditorSection, SectionState>>, parts: readonly EditorSection[] = EDITOR_SECTIONS): number => parts.filter((section) => states[section] === "ready").length;

function Marker({ state }: { readonly state: SectionState }): ReactNode {
  const palette = useColors();
  const { scheme } = useTheme();
  const ready = state === "ready";
  return (
    <View style={{ width: MARKER, height: MARKER, borderRadius: radius.full, alignItems: "center", justifyContent: "center", backgroundColor: ready ? tones[scheme].green.bg : "transparent", borderWidth: 1, borderColor: ready ? tones[scheme].green.fg : state === "missing" || state === "review" ? tones[scheme].yellow.fg : palette.fieldBorder }}>
      {ready ? <CheckMark size={TICK} tone="success" play={false} /> : null}
    </View>
  );
}

/** Progress as the product shows it everywhere: a bar with the count beside it, never a big number in a tile. */
export function EditorProgress({ done, total }: { readonly done: number; readonly total: number }): ReactNode {
  const t = useT();
  const palette = useColors();
  const styles = useStyles();
  return (
    <View role="progressbar" aria-label={t("host.editor.list")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-valuetext={t("host.editor.progress", { done, total })} style={{ gap: spacing[2] }}>
      <View style={{ flexDirection: "row", gap: spacing[1] }}>
        {Array.from({ length: total }, (_, index) => <View key={index} style={{ flex: 1, height: 4, borderRadius: radius.full, backgroundColor: index < done ? palette.primary : palette.border }} />)}
      </View>
      <Text style={styles.label}>{t("host.editor.progress", { done, total })}</Text>
    </View>
  );
}

export function SectionRow({ section, name: given, state, current, onPress }: { readonly section: EditorSection; readonly name?: string; readonly state: SectionState; readonly current: boolean; readonly onPress: () => void }): ReactNode {
  const t = useT();
  const palette = useColors();
  const styles = useStyles();
  const name = given ?? t(editorSectionLabel[section]);
  const status = t(`host.editor.status.${state}`);
  return (
    <PressFeedback accessibilityRole="link" role="link" aria-current={current ? "page" : undefined} accessibilityLabel={`${name}, ${status}`} onPress={onPress}
      style={[{ minHeight: 56, justifyContent: "center", paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radius.md, backgroundColor: current ? palette.surfaceMuted : "transparent" }, focusRing(palette.primary)]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing[3] }}>
        <Marker state={state} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.body, { fontWeight: current ? "600" : "500", fontFamily: fonts.sans }]}>{name}</Text>
          <Text style={styles.muted}>{status}</Text>
        </View>
      </View>
    </PressFeedback>
  );
}
