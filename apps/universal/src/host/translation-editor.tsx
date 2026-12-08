import { useState, type ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { design as designModel } from "@rsvp/celebration-theme/model";
import { spacing } from "@rsvp/design-tokens";
import { guestLocales } from "@rsvp/i18n";
import { useAutoTranslations, useCelebrationDesign, useEditCelebration, type AutoTranslatedLocale, type Celebration, type CelebrationAutoTranslations, type TranslationStatus } from "@rsvp/query-hooks";
import { useColors } from "@rsvp/ui";
import { useApiClient, useT } from "../platform/providers";
import { CelebrationScreen, type ScreenProps } from "./gate";
import { asRecord, asRecords, asText, scheduleDraft } from "./content-draft";
import { useSingleFlight } from "../platform/single-flight";
import { LIMITS, overLimit } from "./limits";
import { useSaveHeader } from "./save-bar";
import { ActionButton, ChoiceGroup, ConfirmDialog, Field, Notice, ToggleChip, useStyles } from "./ui";

/**
 * L7 · «Idiomas». Owner decision (30/11): the host only CHOOSES the languages the invitation is offered in (es-BO, en-US, pt-BR) and its
 * main language; the server translates everything else by itself (L3, Celebration 1.15.0) and this screen shows how far it got.
 * Correcting one language by hand stays possible but secondary («Corregir traducción»): what the host writes there wins over the
 * machine and the server never overwrites it (`manualKeys`).
 * C13 · times are never translated. M7 · the design's headings, texts, quotes and button labels are corrected by block id.
 */

const TEXT_FIELDS = ["title", "subtitle", "story", "dressCode"] as const;
const BLOCKS = designModel.BLOCK_TRANSLATIONS_KEY;
type Overrides = Record<string, unknown>;
type TranslatableBlock = designModel.TranslatableBlock;

/** The translation of one design block in these overrides ("" when there is none). */
const blockValue = (overrides: Overrides, item: TranslatableBlock): string => asText(asRecord(asRecord(overrides[BLOCKS])[item.id])[item.key]);

export function translatableLocales(celebration: Pick<Celebration, "supportedLocales" | "defaultLocale">): string[] {
  return celebration.supportedLocales.filter((locale) => locale !== celebration.defaultLocale);
}

const filled = (value: unknown): boolean => asText(value).trim().length > 0;

/** How many of the texts that exist in the original already have a translation in this language. */
export function translationProgress(celebration: Pick<Celebration, "content" | "localTimes">, overrides: Overrides, designBlocks: readonly TranslatableBlock[] = []): { readonly done: number; readonly total: number } {
  const faq = asRecords(celebration.content["faq"]);
  const faqDraft = asRecords(overrides["faq"]);
  const labels = asRecord(overrides["scheduleLabels"]);
  const pairs: boolean[] = [
    ...TEXT_FIELDS.filter((field) => filled(celebration.content[field])).map((field) => filled(overrides[field])),
    ...faq.flatMap((item, index) => (["question", "answer"] as const).filter((part) => filled(item[part])).map((part) => filled(faqDraft[index]?.[part]))),
    ...scheduleDraft(celebration).filter((item) => item.title.trim()).map((item) => filled(asRecord(labels[item.id])["title"])),
    ...designBlocks.map((item) => filled(blockValue(overrides, item)))
  ];
  return { done: pairs.filter(Boolean).length, total: pairs.length };
}

/** Blank texts are not translations: a block keeps only what was written, and a block with nothing left is dropped. Ids the design no
 *  longer has stay (the published version may still show that block until the host publishes again); the page ignores the others. */
function cleanBlocks(value: unknown): Overrides | undefined {
  const entries = Object.entries(asRecord(value)).flatMap(([id, entry]): [string, Overrides][] => {
    const kept = Object.fromEntries(Object.entries(asRecord(entry)).filter(([, text]) => typeof text === "string" && text.trim()));
    return Object.keys(kept).length ? [[id, kept]] : [];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function clean(overrides: Overrides): Overrides {
  const withBlocks: Overrides = Object.hasOwn(overrides, BLOCKS) ? { ...overrides, [BLOCKS]: cleanBlocks(overrides[BLOCKS]) } : overrides;
  return Object.fromEntries(Object.entries(withBlocks).filter(([, value]) => (typeof value === "string" ? value.trim() : value !== undefined)));
}

/** How many characters past its limit a design text is, or null. */
const blockOverLimit = (value: string, item: TranslatableBlock): number | null => overLimit(value, item.max);

/** The machine's text for a top-level key: a correction field starts with it, so the host fixes one word instead of rewriting. */
const machineText = (auto: AutoTranslatedLocale | undefined, key: string): string => asText(auto?.content[key]);

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");

/**
 * A correction of one key. What equals the machine's text is not a correction: the key is dropped, so it never becomes a hand-written
 * translation (`manualKeys`) that the engine would stop updating. An emptied field keeps "" while editing and is dropped on save (`clean`),
 * which gives the key back to the machine.
 */
export function correct(overrides: Overrides, key: string, value: unknown, machine: unknown): Overrides {
  if (!same(value, machine)) return { ...overrides, [key]: value };
  const { [key]: _dropped, ...rest } = overrides;
  return rest;
}

/** The same for one design block: a block whose texts equal the machine's leaves `blocks`. */
export function correctBlock(overrides: Overrides, item: TranslatableBlock, value: string, machine: string): Overrides {
  const blocks = asRecord(overrides[BLOCKS]);
  const entry = { ...asRecord(blocks[item.id]), [item.key]: value };
  if (value === machine) delete entry[item.key];
  const { [item.id]: _old, ...others } = blocks;
  const next = Object.keys(entry).length ? { ...others, [item.id]: entry } : others;
  return correct(overrides, BLOCKS, Object.keys(next).length ? next : undefined, undefined);
}

/** What a correction field shows: the host's own text when the key is theirs (even emptied, while editing), else the machine's. */
const shown = (overrides: Overrides, key: string, machine: string): string => (Object.hasOwn(overrides, key) ? asText(overrides[key]) : machine);

function Corrections({ celebration, locale, auto, refetch, saved, onSaved, onBack }: {
  readonly celebration: Celebration; readonly locale: string; readonly auto: AutoTranslatedLocale | undefined; readonly refetch: () => void;
  readonly saved: boolean; readonly onSaved: (saved: boolean) => void; readonly onBack: () => void;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  const once = useSingleFlight();
  const client = useApiClient();
  const mutation = useEditCelebration(client, celebration.id);
  const [current, setCurrent] = useState<Overrides>(() => ({ ...(celebration.translations[locale] ?? {}) }));
  const set = (key: string, value: unknown, machine: unknown): void => { setCurrent((all) => correct(all, key, value, machine)); };
  const faq = asRecords(celebration.content["faq"]);
  // `faq` is one key: once the host corrects one answer, the whole list is theirs. The questions they did not touch keep what the guest
  // already reads (the machine's translation, else the original), never an empty string.
  const machineFaq = asRecords(auto?.content["faq"]);
  const ownFaq = Object.hasOwn(current, "faq");
  const faqBase = (position: number, part: "question" | "answer"): string => asText(asRecords(current["faq"])[position]?.[part]) || asText(machineFaq[position]?.[part]) || asText(faq[position]?.[part]);
  const faqDraft = asRecords(current["faq"]);
  const faqShown = (position: number, part: "question" | "answer"): string => asText((ownFaq ? faqDraft : machineFaq)[position]?.[part]);
  // Activity names follow the same rule: one key for all of them, starting from the machine's.
  const machineLabels = asRecord(auto?.content["scheduleLabels"]);
  const ownLabels = Object.hasOwn(current, "scheduleLabels");
  const labels = asRecord(current["scheduleLabels"]);
  const labelShown = (id: string): string => asText(asRecord((ownLabels ? labels : machineLabels)[id])["title"]);
  // The draft of the design is what the host is working on: its blocks are the ones a translation can follow.
  const design = useCelebrationDesign(client, celebration.id);
  const document = design.data?.document;
  const designBlocks = document && designModel.isDesignV2(document) ? designModel.translatableBlocks(document) : [];
  const machineBlock = (item: TranslatableBlock): string => asText(auto?.blocks[item.id]?.[item.key]);
  const ownBlock = (item: TranslatableBlock): boolean => Object.hasOwn(asRecord(asRecord(current[BLOCKS])[item.id]), item.key);
  const setBlock = (item: TranslatableBlock, value: string): void => { setCurrent((all) => correctBlock(all, item, value, machineBlock(item))); };
  const progress = translationProgress(celebration, current, designBlocks);

  const tooLong = Object.values(current).some((value) => typeof value === "string" && overLimit(value, LIMITS.translation) !== null)
    || designBlocks.some((item) => blockOverLimit(blockValue(current, item), item) !== null);
  const dirty = JSON.stringify(clean(current)) !== JSON.stringify(clean({ ...(celebration.translations[locale] ?? {}) }));
  // «Volver» with unsaved corrections asks first: leaving drops them (review of #266, the host lost what they typed without a word).
  const [leaving, setLeaving] = useState(false);
  const back = (): void => { if (dirty) setLeaving(true); else onBack(); };
  const save = (): void => {
    if (tooLong) return;
    onSaved(false);
    const cleaned = clean(current);
    once((release) => { mutation.mutateAsync({ target: celebration, patch: { translations: { [locale]: Object.keys(cleaned).length ? cleaned : null } } }).then(() => onSaved(true), () => undefined).finally(release); });
  };
  // The bar keeps to the save, its state and a server refusal: a too-long text is said next to its own field (inline error) and the save is
  // disabled. A second red notice in the fixed bar made it ~200 px tall at 375×667 and covered the very field being typed (review of #266).
  useSaveHeader({ dirty, saved, busy: mutation.isPending, disabled: tooLong, error: mutation.error, onReload: refetch, onSave: save, saveTestID: "save-translation" });
  const language = t(`celebration.language.${locale}`);
  return (
    <View style={{ gap: spacing[4], maxWidth: 720 }} testID="translation-corrections">
      <View style={{ alignSelf: "flex-start" }}><ActionButton icon="back" variant="secondary" label={t("host.translations.back")} onPress={back} testID="translation-back" /></View>
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.translations.correct.title", { language })}</Text>
        <Text style={styles.muted}>{t("host.translations.correct.intro", { language })}</Text>
        {/* «0 de 5 corregidos» read as a task left undone: the count only appears once there is something corrected by hand. */}
        {progress.done > 0 ? <Text style={styles.muted} testID="translation-progress">{t("host.translations.progress", progress)}</Text> : null}
      </View>
      {/* The design's headings and buttons are the most visible texts of the invitation: they come first. */}
      <DesignTexts blocks={designBlocks} unpublished={design.data?.hasUnpublishedChanges === true} loading={design.isPending && design.fetchStatus !== "idle"} failed={design.isError} onRetry={() => { void design.refetch(); }} value={(item) => (ownBlock(item) ? blockValue(current, item) : machineBlock(item))} onChange={setBlock} />
      {TEXT_FIELDS.map((field) => {
        const value = shown(current, field, machineText(auto, field));
        const over = overLimit(value, LIMITS.translation);
        return (
          <Field key={field} testID={`translation-field-${field}`} label={t(`host.translations.fields.${field}`)} value={value} onChange={(text) => set(field, text, machineText(auto, field))} multiline={field === "story"} {...(over !== null ? { error: t("host.limits.tooLong", { count: over, max: LIMITS.translation }) } : {})}
            help={asText(celebration.content[field]) ? t("host.translations.original", { text: asText(celebration.content[field]) }) : undefined} />
        );
      })}
      {faq.map((item, index) => (
        <View key={`faq-${index}`} style={{ gap: spacing[2] }}>
          <Text style={styles.label}>{t("host.translations.faqItem", { n: index + 1 })}</Text>
          {(["question", "answer"] as const).map((part) => (
            <Field key={part} label={t(`host.editor.extra.${part}`)} value={faqShown(index, part)} help={t("host.translations.original", { text: asText(item[part]) })}
              onChange={(value) => set("faq", faq.map((_original, position) => ({ question: faqBase(position, "question"), answer: faqBase(position, "answer"), ...(position === index ? { [part]: value } : {}) })), auto?.content["faq"])} />
          ))}
        </View>
      ))}
      {scheduleDraft(celebration).map((item, index) => (
        <Field key={item.id} label={t("host.translations.scheduleItem", { n: index + 1 })} value={labelShown(item.id)} help={t("host.translations.original", { text: item.title })}
          onChange={(value) => set("scheduleLabels", { ...(ownLabels ? labels : machineLabels), [item.id]: { title: value } }, auto?.content["scheduleLabels"])} />
      ))}
      <ConfirmDialog visible={leaving} still title={t("host.translations.leave.title")} body={t("host.translations.leave.body", { language })} confirmLabel={t("host.translations.leave.confirm")} cancelLabel={t("host.translations.leave.stay")} danger
        confirmTestID="translation-leave-confirm" cancelTestID="translation-leave-stay" onConfirm={() => { setLeaving(false); onBack(); }} onCancel={() => setLeaving(false)} />
    </View>
  );
}

/** M7 · the texts of the design, in reading order, each next to its original. Nothing is shown when the invitation has no design
 *  or its design has no text of its own; a design that cannot be loaded says so and leaves the rest of the screen usable. */
function DesignTexts({ blocks, unpublished, loading, failed, onRetry, value, onChange }: {
  readonly blocks: readonly TranslatableBlock[]; readonly unpublished: boolean; readonly loading: boolean; readonly failed: boolean; readonly onRetry: () => void;
  readonly value: (item: TranslatableBlock) => string; readonly onChange: (item: TranslatableBlock, value: string) => void;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  if (loading) return <Text style={styles.muted} accessibilityLiveRegion="polite">{t("host.translations.design.loading")}</Text>;
  if (failed) {
    return (
      <Notice kind="error">
        <Text style={styles.body}>{t("host.translations.design.failed")}</Text>
        <ActionButton icon="refresh" variant="secondary" label={t("host.common.retry")} onPress={onRetry} testID="translation-design-retry" />
      </Notice>
    );
  }
  if (!blocks.length) return null;
  const counts = new Map<string, number>();
  return (
    <View style={{ gap: spacing[3] }} testID="translation-design-texts">
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={3} style={styles.subtitle}>{t("host.translations.design.title")}</Text>
        <Text style={styles.muted}>{t("host.translations.design.intro")}</Text>
      </View>
      {/* The list follows the draft; guests see the published version until the host publishes again. */}
      {unpublished ? <Notice>{t("host.translations.design.unpublished")}</Notice> : null}
      {blocks.map((item) => {
        const n = (counts.get(item.type) ?? 0) + 1;
        counts.set(item.type, n);
        const current = value(item);
        const over = blockOverLimit(current, item);
        const max = item.max;
        return (
          <Field key={item.id} testID={`translation-block-${item.id}`} label={t(`host.translations.design.blocks.${item.type}`, { n })} value={current} onChange={(text) => onChange(item, text)}
            multiline={item.key === "text" && item.type !== "heading"} help={t("host.translations.original", { text: item.original })}
            {...(over !== null ? { error: t("host.limits.tooLong", { count: over, max }) } : {})} />
        );
      })}
    </View>
  );
}

/** The state a language reads as, from the engine's answer. Null when the screen cannot tell (an older server without the route). */
export function languageStatus(auto: CelebrationAutoTranslations | undefined, locale: string): TranslationStatus | null {
  if (!auto) return null;
  if (!auto.enabled) return "UNAVAILABLE";
  // A language the engine has not picked up yet (or does not write) has no entry: say nothing rather than a spinner that never stops.
  return auto.locales.find((entry) => entry.locale === locale)?.status ?? null;
}

/** Languages the host can offer: the three of 1.15.0, plus any older one the celebration already has (kept, never dropped silently). */
export function offeredLanguages(celebration: Pick<Celebration, "supportedLocales">): string[] {
  return [...guestLocales, ...celebration.supportedLocales.filter((code) => !(guestLocales as readonly string[]).includes(code))];
}

function Languages({ celebration, auto, refetch, saved, onSaved, onCorrect }: {
  readonly celebration: Celebration; readonly auto: CelebrationAutoTranslations | undefined; readonly refetch: () => void;
  readonly saved: boolean; readonly onSaved: (saved: boolean) => void; readonly onCorrect: (locale: string) => void;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  const once = useSingleFlight();
  const client = useApiClient();
  const mutation = useEditCelebration(client, celebration.id);
  const [languages, setLanguages] = useState<string[]>(() => [...celebration.supportedLocales]);
  const [main, setMain] = useState(celebration.defaultLocale);
  const offered = offeredLanguages(celebration);
  const chosen = offered.filter((code) => languages.includes(code));
  const dirty = main !== celebration.defaultLocale || [...languages].sort().join() !== [...celebration.supportedLocales].sort().join();
  // The main language is the one the host writes in: it is always offered, so its chip cannot be switched off.
  const toggle = (code: string): void => { if (code !== main) setLanguages((current) => (current.includes(code) ? current.filter((item) => item !== code) : [...current, code])); };
  const send = (): void => {
    onSaved(false);
    once((release) => { mutation.mutateAsync({ target: celebration, patch: { supportedLocales: chosen, defaultLocale: main } }).then(() => onSaved(true), () => undefined).finally(release); });
  };
  // The main language says what language the texts ARE in. Switching it does not translate anything: what the host wrote in Spanish becomes
  // «the English original» for every guest, and the engine translates from the wrong language. Say so before it reaches the guests (review of #266).
  const [confirmMain, setConfirmMain] = useState(false);
  const save = (): void => { if (main !== celebration.defaultLocale) setConfirmMain(true); else send(); };
  useSaveHeader({ dirty, saved, busy: mutation.isPending, error: mutation.error, onReload: refetch, onSave: save, saveTestID: "save-languages" });
  const translated = translatableLocales(celebration);
  const mainName = t(`celebration.language.${main}`);
  return (
    <View style={{ gap: spacing[5], maxWidth: 720 }}>
      <View style={{ gap: spacing[2] }} testID="language-choice">
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.translations.choose.title")}</Text>
        <Text style={styles.muted}>{t("host.translations.choose.body")}</Text>
        <View style={[styles.row, { flexWrap: "wrap", gap: spacing[2] }]}>
          {/* The main language reads as chosen and fixed («Español · principal»), not greyed out as if it were unavailable. */}
          {offered.map((code) => <ToggleChip key={code} testID={`language-${code}`} label={code === main ? t("host.translations.main.chip", { language: t(`celebration.language.${code}`) }) : t(`celebration.language.${code}`)} on={languages.includes(code)} locked={code === main} disabled={mutation.isPending} onPress={() => toggle(code)} />)}
        </View>
      </View>
      {/* What the host comes here to see (is it translated yet?) sits right under the choice, above the fold of a 375×667 phone. */}
      {translated.length ? <AutomaticStatus celebration={celebration} auto={auto} locales={translated} onCorrect={onCorrect} /> : <Notice>{t("host.translations.single")}</Notice>}
      {chosen.length > 1 ? (
        <View style={{ gap: spacing[2] }}>
          <ChoiceGroup label={t("host.translations.main.label")} value={main} onChange={setMain} disabled={mutation.isPending} choices={chosen.map((code) => ({ value: code, label: t(`celebration.language.${code}`) }))} />
          <Text style={styles.muted}>{t("host.translations.main.help")}</Text>
        </View>
      ) : null}
      <ConfirmDialog visible={confirmMain} still title={t("host.translations.main.confirm.title", { language: mainName })} body={t("host.translations.main.confirm.body", { language: mainName, from: t(`celebration.language.${celebration.defaultLocale}`) })}
        confirmLabel={t("host.translations.main.confirm.action", { language: mainName })} cancelLabel={t("host.translations.main.confirm.keep")} confirmTestID="main-language-confirm" cancelTestID="main-language-keep"
        onConfirm={() => { setConfirmMain(false); send(); }} onCancel={() => setConfirmMain(false)} />
    </View>
  );
}

/** How far the server got with each saved language, and the discreet way to correct one by hand. */
function AutomaticStatus({ celebration, auto, locales, onCorrect }: { readonly celebration: Celebration; readonly auto: CelebrationAutoTranslations | undefined; readonly locales: readonly string[]; readonly onCorrect: (locale: string) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const from = t(`celebration.language.${celebration.defaultLocale}`);
  return (
    <View style={{ gap: spacing[3] }} testID="translation-status">
      <View style={{ gap: spacing[1] }}>
        <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("host.translations.auto.title")}</Text>
        <Text style={styles.muted}>{t("host.translations.auto.body", { language: from })}</Text>
      </View>
      {auto && !auto.enabled ? <Notice>{t("host.translations.auto.disabled", { language: from })}</Notice> : null}
      {locales.map((code) => {
        const status = languageStatus(auto, code);
        const language = t(`celebration.language.${code}`);
        const corrected = (auto?.locales.find((entry) => entry.locale === code)?.manualKeys.length ?? 0) > 0;
        return (
          <View key={code} style={[styles.card, { gap: spacing[2] }]} testID={`translation-status-${code}`}>
            <View style={[styles.row, { justifyContent: "space-between", flexWrap: "wrap", gap: spacing[2] }]}>
              <Text style={[styles.body, { fontWeight: "600" }]}>{language}</Text>
              {status ? (
                <View accessibilityLiveRegion="polite" role="status" style={[styles.row, { gap: spacing[2] }]}>
                  {status === "TRANSLATING" ? <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><ActivityIndicator size="small" color={palette.textMuted} /></View> : null}
                  <Text style={styles.muted} testID={`translation-state-${code}`}>{t(`host.translations.auto.status.${status}`)}</Text>
                </View>
              ) : null}
            </View>
            {corrected ? <Text style={styles.muted}>{t("host.translations.auto.corrected")}</Text> : null}
            <View style={{ alignSelf: "flex-start" }}>
              <ActionButton variant="secondary" label={t("host.translations.correct.action")} accessibilityLabel={t("host.translations.correct.accessible", { language })} onPress={() => onCorrect(code)} testID={`translation-correct-${code}`} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function TranslationEditorScreen({ celebrationId, onNavigate, onChooseCelebration }: ScreenProps): ReactNode {
  const t = useT();
  const client = useApiClient();
  // The forms restart from the stored content after each save (keyed by version), so the confirmation lives here.
  const [saved, setSaved] = useState(false);
  const [correcting, setCorrecting] = useState<string | null>(null);
  const auto = useAutoTranslations(client, celebrationId);
  const open = (locale: string | null): void => { setSaved(false); setCorrecting(locale); };
  return (
    <CelebrationScreen celebrationId={celebrationId} onNavigate={onNavigate} {...(onChooseCelebration ? { onChooseCelebration } : {})} current="translations" editable title={t("host.translations.title")} intro={t("host.translations.intro")}>
      {({ celebration, refetch }) => {
        const autoData = auto.data?.celebrationId === celebration.id ? auto.data : undefined;
        return correcting && translatableLocales(celebration).includes(correcting)
          ? <Corrections key={`${celebration.version}-${correcting}`} celebration={celebration} locale={correcting} auto={autoData?.locales.find((entry) => entry.locale === correcting)} refetch={refetch} saved={saved} onSaved={setSaved} onBack={() => open(null)} />
          : <Languages key={celebration.version} celebration={celebration} auto={autoData} refetch={refetch} saved={saved} onSaved={setSaved} onCorrect={open} />;
      }}
    </CelebrationScreen>
  );
}
