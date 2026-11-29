import type { ReactNode } from "react";
import { Platform, Text, View, useWindowDimensions } from "react-native";
import { Chip, useColors } from "@rsvp/ui";
import { radius, spacing } from "@rsvp/design-tokens";
import type { Celebration } from "@rsvp/query-hooks";
import { useT } from "../platform/providers";
import { errorMessage, ActionButton, useStyles } from "./ui";

/**
 * The table of the host's celebrations. From TABLE_FROM wide on the web it is a real table (role table, column headers,
 * row headers); narrower, and always on the phone apps, each celebration is a card with the same data and actions.
 * Nothing here moves: no entrance, no stagger, no pulse (decision 7 of 29-11: no motion on the phone).
 */
export const TABLE_FROM = 768;
const TOUCH = 44;

export type RowActionKind = "open" | "customize" | "duplicate" | "archive" | "unarchive";
/** What is happening to a row: a request in flight, or the one that failed (the row keeps its buttons so it can be tried again). */
export interface RowOperation { readonly kind: "duplicate" | "archive" | "unarchive"; readonly state: "pending" | "error"; readonly error?: unknown }

export interface EventRow {
  readonly celebration: Celebration;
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

const statusTone = (status: Celebration["status"]): "yes" | "maybe" | "wait" => (status === "PUBLISHED" ? "yes" : status === "DRAFT" ? "maybe" : "wait");

/** The buttons of a row, in the same order everywhere. Archived rows can only be opened or brought back. */
function RowActions({ row, archivedView, operation, onAction, inline = false }: { readonly row: EventRow; readonly archivedView: boolean; readonly operation: RowOperation | undefined; readonly onAction: EventsTableProps["onAction"]; /** In the table the buttons keep their own width on one line; in a card they share the width. */ readonly inline?: boolean }): ReactNode {
  const t = useT();
  const busy = operation?.state === "pending";
  const id = row.celebration.id;
  const button = (kind: RowActionKind, variant: "primary" | "secondary", icon: string): ReactNode => (
    <View key={kind} style={inline ? { minWidth: 120, minHeight: TOUCH } : { flexGrow: 1, flexBasis: 104, minHeight: TOUCH }}>
      <ActionButton icon={icon} variant={variant} label={t(`host.picker.actions.${kind}`)} accessibilityLabel={t(`host.picker.actionLabels.${kind}`, { title: row.title })} disabled={busy && kind !== "open"} busy={operation?.state === "pending" && operation.kind === kind} onPress={() => onAction(kind, row)} testID={`${kind}-${id}`} />
    </View>
  );
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
      {button("open", "primary", "arrow")}
      {archivedView ? button("unarchive", "secondary", "refresh") : <>{button("customize", "secondary", "settings")}{button("duplicate", "secondary", "copy")}{button("archive", "secondary", "grid")}</>}
    </View>
  );
}

/** Pending and failed state of a row, in words (never colour alone). */
function RowStatus({ operation }: { readonly operation: RowOperation | undefined }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  if (!operation) return null;
  if (operation.state === "pending") return <Text role="status" style={styles.muted}>{t(`host.picker.working.${operation.kind}`)}</Text>;
  return <Text role="alert" style={[styles.body, { color: palette.danger }]}>{t(`host.picker.failed.${operation.kind}`)} {errorMessage(operation.error, t)}</Text>;
}

function Count({ value }: { readonly value: number | null }): ReactNode {
  const t = useT();
  const styles = useStyles();
  return value === null ? <Text accessibilityLabel={t("host.picker.noData")} style={styles.muted}>—</Text> : <Text style={styles.body}>{value}</Text>;
}

function Table({ rows, archivedView, operations, onAction }: EventsTableProps): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const columns = [
    { key: "name", flex: 2, min: 112, header: t("host.picker.columns.name") },
    { key: "type", flex: 1.3, min: 84, header: t("host.picker.columns.type") },
    { key: "date", flex: 1.3, min: 96, header: t("host.picker.columns.date") },
    { key: "status", flex: 1.2, min: 116, header: t("host.picker.columns.status") },
    { key: "confirmed", flex: 1, min: 108, header: t("host.picker.columns.confirmed") },
    { key: "gifts", flex: 0.7, min: 64, header: t("host.picker.columns.gifts") }
  ] as const;
  const cell = (column: { readonly flex: number; readonly min: number }) => ({ flex: column.flex, minWidth: column.min, paddingHorizontal: spacing[2], justifyContent: "center" as const });
  return (
    <View style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, backgroundColor: palette.surface, overflow: "hidden" }}>
      <View role="table" aria-label={t("host.picker.tableLabel")} aria-rowcount={rows.length + 1} testID="events-table">
        <View role="row" style={{ flexDirection: "row", paddingHorizontal: spacing[2], paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: palette.border, backgroundColor: palette.surfaceMuted }}>
          {columns.map((column) => <View key={column.key} role="columnheader" style={cell(column)}><Text style={[styles.label, { color: palette.textMuted }]}>{column.header}</Text></View>)}
          {/* The buttons sit on their own line under each row; the column is still named for a screen reader and takes no room. */}
          <View role="columnheader" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 }}><Text>{t("host.picker.columns.actions")}</Text></View>
        </View>
        {rows.map((row, index) => {
          const operation = operations[row.celebration.id];
          return (
            <View key={row.celebration.id} role="row" testID={`celebration-${row.celebration.id}`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", paddingHorizontal: spacing[2], paddingTop: spacing[3], paddingBottom: spacing[3], rowGap: spacing[3], borderBottomWidth: index === rows.length - 1 ? 0 : 1, borderBottomColor: palette.border }}>
              <View role="rowheader" style={cell(columns[0])}><Text style={styles.itemTitle}>{row.title}</Text></View>
              <View role="cell" style={cell(columns[1])}><Text style={styles.body}>{row.typeName}</Text></View>
              <View role="cell" style={cell(columns[2])}><Text style={styles.body}>{row.dateShort}</Text></View>
              <View role="cell" style={cell(columns[3])}><View style={{ alignSelf: "flex-start" }}><Chip tone={statusTone(row.celebration.status)}>{t(`host.picker.status.${row.celebration.status}`)}</Chip></View></View>
              <View role="cell" style={cell(columns[4])}><Count value={row.confirmed} /></View>
              <View role="cell" style={cell(columns[5])}><Count value={row.gifts} /></View>
              <View role="cell" style={{ flexBasis: "100%", paddingHorizontal: spacing[2], gap: spacing[2] }}>
                <RowActions row={row} archivedView={archivedView} operation={operation} onAction={onAction} inline />
                <RowStatus operation={operation} />
              </View>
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
              <Chip tone={statusTone(row.celebration.status)}>{t(`host.picker.status.${row.celebration.status}`)}</Chip>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing[5], rowGap: spacing[2] }}>
              <Pair label={t("host.picker.columns.date")}><Text style={styles.body}>{row.dateText}</Text></Pair>
              <Pair label={t("host.picker.columns.confirmed")}><Count value={row.confirmed} /></Pair>
              <Pair label={t("host.picker.columns.gifts")}><Count value={row.gifts} /></Pair>
            </View>
            <RowActions row={row} archivedView={archivedView} operation={operation} onAction={onAction} />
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

/** Real table on a wide web screen, cards everywhere else. */
export function EventsTable(props: EventsTableProps): ReactNode {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= TABLE_FROM ? <Table {...props} /> : <Cards {...props} />;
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
