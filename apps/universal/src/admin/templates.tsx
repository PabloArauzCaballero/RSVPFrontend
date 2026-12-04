import { createElement, useRef, useState, type ReactNode, type Ref } from "react";
import { AccessibilityInfo, Platform, Pressable, Text, View, type TextInput } from "react-native";
import { design, themeFromTemplate, type PublicCelebrationView, type TemplateDocument } from "@rsvp/celebration-theme/model";
import { useAdminEventTypes, useAdminTemplates, useSaveTemplate, useTemplateTransition, type LayoutId, type SectionId, type Template, type TemplateInput, type TemplateTheme } from "@rsvp/query-hooks";
import type { Translate } from "@rsvp/i18n";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { spacing } from "@rsvp/design-tokens";
import { useColors } from "@rsvp/ui";
import { ChoiceGroup, ConfirmDialog, Field, FilterSelect, Notice, PageIntro, Section, useStyles } from "../host/ui";
import { RowsSkeleton } from "../provider/parts";
import { InvitationPreview } from "../host/invitation-preview";
import { AdminErrorNotice, AdminListError, Stack } from "./shared";
import { AdminScreen, useHeaderSlot } from "./admin-screen";
import { SECTION_IDS } from "./event-types";
import { useSingleMutation } from "../platform/single-flight";

/** E3 · Templates as rows: create, edit, publish and archive, with a live preview of the theme. */

const LAYOUTS: readonly LayoutId[] = ["classic", "minimal", "editorial", "festive", "corporate"];
const STYLES: readonly TemplateTheme["sectionStyle"][] = ["plain", "cards", "bands"];
const PALETTE_KEYS = ["canvas", "surface", "text", "accent", "muted"] as const;
const PREVIEW_HEIGHT = 480;
/** The colour codes template-media accepts in `Theme.palette`: `#RGB` or `#RRGGBB`. */
export const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
/** `#RGB` → `#RRGGBB`, the only form the system colour picker reads. */
export const sixDigits = (hex: string): string => (hex.length === 4 ? `#${hex.slice(1).split("").map((digit) => digit + digit).join("")}` : hex);

/** V88 · colours to tap on any device (the web adds the system picker). Named, so a screen reader says «Terracota», not a code. */
const SWATCHES = [
  { key: "ivory", hex: "#FFFBF4" }, { key: "white", hex: "#FFFFFF" }, { key: "charcoal", hex: "#302C28" }, { key: "cocoa", hex: "#6F665D" }, { key: "terracotta", hex: "#B5643C" },
  { key: "gold", hex: "#865E36" }, { key: "sage", hex: "#7D8F69" }, { key: "navy", hex: "#1F2A44" }, { key: "blush", hex: "#D8A7A0" }, { key: "burgundy", hex: "#6E1F2F" }
] as const;

/**
 * V88 · the v1 theme writes the font stack as CSS: the choice is among stacks every browser and phone already has, so the invitation never
 * waits for a font download. The name shown is the first family; a stack this list does not know stays as an option, marked as the current one.
 */
const FONT_STACKS: readonly { readonly stack: string; readonly kind: "serif" | "sans" | "mono" }[] = [
  { stack: "Georgia, serif", kind: "serif" }, { stack: "\"Times New Roman\", Times, serif", kind: "serif" }, { stack: "\"Palatino Linotype\", Palatino, serif", kind: "serif" },
  { stack: "Arial, sans-serif", kind: "sans" }, { stack: "Verdana, sans-serif", kind: "sans" }, { stack: "\"Trebuchet MS\", sans-serif", kind: "sans" }, { stack: "\"Courier New\", monospace", kind: "mono" }
];
// Seven stacks, plus the current one when it is not among them: few enough for a plain select (FilterSelect searches from eight on).
const familyOf = (stack: string): string => stack.split(",")[0]?.trim().replace(/^["']|["']$/g, "") || stack;

function FontSelect({ label, value, onChange, testID }: { readonly label: string; readonly value: string; readonly onChange: (stack: string) => void; readonly testID: string }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const options = FONT_STACKS.map((font) => ({ value: font.stack, label: t(`admin.templates.fontKinds.${font.kind}`, { name: familyOf(font.stack) }) }));
  const known = FONT_STACKS.some((font) => font.stack === value);
  return (
    <View style={{ gap: spacing[1], alignItems: "flex-start" }}>
      <Text style={styles.label}>{label}</Text>
      <FilterSelect label={label} value={value} onChange={onChange} options={known ? options : [{ value, label: t("admin.templates.fontKinds.current", { name: familyOf(value) }) }, ...options]} testID={testID} />
    </View>
  );
}

/**
 * V88 · one colour of the palette. Its sample is a button that opens a set of named colours to tap (iPhone, Android and web); the web adds the
 * system colour picker, and the code stays for whoever has one at hand.
 */
function ColourField({ name, value, onChange, testID, inputRef }: { readonly name: string; readonly value: string; readonly onChange: (hex: string) => void; readonly testID: string; readonly inputRef?: Ref<TextInput> }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const [open, setOpen] = useState(false);
  const valid = HEX.test(value);
  const current = valid ? sixDigits(value).toUpperCase() : "";
  return (
    <View style={{ gap: spacing[2] }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing[3] }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("admin.templates.colorPick", { name })} aria-expanded={open} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} testID={`${testID}-swatch`}
          style={{ width: 44, height: 44, marginTop: 22, borderRadius: 8, borderWidth: 1, borderColor: palette.fieldBorder, backgroundColor: valid ? value : "transparent", flexShrink: 0 }} />
        <View style={{ flex: 1 }}>
          <Field inputRef={inputRef} label={name} help={t("admin.templates.colorHelp")} value={value} maxLength={7} mono testID={testID} onChange={(text) => onChange(text.startsWith("#") || text === "" ? text.toUpperCase() : `#${text.toUpperCase()}`)}
            {...(valid ? {} : { error: t("admin.templates.colorInvalid") })} />
        </View>
      </View>
      {open ? (
        <View role="radiogroup" aria-label={t("admin.templates.colorPick", { name })} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }} testID={`${testID}-swatches`}>
          {SWATCHES.map((swatch) => {
            const chosen = current === swatch.hex;
            return (
              <Pressable key={swatch.key} accessibilityRole="radio" aria-checked={chosen} accessibilityState={{ checked: chosen }} accessibilityLabel={t(`admin.templates.swatches.${swatch.key}`)} onPress={() => { onChange(swatch.hex); setOpen(false); }}
                style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: swatch.hex, borderWidth: chosen ? 3 : 1, borderColor: chosen ? palette.text : palette.fieldBorder }} testID={`${testID}-swatch-${swatch.key}`} />
            );
          })}
          {Platform.OS === "web"
            ? createElement("input", { type: "color", value: valid ? sixDigits(value).toLowerCase() : "#000000", "aria-label": t("admin.templates.colorOther", { name }), "data-testid": `${testID}-picker`, onChange: (event: { readonly target: { readonly value: string } }) => onChange(event.target.value.toUpperCase()),
              style: { width: 44, height: 44, padding: 0, borderRadius: 8, border: `1px solid ${palette.fieldBorder}`, background: "transparent", cursor: "pointer" } })
            : null}
        </View>
      ) : null}
      {open ? <Text style={styles.muted}>{t("admin.templates.swatchesHelp")}</Text> : null}
    </View>
  );
}

/**
 * V88 · a template is offered by event type, so its tags are chosen among the ones the event types accept and read as those types' names
 * («Boda · Aniversario» for `wedding`). A tag no event type uses any more stays ticked under its own word, so saving never drops it.
 */
function TagChoices({ selected, onChange }: { readonly selected: readonly string[]; readonly onChange: (tags: readonly string[]) => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const locale = useLocale();
  const eventTypes = useAdminEventTypes(useApiClient());
  const namesByTag = new Map<string, string[]>();
  for (const type of eventTypes.data?.items ?? []) {
    const name = type.translations.find((translation) => translation.locale === locale)?.name ?? type.translations[0]?.name ?? type.code;
    for (const tag of type.compatibleTemplateTags) namesByTag.set(tag, [...(namesByTag.get(tag) ?? []), name]);
  }
  const tags = [...namesByTag.keys(), ...selected.filter((tag) => !namesByTag.has(tag))];
  const toggle = (tag: string): void => onChange(selected.includes(tag) ? selected.filter((item) => item !== tag) : [...selected, tag]);
  return (
    <View style={{ gap: spacing[2] }}>
      <Text style={styles.label}>{t("admin.templates.tags")}</Text>
      <Text style={styles.muted}>{t("admin.templates.tagsHelp")}</Text>
      {eventTypes.isPending ? <RowsSkeleton count={1} minHeight={44} trailing={false} /> : null}
      <AdminListError error={eventTypes.error} retryTestID="template-tags-retry" onRetry={() => { void eventTypes.refetch(); }} />
      {eventTypes.data && tags.length === 0 ? <Text style={styles.muted}>{t("admin.templates.tagsEmpty")}</Text> : null}
      <View style={styles.row}>
        {tags.map((tag) => (
          <Pressable key={tag} accessibilityRole="checkbox" aria-checked={selected.includes(tag)} onPress={() => toggle(tag)} style={[styles.option, selected.includes(tag) && styles.optionSelected]} testID={`template-tag-${tag}`}>
            <Text style={styles.body}>{namesByTag.get(tag)?.join(" · ") ?? tag}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const BLANK: TemplateInput = {
  name: "", description: "", eventTypeTags: [], layout: "classic",
  theme: { palette: { canvas: "#FFFBF4", surface: "#FFFFFF", text: "#302C28", accent: "#865E36", muted: "#6F665D" }, typography: { heading: "Georgia, serif", body: "Arial, sans-serif" }, sectionStyle: "plain" },
  sectionOrder: ["story", "schedule", "venues", "gallery", "faq", "rsvp"]
};

/** A sample celebration in the admin's language, so the preview shows every section the template places. */
export function sampleView(t: Translate, locale: string): PublicCelebrationView {
  return {
    celebrationId: "sample", slug: "sample", locale, availableLocales: [locale], eventType: { code: "SAMPLE", name: t("admin.templates.preview"), hostRoles: [] },
    enabledSections: [...SECTION_IDS], timeZone: "America/La_Paz", currency: "BOB", templateId: null,
    content: {
      title: t("admin.sample.title"), venueName: t("admin.sample.venue"), story: t("admin.sample.story"), dressCode: t("admin.sample.dressCode"),
      faq: [{ question: t("admin.sample.question"), answer: t("admin.sample.answer") }],
      schedule: [{ id: "a", title: t("admin.sample.ceremony"), startsAt: "2026-12-19T23:00:00.000Z" }, { id: "b", title: t("admin.sample.party"), startsAt: "2026-12-20T01:00:00.000Z" }],
      venues: [{ key: "v", kind: "ceremony", name: t("admin.sample.venue") }]
    },
    localTimes: {}, rsvpDeadline: null, publishedAt: null, version: 1
  };
}

const inputOf = (template: Template): TemplateInput => ({ name: template.name, description: template.description, eventTypeTags: template.eventTypeTags, layout: template.layout, theme: template.theme, sectionOrder: template.sectionOrder });

function Editor({ template, onSaved }: { readonly template: Template | undefined; readonly onSaved: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const locale = useLocale();
  const save = useSaveTemplate(client);
  const saveOnce = useSingleMutation(save);
  const transition = useTemplateTransition(client);
  const transitionOnce = useSingleMutation(transition);
  const [form, setForm] = useState<TemplateInput>(template ? inputOf(template) : BLANK);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const setTheme = (theme: Partial<TemplateTheme>): void => setForm((current) => ({ ...current, theme: { ...current.theme, ...theme } }));
  const toggle = (section: SectionId): void => setForm((current) => ({ ...current, sectionOrder: current.sectionOrder.includes(section) ? current.sectionOrder.filter((item) => item !== section) : [...current.sectionOrder, section] }));
  // V88-b · `#RGB` may be typed (the contract accepts it) but the theme engine reads only `#RRGGBB`: preview and save send six digits.
  const input: TemplateInput = { ...form, theme: { ...form.theme, palette: Object.fromEntries(Object.entries(form.theme.palette).map(([key, hex]) => [key, HEX.test(hex) ? sixDigits(hex).toUpperCase() : hex])) as TemplateTheme["palette"] } };
  const invalidColours = PALETTE_KEYS.filter((key) => !HEX.test(form.theme.palette[key]));
  const invalidMessage = t("admin.templates.coloursInvalid", { names: invalidColours.map((key) => t(`admin.templates.colors.${key}`)).join(", ") });
  const colourRefs = useRef<Partial<Record<(typeof PALETTE_KEYS)[number], TextInput | null>>>({});
  const [blocked, setBlocked] = useState(false);
  // The form holds exactly the TemplateDocument fields the theme engine reads.
  const preview = themeFromTemplate({ id: template?.id ?? "draft", ...input } as unknown as TemplateDocument, SECTION_IDS);
  // A colour code being typed is not saved half-way. «Guardar» never stays silent: it says why beside the result and moves the focus to the first wrong colour.
  const doSave = (): void => {
    const first = invalidColours[0];
    if (first) {
      setBlocked(true);
      // VoiceOver and TalkBack do not read a notice that appears (`role="alert"` is the web's): say it on every press, as the guest gift list does.
      AccessibilityInfo.announceForAccessibility(invalidMessage);
      const field = colourRefs.current[first];
      field?.focus();
      // On the web a field just above the fixed «Guardar» bar counts as visible and the browser does not scroll: centre it explicitly.
      (field as unknown as { scrollIntoView?: (options: ScrollIntoViewOptions) => void } | null | undefined)?.scrollIntoView?.({ block: "center" });
      return;
    }
    setBlocked(false);
    saveOnce({ target: template, input }, { onSuccess: onSaved });
  };
  useHeaderSlot({
    primary: { label: t("host.common.save"), onPress: doSave, testID: "save-template", busy: save.isPending },
    items: [
      ...(template?.status === "DRAFT" ? [{ key: "publish", label: t("admin.templates.publish"), onPress: () => transitionOnce({ target: template, action: "publish" }, { onSuccess: onSaved }) }] : []),
      ...(template && template.status !== "ARCHIVED" ? [{ key: "archive", label: t("admin.templates.archive"), onPress: () => setConfirmArchive(true), destructive: true }] : [])
    ]
  });
  return (
    <Section title={template ? t("admin.templates.edit", { name: template.name }) : t("admin.templates.new")}>
      {template ? <Text style={styles.muted}>{`${t(`admin.templates.status.${template.status}`)} · ${t("admin.templates.version", { version: template.version })}`}</Text> : null}
      <Field label={t("admin.templates.name")} value={form.name} onChange={(name) => setForm((current) => ({ ...current, name }))} testID="template-name" />
      <Field label={t("admin.templates.description")} value={form.description ?? ""} onChange={(description) => setForm((current) => ({ ...current, description }))} />
      <TagChoices selected={form.eventTypeTags} onChange={(eventTypeTags) => setForm((current) => ({ ...current, eventTypeTags }))} />
      <FilterSelect label={t("admin.templates.layout")} value={form.layout} onChange={(layout) => setForm((current) => ({ ...current, layout }))} options={LAYOUTS.map((value) => ({ value, label: t(`admin.templates.layouts.${value}`) }))} />
      <Text style={styles.label}>{t("admin.templates.palette")}</Text>
      {PALETTE_KEYS.map((key) => (
        <ColourField key={key} name={t(`admin.templates.colors.${key}`)} value={form.theme.palette[key]} onChange={(value) => setTheme({ palette: { ...form.theme.palette, [key]: value } })} testID={`template-colour-${key}`} inputRef={(input) => { colourRefs.current[key] = input; }} />
      ))}
      <FontSelect label={t("admin.templates.headingFont")} value={form.theme.typography.heading} onChange={(heading) => setTheme({ typography: { ...form.theme.typography, heading } })} testID="template-heading-font" />
      <FontSelect label={t("admin.templates.bodyFont")} value={form.theme.typography.body} onChange={(body) => setTheme({ typography: { ...form.theme.typography, body } })} testID="template-body-font" />
      <ChoiceGroup label={t("admin.templates.sectionStyle")} value={form.theme.sectionStyle} onChange={(sectionStyle) => setTheme({ sectionStyle })} choices={STYLES.map((value) => ({ value, label: t(`admin.templates.styles.${value}`) }))} />
      <Text style={styles.label}>{t("admin.templates.sectionOrder")}</Text>
      <View style={styles.row}>
        {SECTION_IDS.map((section) => (
          <Pressable key={section} accessibilityRole="checkbox" accessibilityLabel={t("admin.templates.include", { section: t(`celebration.sections.${section}`) })} aria-checked={form.sectionOrder.includes(section)} onPress={() => toggle(section)} style={[styles.option, form.sectionOrder.includes(section) && styles.optionSelected]}>
            <Text style={styles.body}>{t(`celebration.sections.${section}`)}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>{t("admin.templates.preview")}</Text>
      <View style={[styles.card, { height: PREVIEW_HEIGHT, overflow: "hidden", padding: 0 }]}><InvitationPreview theme={preview} view={sampleView(t, locale)} title={t("admin.templates.preview")} testID="admin-preview" /></View>
      {blocked && invalidColours.length ? <Notice kind="error"><Text role="alert" style={styles.body} testID="template-colours-invalid">{invalidMessage}</Text></Notice> : null}
      <AdminErrorNotice error={save.error ?? transition.error} onRetry={doSave} />
      {save.isSuccess || transition.isSuccess ? <Notice kind="success">{t("admin.saved")}</Notice> : null}
      <ConfirmDialog visible={confirmArchive} danger title={t("admin.templates.archive")} body={t("admin.templates.archiveConfirm")} confirmLabel={t("admin.templates.archive")}
        onCancel={() => setConfirmArchive(false)} onConfirm={() => { setConfirmArchive(false); if (template) transitionOnce({ target: template, action: "archive" }, { onSuccess: onSaved }); }} />
    </Section>
  );
}

/**
 * F4 b · a template whose theme is a design document v2. The v1 form (five colours, two font stacks) cannot edit it: the editor of
 * documents is F5. Until then the admin reads it (name, state, version, palettes, fonts, a live preview) and can still publish or
 * archive it, so a v2 row never breaks the screen (`theme.palette` does not exist on it).
 */
function DesignReader({ template, onSaved }: { readonly template: Template; readonly onSaved: () => void }): ReactNode {
  const styles = useStyles();
  const t = useT();
  const client = useApiClient();
  const locale = useLocale();
  const transition = useTemplateTransition(client);
  const transitionOnce = useSingleMutation(transition);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const preview = themeFromTemplate(template as unknown as TemplateDocument, SECTION_IDS);
  const document = preview.design;
  useHeaderSlot({
    items: [
      ...(template.status === "DRAFT" ? [{ key: "publish", label: t("admin.templates.publish"), onPress: () => transitionOnce({ target: template, action: "publish" }, { onSuccess: onSaved }) }] : []),
      ...(template.status !== "ARCHIVED" ? [{ key: "archive", label: t("admin.templates.archive"), onPress: () => setConfirmArchive(true), destructive: true }] : [])
    ]
  });
  return (
    <Section title={t("admin.templates.edit", { name: template.name })}>
      <Text style={styles.muted}>{`${t(`admin.templates.status.${template.status}`)} · ${t("admin.templates.version", { version: template.version })}`}</Text>
      <Notice><Text style={styles.body}>{t("admin.templates.designReadOnly")}</Text></Notice>
      {document ? <Text style={styles.body}>{t("admin.templates.designSummary", { heading: document.tokens.typography.heading.family, body: document.tokens.typography.body.family, pages: document.pages.length })}</Text> : null}
      <Text style={styles.label}>{t("admin.templates.palette")}</Text>
      <View style={styles.row}>
        {(["canvas", "surface", "text", "accent"] as const).map((key) => (
          <View key={key} accessibilityLabel={`${t(`admin.templates.colors.${key}`)} ${preview.palette[key]}`} style={{ width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: preview.palette.muted, backgroundColor: preview.palette[key] }} />
        ))}
      </View>
      <Text style={styles.label}>{t("admin.templates.preview")}</Text>
      <View style={[styles.card, { height: PREVIEW_HEIGHT, overflow: "hidden", padding: 0 }]}><InvitationPreview theme={preview} view={sampleView(t, locale)} title={t("admin.templates.preview")} testID="admin-preview" /></View>
      <AdminErrorNotice error={transition.error} onRetry={() => undefined} />
      {transition.isSuccess ? <Notice kind="success">{t("admin.saved")}</Notice> : null}
      <ConfirmDialog visible={confirmArchive} danger title={t("admin.templates.archive")} body={t("admin.templates.archiveConfirm")} confirmLabel={t("admin.templates.archive")}
        onCancel={() => setConfirmArchive(false)} onConfirm={() => { setConfirmArchive(false); transitionOnce({ target: template, action: "archive" }, { onSuccess: onSaved }); }} />
    </Section>
  );
}

export function TemplatesAdminScreen({ onNavigate }: { readonly onNavigate: (href: string) => void }): ReactNode {
  const t = useT();
  const client = useApiClient();
  const list = useAdminTemplates(client);
  const [editing, setEditing] = useState<string>("");
  const current = list.data?.items.find((item) => item.id === editing);
  return (
    <AdminScreen title={t("admin.templates.title")} current="templates" onNavigate={onNavigate}>
      <Stack>
      <PageIntro>{t("admin.templates.intro")}</PageIntro>
      {list.isPending ? <RowsSkeleton count={3} minHeight={72} trailing={false} /> : null}
      <AdminListError error={list.error} retryTestID="error-retry" onRetry={() => { void list.refetch(); }} />
      <FilterSelect label={t("admin.templates.title")} value={editing} onChange={setEditing}
        options={[{ value: "", label: t("admin.templates.new") }, ...(list.data?.items ?? []).map((item) => ({ value: item.id, label: `${item.name} · ${t(`admin.templates.status.${item.status}`)}` }))]} />
      {current && design.isDesignV2(current.theme)
        ? <DesignReader key={`${editing}-${current.version}`} template={current} onSaved={() => { void list.refetch(); }} />
        : <Editor key={`${editing}-${current?.version ?? 0}`} template={current} onSaved={() => { void list.refetch(); }} />}
      </Stack>
    </AdminScreen>
  );
}
