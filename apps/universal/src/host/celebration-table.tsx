import { useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { Chip, NavIcon, OverflowMenu, useColors } from "@rsvp/ui";
import { ApiError } from "@rsvp/api-client";
import { radius, spacing } from "@rsvp/design-tokens";
import type { Celebration } from "@rsvp/query-hooks";
import { useT } from "../platform/providers";
import { errorMessage, ActionButton, useStyles } from "./ui";

/**
 * The table of the host's celebrations. From TABLE_FROM wide on the web it is a real table (role table, column headers,
 * row headers); narrower, and always on the phone apps, each celebration is a card with the same data and actions.
 * Nothing here moves: no entrance, no stagger, no pulse (decision 7 of 29-11: no motion on the phone).
 */
/** The room a screen leaves the table, from the window: under 960 px there is no sidebar; from it the content column stops at 864 px (measured in Chromium). */
export const contentWidth = (windowWidth: number): number => (windowWidth < 960 ? windowWidth - 32 : Math.min(864, windowWidth - 344));
/** Narrower than this the columns would not fit on one line: cards instead. From ICONS_FROM the secondary actions fit as icon buttons; below, behind «Más». */
export const TABLE_FROM = 722;
export const ICONS_FROM = 800;
const TOUCH = 44;

export type RowActionKind = "open" | "customize" | "duplicate" | "archive" | "unarchive";
/** What is happening to a row: a request in flight, or the one that failed (the row keeps its buttons so it can be tried again). */
export interface RowOperation { readonly kind: "duplicate" | "archive" | "unarchive"; readonly state: "pending" | "error"; readonly error?: unknown }

export interface EventRow {
  readonly celebration: Celebration;
  readonly displayStatus: Celebration["status"] | "FINISHED";
  readonly title: string;
  readonly typeName: string;
  /** Full date for a card. */
  readonly dateText: string;
  /** The same day in the short form a table column holds ("19 dic 2026"), in the celebration's own zone. */
  readonly dateShort: string;
  /** null while the numbers are loading or could not be read: the row shows a dash, never a made-up zero. */
  readonly confirmed: number | null;
  readonly gifts: number | null;
}

export interface EventsTableProps {
  readonly rows: readonly EventRow[];
  readonly archivedView: boolean;
  readonly operations: Readonly<Record<string, RowOperation | undefined>>;
  readonly onAction: (kind: RowActionKind, row: EventRow) => void;
}

function StatusChip({ status }: { readonly status: EventRow["displayStatus"] }): ReactNode {
  const t = useT();
  const tone = status === "PUBLISHED" ? "yes" : status === "DRAFT" ? "maybe" : "wait";
  return <Chip tone={tone}>{t(`host.picker.status.${status}`)}</Chip>;
}

const ICON: Readonly<Record<RowActionKind, string>> = { open: "arrow", customize: "brush", duplicate: "copy", archive: "archive", unarchive: "refresh" };

/** An icon-only action: 44 x 44, named for a screen reader by what it does to this row. */
function IconAction({ kind, row, busy, disabled, onPress }: { readonly kind: RowActionKind; readonly row: EventRow; readonly busy: boolean; readonly disabled: boolean; readonly onPress: () => void }): ReactNode {
  const t = useT();
  const palette = useColors();
  const label = t(`host.picker.actionLabels.${kind}`, { title: row.title });
  // Web: the label shows above the icon on hover and on keyboard focus (it sits in the row above, so the table's clipping never cuts it). Phones have no hover: the accessible label is what they read.
  const [shown, setShown] = useState(false);
  const tip = Platform.OS === "web" && shown;
  return (
    <View style={{ zIndex: tip ? 2 : 0 }}>
    {tip ? <View role="tooltip" aria-hidden pointerEvents="none" style={{ position: "absolute", bottom: TOUCH + 4, right: 0, paddingHorizontal: spacing[2], paddingVertical: spacing[1], borderRadius: radius.sm, backgroundColor: palette.text }}><Text numberOfLines={1} style={{ color: palette.surface, fontSize: 12, lineHeight: 16 }}>{label}</Text></View> : null}
    <Pressable onHoverIn={() => setShown(true)} onHoverOut={() => setShown(false)} onFocus={() => setShown(true)} onBlur={() => setShown(false)} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }} disabled={disabled} onPress={onPress} testID={`${kind}-${row.celebration.id}`} style={{ width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center", borderRadius: radius.md, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: palette.surface, opacity: disabled ? 0.5 : 1 }}>
      <NavIcon name={ICON[kind]} size={18} color={palette.text} />
    </Pressable>
    </View>
  );
}

type ActionsLayout = "cards" | "icons" | "menu";

/** The buttons of a row, in the same order everywhere. Archived rows can only be opened or brought back. */
function RowActions({ row, archivedView, operation, onAction, layout }: { readonly row: EventRow; readonly archivedView: boolean; readonly operation: RowOperation | undefined; readonly onAction: EventsTableProps["onAction"]; readonly layout: ActionsLayout }): ReactNode {
  const t = useT();
  const busy = operation?.state === "pending";
  const id = row.celebration.id;
  const button = (kind: RowActionKind, variant: "primary" | "secondary"): ReactNode => (
    <View key={kind} style={layout === "cards" ? { flexGrow: 1, flexShrink: 0, flexBasis: "auto", minHeight: TOUCH } : { minHeight: TOUCH }}>
      <ActionButton icon={ICON[kind]} variant={variant} label={t(`host.picker.actions.${kind}`)} accessibilityLabel={t(`host.picker.actionLabels.${kind}`, { title: row.title })} disabled={busy && kind !== "open"} busy={operation?.state === "pending" && operation.kind === kind} onPress={() => onAction(kind, row)} testID={`${kind}-${id}`} />
    </View>
  );
  const icon = (kind: RowActionKind): ReactNode => <IconAction key={kind} kind={kind} row={row} busy={operation?.state === "pending" && operation.kind === kind} disabled={busy} onPress={() => onAction(kind, row)} />;
  const secondary: readonly RowActionKind[] = archivedView ? ["unarchive"] : ["customize", "duplicate", "archive"];
  return (
    <View style={{ flexDirection: "row", flexWrap: layout === "cards" ? "wrap" : "nowrap", alignItems: "center", gap: spacing[2] }}>
      {button("open", "primary")}
      {/* Cards (phones): the primary «Abrir», the frequent «Personalizar», and the rarer duplicate/archive behind ⋯, instead of four buttons stacked two by two (M2). */}
      {layout === "cards" && archivedView ? secondary.map((kind) => button(kind, "secondary")) : null}
      {layout === "cards" && !archivedView ? button("customize", "secondary") : null}
      {layout === "cards" && !archivedView ? <OverflowMenu label={t("host.picker.moreFor", { title: row.title })} testID={`more-${id}`} items={(["duplicate", "archive"] as const).map((kind) => ({ key: kind, label: t(`host.picker.actions.${kind}`), disabled: busy, onPress: () => onAction(kind, row), testID: `${kind}-${id}` }))} /> : null}
      {layout === "icons" || (layout === "menu" && archivedView) ? secondary.map(icon) : null}
      {layout === "menu" && !archivedView ? <OverflowMenu label={t("host.picker.moreFor", { title: row.title })} testID={`more-${id}`} items={secondary.map((kind) => ({ key: kind, label: t(`host.picker.actions.${kind}`), disabled: busy, onPress: () => onAction(kind, row), testID: `${kind}-${id}` }))} /> : null}
    </View>
  );
}

/** What went wrong, short; the reason is added only when it tells the person something to do (a 4xx), never the generic server text. */
const reasonOf = (error: unknown, t: ReturnType<typeof useT>): string => (error instanceof ApiError && error.status < 500 ? errorMessage(error, t) : "");

/** Pending and failed state of a row, in words (never colour alone). A failed duplicate is announced once, by the dialog that is still open. */
function RowStatus({ operation }: { readonly operation: RowOperation | undefined }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  if (!operation) return null;
  if (operation.state === "pending") return <Text role="status" style={styles.muted}>{t(`host.picker.working.${operation.kind}`)}</Text>;
  const announce = operation.kind === "duplicate" ? {} : { role: "alert" as const };
  return <Text {...announce} style={[styles.body, { color: palette.danger }]}>{`${t(`host.picker.failed.${operation.kind}`)} ${reasonOf(operation.error, t)}`.trim()}</Text>;
}

function Count({ value }: { readonly value: number | null }): ReactNode {
  const t = useT();
  const styles = useStyles();
  return value === null ? <Text accessibilityLabel={t("host.picker.noData")} style={styles.muted}>—</Text> : <Text style={styles.body}>{value}</Text>;
}

function Table({ rows, archivedView, operations, onAction, layout }: EventsTableProps & { readonly layout: "icons" | "menu" }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  // Minimum widths in px (padding included) so no word breaks in the middle; they add up to what each layout has: 864 px of content for the icons, 736 for «Más».
  const mins = layout === "icons" ? [96, 100, 104, 114, 96, 68] : [80, 100, 100, 114, 96, 64];
  const columns = [
    { key: "name", flex: 2, min: mins[0] ?? 0, header: t("host.picker.columns.name") },
    { key: "type", flex: 1.3, min: mins[1] ?? 0, header: t("host.picker.columns.type") },
    { key: "date", flex: 1.3, min: mins[2] ?? 0, header: t("host.picker.columns.date") },
    { key: "status", flex: 1.1, min: mins[3] ?? 0, header: t("host.picker.columns.status") },
    { key: "confirmed", flex: 1, min: mins[4] ?? 0, header: t("host.picker.columns.confirmed") },
    { key: "gifts", flex: 0.7, min: mins[5] ?? 0, header: t("host.picker.columns.gifts") }
  ] as const;
  const actionsWidth = layout === "icons" ? 276 : 164;
  const cell = (column: { readonly flex: number; readonly min: number }) => ({ flex: column.flex, minWidth: column.min, paddingHorizontal: spacing[1], justifyContent: "center" as const });
  return (
    <View style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, backgroundColor: palette.surface, overflow: "hidden" }}>
      <View role="table" aria-label={t("host.picker.tableLabel")} aria-rowcount={rows.length + 1} testID="events-table">
        <View role="row" style={{ flexDirection: "row", paddingHorizontal: spacing[1], paddingVertical: spacing[2], borderBottomWidth: 1, borderBottomColor: palette.border, backgroundColor: palette.surfaceMuted }}>
          {columns.map((column) => <View key={column.key} role="columnheader" style={cell(column)}><Text style={[styles.label, { color: palette.textMuted }]}>{column.header}</Text></View>)}
          <View role="columnheader" style={{ width: actionsWidth, paddingHorizontal: spacing[1], justifyContent: "center" }}><Text style={[styles.label, { color: palette.textMuted }]}>{t("host.picker.columns.actions")}</Text></View>
        </View>
        {rows.map((row, index) => {
          const operation = operations[row.celebration.id];
          return (
            <View key={row.celebration.id} role="row" testID={`celebration-${row.celebration.id}`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", paddingHorizontal: spacing[1], paddingVertical: spacing[1], borderBottomWidth: index === rows.length - 1 ? 0 : 1, borderBottomColor: palette.border }}>
              <View role="rowheader" style={cell(columns[0])}><Text style={styles.itemTitle}>{row.title}</Text></View>
              <View role="cell" style={cell(columns[1])}><Text style={styles.body}>{row.typeName}</Text></View>
              <View role="cell" style={cell(columns[2])}><Text style={styles.body}>{row.dateShort}</Text></View>
              <View role="cell" style={cell(columns[3])}><View style={{ alignSelf: "flex-start" }}><StatusChip status={row.displayStatus} /></View></View>
              <View role="cell" style={cell(columns[4])}><Count value={row.confirmed} /></View>
              <View role="cell" style={cell(columns[5])}><Count value={row.gifts} /></View>
              <View role="cell" style={{ width: actionsWidth, paddingHorizontal: spacing[1] }}>
                <RowActions row={row} archivedView={archivedView} operation={operation} onAction={onAction} layout={layout} />
              </View>
              {operation ? <View style={{ flexBasis: "100%", paddingHorizontal: spacing[1], paddingTop: spacing[1] }}><RowStatus operation={operation} /></View> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Cards({ rows, archivedView, operations, onAction }: EventsTableProps): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  return (
    <View role="list" aria-label={t("host.picker.tableLabel")} style={{ gap: spacing[3] }} testID="events-cards">
      {rows.map((row) => {
        const operation = operations[row.celebration.id];
        return (
          <View key={row.celebration.id} role="listitem" testID={`celebration-${row.celebration.id}`} style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, backgroundColor: palette.surface, padding: spacing[4], gap: spacing[3] }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing[3] }}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text accessibilityRole="header" aria-level={3} style={styles.itemTitle}>{row.title}</Text>
                <Text style={styles.muted}>{row.typeName}</Text>
              </View>
              <StatusChip status={row.displayStatus} />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing[5], rowGap: spacing[2] }}>
              <Pair label={t("host.picker.columns.date")}><Text style={styles.body}>{row.dateText}</Text></Pair>
              <Pair label={t("host.picker.columns.confirmed")}><Count value={row.confirmed} /></Pair>
              <Pair label={t("host.picker.columns.gifts")}><Count value={row.gifts} /></Pair>
            </View>
            <RowActions row={row} archivedView={archivedView} operation={operation} onAction={onAction} layout="cards" />
            <RowStatus operation={operation} />
          </View>
        );
      })}
    </View>
  );
}

function Pair({ label, children }: { readonly label: string; readonly children: ReactNode }): ReactNode {
  const styles = useStyles();
  return <View style={{ gap: 2 }}><Text style={styles.muted}>{label}</Text>{children}</View>;
}

/** Real table on a wide web screen (dense: one line per row), cards everywhere else. */
export function EventsTable(props: EventsTableProps): ReactNode {
  const { width } = useWindowDimensions();
  const room = contentWidth(width);
  if (Platform.OS !== "web" || room < TABLE_FROM) return <Cards {...props} />;
  return <Table {...props} layout={room >= ICONS_FROM ? "icons" : "menu"} />;
}

/** Quiet placeholder with the shape of the table's rows: nothing pulses. */
export function EventsSkeleton({ label }: { readonly label: string }): ReactNode {
  const palette = useColors();
  return (
    <View accessible role="progressbar" accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} aria-busy testID="events-loading" style={{ gap: spacing[3] }}>
      {[0, 1, 2].map((index) => (
        <View key={index} aria-hidden style={{ minHeight: 96, borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, backgroundColor: palette.surface, padding: spacing[4], gap: spacing[3] }}>
          <View style={{ width: "45%", height: 16, borderRadius: 4, backgroundColor: palette.surfaceMuted }} />
          <View style={{ width: "30%", height: 12, borderRadius: 4, backgroundColor: palette.surfaceMuted }} />
        </View>
      ))}
    </View>
  );
}
