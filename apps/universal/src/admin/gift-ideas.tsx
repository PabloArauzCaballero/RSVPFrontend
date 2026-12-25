import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ApiError } from "@rsvp/api-client";
import { radius, spacing } from "@rsvp/design-tokens";
import { useEventTypes } from "@rsvp/query-hooks";
import {
  useAdminCategories, useAdminGiftIdeas, useConvertOwnCategory, useDecideOwnCategory, useOwnCategories, useSaveGiftIdea,
  type AdminGiftIdea, type OwnCategory, type OwnCategoryList, type ProviderCategory
} from "@rsvp/query-hooks/admin";
import { useColors } from "@rsvp/ui";
import { rebase } from "../host/gifts/own-gift";
import { ActionButton, ChoiceGroup, Field, Notice, PageIntro, ToggleChip, useStyles } from "../host/ui";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { useSingleFlight, useSingleMutation } from "../platform/single-flight";
import { AdminScreen, adminOnly, useHeaderSlot } from "./admin-screen";
import { ActiveChoice, CatalogList, NameFields, useDisplayName } from "./catalog";
import { EditorDialog } from "./editor-dialog";
import { EMPTY_IDEA, ideaDraftOf, ideaPatch, ideaBody, ideaProblems, type IdeaDraft } from "./gift-idea-form";
import { AdminErrorNotice, QueryBoundary, Stack } from "./shared";

/**
 * Carril D (D-11) · the gift ideas and, beside them, what hosts write with «Otro». The ideas are suggestions: a host can always write their own, so
 * this screen adds shortcuts for them and never a rule. Nothing is deleted: an idea is deactivated and whoever has it keeps it.
 */
type Showing = "ideas" | "queue";

/** Chips to tick; the ones ticked go first when the form opens, so what the idea already has is seen without searching. */
function ChipField({ label, help, options, value, onChange, testID }: { readonly label: string; readonly help: string; readonly options: readonly { readonly value: string; readonly label: string }[]; readonly value: readonly string[]; readonly onChange: (value: readonly string[]) => void; readonly testID: string }): ReactNode {
  const styles = useStyles();
  const [first] = useState(value);
  const ordered = [...options].sort((a, b) => Number(first.includes(b.value)) - Number(first.includes(a.value)) || a.label.localeCompare(b.label));
  return (
    <View role="group" accessibilityLabel={label} style={{ gap: spacing[2] }} testID={testID}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.muted}>{help}</Text>
      <View style={styles.row}>
        {ordered.map((option) => <ToggleChip key={option.value} label={option.label} on={value.includes(option.value)} onPress={() => onChange(value.includes(option.value) ? value.filter((code) => code !== option.value) : [...value, option.value])} testID={`${testID}-${option.value}`} />)}
      </View>
    </View>
  );
}

interface CategoryInUse { readonly category: string; readonly products: number; readonly published: number }

/** The refusals that name something of this form: which idea has the name, and which category cannot go and why. */
function IdeaError({ error, ideas, categoryName, onRetry }: { readonly error: unknown; readonly ideas: readonly AdminGiftIdea[]; readonly categoryName: (code: string) => string; readonly onRetry: () => void }): ReactNode {
  const t = useT();
  const display = useDisplayName();
  const problem = error instanceof ApiError ? error.problem : undefined;
  const details = (problem?.["details"] ?? {}) as { readonly code?: string; readonly categories?: readonly CategoryInUse[] };
  if (problem?.code === "GIFT_IDEA_NAME_TAKEN") {
    const other = ideas.find((idea) => idea.code === details.code);
    return <Notice kind="error" testID="idea-name-taken">{t(other && !other.active ? "admin.giftIdeas.nameTakenInactive" : "admin.giftIdeas.nameTaken", { name: other ? display(other.names, other.code) : details.code ?? "" })}</Notice>;
  }
  if (problem?.code === "GIFT_IDEA_CATEGORY_IN_USE") {
    return <Notice kind="error" testID="idea-category-in-use">{(details.categories ?? []).map((use) => t("admin.giftIdeas.categoryInUse", { count: use.products, category: categoryName(use.category) })).join(" ")}</Notice>;
  }
  if (problem?.code === "VERSION_CONFLICT") return <Notice kind="info" testID="idea-conflict">{t("admin.giftIdeas.conflict")}</Notice>;
  return <AdminErrorNotice error={error} onRetry={onRetry} />;
}

function IdeaEditor({ initial, ideas, onClose, onSaved }: { readonly initial: AdminGiftIdea | null; readonly ideas: readonly AdminGiftIdea[]; readonly onClose: () => void; readonly onSaved: () => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const client = useApiClient();
  const display = useDisplayName();
  const save = useSaveGiftIdea(client);
  const saveOnce = useSingleMutation(save);
  const categories = useAdminCategories(client);
  const eventTypes = useEventTypes(client, locale);
  const [state, setState] = useState(() => { const before = initial ? ideaDraftOf(initial) : EMPTY_IDEA; return { version: initial?.version ?? 0, before, draft: before }; });
  // Somebody else saved it while this was open: the fields not touched here take the new value and what was being written stays.
  if (initial && state.version < initial.version) { const fresh = ideaDraftOf(initial); setState({ version: initial.version, before: fresh, draft: rebase(state.before, state.draft, fresh) }); }
  const { draft } = state;
  const [tried, setTried] = useState(false);
  const set = <K extends keyof IdeaDraft>(key: K) => (value: IdeaDraft[K]): void => setState((current) => ({ ...current, draft: { ...current.draft, [key]: value } }));
  const problems = tried ? ideaProblems(draft) : {};
  const categoryName = (code: string): string => { const found = categories.data?.items.find((item) => item.code === code); return found ? display(found.names, code) : code; };
  const offered = (item: ProviderCategory): boolean => draft.categories.includes(item.code) || state.before.categories.includes(item.code) || (item.active && item.listingType !== "SERVICE");
  const known = (codes: readonly string[], options: readonly { readonly value: string; readonly label: string }[]) => [...options, ...codes.filter((code) => !options.some((option) => option.value === code)).map((code) => ({ value: code, label: code }))];
  const submit = (): void => {
    setTried(true);
    if (Object.keys(ideaProblems(draft)).length > 0) return;
    if (!initial) { saveOnce({ body: ideaBody(draft) }, { onSuccess: onSaved }); return; }
    const body = ideaPatch(state.before, draft);
    if (!body) { onSaved(); return; }
    saveOnce({ code: initial.code, version: state.version, body }, { onSuccess: onSaved });
  };
  return (
    <EditorDialog title={initial ? t("admin.common.editItem", { name: display(initial.names, initial.code) }) : t("admin.giftIdeas.new")} saveLabel={t("admin.common.save")} saveTestID="save-idea" busy={save.isPending} onSave={submit} onClose={onClose}
      notice={Object.keys(problems).length > 0 ? <Notice kind="error" testID="idea-check">{t("admin.giftIdeas.check")}</Notice> : <IdeaError error={save.error} ideas={ideas} categoryName={categoryName} onRetry={submit} />}>
      <NameFields names={draft.names} onChange={set("names")} {...(problems.names ? { errorFor: t(`admin.giftIdeas.${problems.names}`) } : {})} />
      <ChipField label={t("admin.giftIdeas.events")} help={t("admin.giftIdeas.eventsHelp")} testID="idea-events" value={draft.eventTypes} onChange={set("eventTypes")}
        options={known(state.before.eventTypes, (eventTypes.data?.items ?? []).map((type) => ({ value: type.code, label: type.name })))} />
      <ChipField label={t("admin.giftIdeas.categories")} help={t("admin.giftIdeas.categoriesHelp")} testID="idea-categories" value={draft.categories} onChange={set("categories")}
        options={known(state.before.categories, (categories.data?.items ?? []).filter(offered).map((item) => ({ value: item.code, label: display(item.names, item.code) })))} />
      <Field label={t("admin.giftIdeas.price")} help={t("admin.giftIdeas.priceHelp")} value={draft.price} onChange={set("price")} keyboardType="decimal-pad" testID="idea-price" {...(problems.price ? { error: t("admin.giftIdeas.priceInvalid") } : {})} />
      <Field label={t("admin.giftIdeas.order")} help={t("admin.giftIdeas.orderHelp")} value={draft.order} onChange={set("order")} keyboardType="number-pad" testID="idea-order" {...(problems.order ? { error: t("admin.giftIdeas.orderInvalid") } : {})} />
      <ActiveChoice value={draft.active} onChange={set("active")} />
      {initial && !draft.active ? <Notice testID="idea-inactive-note">{t("admin.giftIdeas.inactiveNote")}</Notice> : null}
    </EditorDialog>
  );
}

function QueueRow({ item, last, busy, disabled, onConvert, onDismiss }: { readonly item: OwnCategory; readonly last: boolean; readonly busy: "convert" | "dismiss" | null; readonly disabled: boolean; readonly onConvert: () => void; readonly onDismiss: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  return (
    <View role="listitem" testID={`own-${item.key}`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[3], paddingHorizontal: spacing[5], paddingVertical: spacing[4], borderBottomWidth: last ? 0 : 1, borderBottomColor: palette.border }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 2 }}>
        <Text style={styles.itemTitle}>{item.label}</Text>
        <Text style={styles.muted}>{t("admin.giftIdeas.queue.used", { count: item.celebrations })}</Text>
      </View>
      <View style={[styles.row, { flexShrink: 1 }]}>
        <ActionButton icon="plus" label={t("admin.giftIdeas.queue.convert")} accessibilityLabel={t("admin.giftIdeas.queue.convertFor", { name: item.label })} busy={busy === "convert"} disabled={disabled} onPress={onConvert} testID={`convert-${item.key}`} />
        <ActionButton variant="secondary" icon="close" label={t("admin.giftIdeas.queue.dismiss")} accessibilityLabel={t("admin.giftIdeas.queue.dismissFor", { name: item.label })} busy={busy === "dismiss"} disabled={disabled} onPress={onDismiss} testID={`dismiss-${item.key}`} />
      </View>
    </View>
  );
}

/** What just happened with a text, and the one useful next step: complete the idea, turn on the one that was off, or take the dismissal back. */
type Outcome =
  | { readonly kind: "converted" | "linked" | "activated"; readonly name: string; readonly code: string }
  | { readonly kind: "inactive"; readonly name: string; readonly item: Convertible }
  | { readonly kind: "dismissed"; readonly name: string; readonly key: string };
type Convertible = Pick<OwnCategory, "key" | "label">;

/** The writes of the queue and what came of the last one; `onStart` lets the screen take back an older answer («Guardado»), so only the latest is read. It lives above the list because the answer is drawn by the frame, not beside a row that may be gone. */
function useQueueActions(onStart: () => void) {
  const client = useApiClient();
  const convert = useConvertOwnCategory(client);
  const decide = useDecideOwnCategory(client);
  // One write at a time for the whole queue: a quick second touch, on this row or another, does nothing (and does not lose the first answer).
  const flight = useSingleFlight();
  const once = (run: Parameters<typeof flight>[0]): void => flight((release) => { onStart(); run(release); });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const clear = (): void => { setOutcome(null); convert.reset(); decide.reset(); };
  const toIdea = (item: Convertible, activate = false): void => once((release) => {
    // «Activarla y usarla» stays in place, busy, until there is an answer: the row it speaks of may be far away.
    if (!activate) setOutcome(null);
    decide.reset();
    convert.mutate({ key: item.key, label: item.label, activate }, {
      onSuccess: ({ code, result }) => setOutcome(result === "inactive" ? { kind: "inactive", name: item.label, item } : { kind: result === "created" ? "converted" : activate ? "activated" : "linked", name: item.label, code }),
      onSettled: release
    });
  });
  const dismiss = (item: OwnCategory): void => once((release) => {
    setOutcome(null); convert.reset();
    decide.mutate({ key: item.key, decision: "DISMISSED" }, { onSuccess: () => setOutcome({ kind: "dismissed", name: item.label, key: item.key }), onSettled: release });
  });
  const undo = (key: string): void => once((release) => decide.mutate({ key, decision: "REOPENED" }, { onSuccess: () => setOutcome(null), onSettled: release }));
  const busy = (key: string): "convert" | "dismiss" | null => (convert.isPending && convert.variables?.key === key ? "convert" : decide.isPending && decide.variables?.key === key ? "dismiss" : null);
  return { outcome, error: convert.error ?? decide.error, writing: convert.isPending || decide.isPending, busy, toIdea, dismiss, undo, clear };
}
type QueueActions = ReturnType<typeof useQueueActions>;

/** Always in sight, however far down the queue the touched row was: the frame keeps it above the fixed bar of a phone, or in the header from 960 px. */
function QueueStatus({ actions, onEdit, onReload }: { readonly actions: QueueActions; readonly onEdit: (code: string) => void; readonly onReload: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const { outcome, error, writing } = actions;
  if (error) return <View testID="queue-error"><AdminErrorNotice error={error} onReload={() => { actions.clear(); onReload(); }} /></View>;
  if (!outcome) return null;
  return (
    <Notice kind={outcome.kind === "inactive" ? "info" : "success"} testID="queue-outcome">
      <Text style={styles.body}>{t(`admin.giftIdeas.queue.${outcome.kind}`, { name: outcome.name })}</Text>
      {outcome.kind === "dismissed" ? <ActionButton variant="secondary" label={t("admin.giftIdeas.queue.undo")} busy={writing} onPress={() => actions.undo(outcome.key)} testID="queue-undo" />
        : outcome.kind === "inactive" ? <ActionButton variant="secondary" label={t("admin.giftIdeas.queue.activate")} busy={writing} onPress={() => actions.toIdea(outcome.item, true)} testID="queue-activate" />
          : <ActionButton variant="secondary" label={t("admin.giftIdeas.queue.complete")} onPress={() => onEdit(outcome.code)} testID="queue-complete" />}
    </Notice>
  );
}

function Queue({ list, actions }: { readonly list: { readonly isPending: boolean; readonly error: unknown; readonly data: OwnCategoryList | undefined; readonly refetch: () => unknown }; readonly actions: QueueActions }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const withheld = list.data?.withheld ?? 0;
  const items = list.data?.items ?? [];
  return (
    <View style={{ gap: spacing[4] }}>
      <Text style={styles.body}>{t("admin.giftIdeas.queue.intro")}</Text>
      <QueryBoundary query={list} emptyTitle={t("admin.common.allClearTitle")} empty={t("admin.giftIdeas.queue.empty")} illustration="nothingPending">
        {() => (
          <View role="list" style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.lg, backgroundColor: palette.surface, overflow: "hidden" }}>
            {items.map((item, index) => <QueueRow key={item.key} item={item} last={index === items.length - 1} disabled={actions.writing} busy={actions.busy(item.key)} onConvert={() => actions.toIdea(item)} onDismiss={() => actions.dismiss(item)} />)}
          </View>
        )}
      </QueryBoundary>
      {withheld > 0 ? <Text style={styles.muted} testID="queue-withheld">{t("admin.giftIdeas.queue.withheld", { count: withheld })}</Text> : null}
    </View>
  );
}

function GiftIdeasHeader({ onNew }: { readonly onNew: () => void }): null {
  const t = useT();
  useHeaderSlot({ primary: { label: t("admin.giftIdeas.new"), icon: "plus", onPress: onNew, testID: "new-idea" } });
  return null;
}

function GiftIdeasScreenContent({ onNavigate }: { readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const display = useDisplayName();
  const ideas = useAdminGiftIdeas(client);
  const queue = useOwnCategories(client);
  const [view, setView] = useState<Showing>("ideas");
  const [editing, setEditing] = useState<{ readonly code: string | null } | null>(null);
  const [saved, setSaved] = useState(false);
  const actions = useQueueActions(() => setSaved(false));
  const items = ideas.data?.items ?? [];
  const current = editing?.code ? items.find((item) => item.code === editing.code) ?? null : null;
  const open = (code: string | null): void => { setSaved(false); actions.clear(); setEditing({ code }); };
  // «Guardado» goes with the rest: the row that was edited may be far down the list too.
  const status = saved ? <Notice kind="success" testID="idea-saved">{t("admin.saved")}</Notice>
    : view === "queue" && (actions.outcome || actions.error) ? <QueueStatus actions={actions} onEdit={open} onReload={() => { void queue.refetch(); }} /> : null;
  const waiting = queue.data?.total ?? 0;
  const detail = (idea: AdminGiftIdea): string => [
    t("admin.giftIdeas.products", { count: idea.products }),
    idea.eventTypes.length === 0 ? t("admin.giftIdeas.everyEvent") : t("admin.giftIdeas.eventCount", { count: idea.eventTypes.length }),
    ...(idea.names["en-US"] ? [] : [t("admin.giftIdeas.noEnglish")])
  ].join(" · ");
  return (
    <AdminScreen title={t("admin.giftIdeas.title")} current="giftIdeas" onNavigate={onNavigate} status={status}>
      <GiftIdeasHeader onNew={() => open(null)} />
      <Stack>
        <PageIntro>{t("admin.giftIdeas.intro")}</PageIntro>
        <ChoiceGroup label={t("admin.common.filter")} value={view} onChange={(next) => { setSaved(false); actions.clear(); setView(next); }}
          choices={[{ value: "ideas", label: t("admin.giftIdeas.tabIdeas"), testID: "view-ideas" }, { value: "queue", label: waiting > 0 ? t("admin.giftIdeas.tabQueueCount", { count: waiting }) : t("admin.giftIdeas.tabQueue"), testID: "view-queue" }]} />
        {view === "queue" ? <Queue list={queue} actions={actions} /> : (
          <QueryBoundary query={ideas} empty={t("admin.giftIdeas.empty")}>
            {(data) => <CatalogList rows={data.items.map((idea) => ({ key: idea.code, name: display(idea.names, idea.code), detail: detail(idea), active: idea.active }))} countLabel={(count) => t("admin.giftIdeas.count", { count })} onOpen={open} />}
          </QueryBoundary>
        )}
        {/* An idea just made from the queue is opened once the list brings it. */}
        {editing && (editing.code === null || current) ? <IdeaEditor key={editing.code ?? "new"} initial={current} ideas={items} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setSaved(true); }} /> : null}
      </Stack>
    </AdminScreen>
  );
}

export const GiftIdeasScreen = adminOnly(GiftIdeasScreenContent);
