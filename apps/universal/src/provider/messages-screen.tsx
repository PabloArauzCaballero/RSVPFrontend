import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { ApiError } from "@rsvp/api-client";
import { caseVariables, libraryDefault, libraryFor, MESSAGE_LOCALES, renderMessage, TEMPLATE_MAX_CHARS, type MessageLocale, type MessageValues, type MessageVariable } from "@rsvp/forms/whatsapp";
import { Chip, useColors } from "@rsvp/ui";
import {
  isInboundCase, OFFERED_PER_CASE, OWN_TEMPLATES_PER_CASE, PROVIDER_MESSAGE_CASES, templateProblemDetails, useCreateMessageTemplate, useDeleteMessageTemplate, useProviderMessageTemplates,
  useReplaceMessageTemplate, useSetMessageTemplateDefault, useWhatsappTemplate,
  type LibraryMessageTemplate, type MessageTemplateList, type OwnMessageTemplate, type Provider, type ProviderMessageCase
} from "@rsvp/query-hooks";
import type { Translate } from "@rsvp/i18n";
import { useApiClient, useLocale, useT } from "../platform/providers";
import { MessagePicker } from "../messages/message-picker";
import { libraryChoices, type MessageChoice } from "../messages/model";
import { ActionButton, ChoiceGroup, ConfirmDialog, Field, FilterSelect, Notice, OverflowMenu, Section, SuccessNote, ToggleChip, useStyles } from "../host/ui";
import { PortalErrorNotice, PortalErrorState } from "./errors";
import { PortalScreen } from "./frame";
import { RowsSkeleton } from "./parts";
import { BusinessTemplateSection } from "./business-template-section";
import { unknownVariables, VariableButton } from "./product-editor/whatsapp-template-field";

/**
 * W4-3 · «Mis mensajes» (plan WhatsApp 04-12 §2.2, §2.5 and §2.6, provider-catalog 3.19.0): per case, DOne's library (read only, «Usar como
 * base»), the provider's own templates (create, edit with If-Match and a notice when somebody else changed it, delete with confirmation),
 * the default per case, «Ofrecer a mis clientes» (at most 3, inbound cases only) and the three languages, with a preview of the final text.
 * The business's general message (R2, `PUT …/whatsapp-template`) lives here too, unchanged: it is the implicit default of products and services.
 */

type Texts = Readonly<Partial<Record<MessageLocale, string>>>;
const NAME_MAX = 60;
const ALL_LOCALES = MESSAGE_LOCALES;

/** The UI language's text of a template, else the first one written (a provider may write only one language). */
export const textIn = (texts: Texts | undefined, locale: string): string => (texts?.[locale as MessageLocale] ?? ALL_LOCALES.map((key) => texts?.[key]).find((text): text is string => Boolean(text)) ?? "");

/** Sample values of the preview (never a real client, guest or celebration): the provider's own name and the namespace's examples. */
export function sampleValues(t: Translate, providerName: string): MessageValues {
  const names: readonly MessageVariable[] = ["producto", "version", "precio", "cantidad", "celebracion", "fecha", "ciudad", "entrega", "servicio", "cliente", "oferta", "invitados"];
  return { ...Object.fromEntries(names.map((name) => [name, t(`providerMessages.sample.${name}`)])), proveedor: providerName };
}

/** The template a case uses when the client (or the provider) picks nothing, as `/r` resolves it. */
export function effectiveDefault(list: MessageTemplateList | undefined, messageCase: ProviderMessageCase, hasBusiness: boolean): { readonly ref: string | null; readonly kind: "own" | "done" | "business" } {
  const ref = list?.defaults?.[messageCase];
  if (ref) return { ref, kind: ref.startsWith("own:") ? "own" : "done" };
  if (hasBusiness && (messageCase === "PROVIDER_INBOUND_PRODUCT" || messageCase === "PROVIDER_INBOUND_SERVICE")) return { ref: null, kind: "business" };
  return { ref: `done:${libraryDefault(messageCase).id}`, kind: "done" };
}

/**
 * DOne's templates of a case as the catalog serves them; when its answer carries none for the case (an older catalog), the shared core's
 * copy, which is the same library (parity-tested against the backend's fixture).
 */
export function caseLibrary(list: MessageTemplateList | undefined, messageCase: ProviderMessageCase): readonly LibraryMessageTemplate[] {
  const served = (list?.library ?? []).filter((item) => item.case === messageCase);
  if (served.length) return served;
  return libraryFor("provider", messageCase).map((item) => ({ templateRef: `done:${item.id}`, id: item.id, version: item.version, case: messageCase, default: item.default, name: item.name, text: item.text }));
}

export interface EditorDraft { readonly name: string; readonly texts: Texts; readonly offer: boolean }
export type DraftProblem = { readonly kind: "name" } | { readonly kind: "noText" } | { readonly kind: "textLong"; readonly locale: MessageLocale } | { readonly kind: "unknownVariable"; readonly locale: MessageLocale; readonly variable: string };

/** Local checks before the catalog (which stays the judge: CONTACT_IN_TEXT is only decided there). */
export function draftProblems(draft: EditorDraft, messageCase: ProviderMessageCase): readonly DraftProblem[] {
  const found: DraftProblem[] = [];
  if (!draft.name.trim() || draft.name.trim().length > NAME_MAX) found.push({ kind: "name" });
  const written = ALL_LOCALES.filter((locale) => draft.texts[locale]?.trim());
  if (written.length === 0) found.push({ kind: "noText" });
  for (const locale of written) {
    const text = draft.texts[locale] ?? "";
    if (text.length > TEMPLATE_MAX_CHARS) found.push({ kind: "textLong", locale });
    const unknown = unknownVariables(text, messageCase)[0];
    if (unknown) found.push({ kind: "unknownVariable", locale, variable: unknown });
  }
  return found;
}

/** Only the languages that carry text are sent (`texts` takes 1 to 600 characters per language). */
export const cleanTexts = (texts: Texts): Texts => Object.fromEntries(ALL_LOCALES.flatMap((locale) => { const text = texts[locale]?.trim(); return text ? [[locale, text]] : []; }));

const localeOfField = (field: string | undefined): MessageLocale | undefined => ALL_LOCALES.find((locale) => field === `texts.${locale}`);

/** The catalog's refusal of a template, worded for the provider (null: the portal's generic notice words it better). */
export function templateErrorMessage(error: unknown, t: Translate, messageCase: ProviderMessageCase): { readonly text: string; readonly locale?: MessageLocale } | null {
  if (!(error instanceof ApiError)) return null;
  const code = error.problem?.code ?? "";
  const details = templateProblemDetails(error);
  const locale = localeOfField(details.field);
  const language = locale ? t(`providerMessages.languages.${locale}`) : "";
  if (code === "UNKNOWN_TEMPLATE_VARIABLE") {
    const allowed = details.allowed?.length ? details.allowed : caseVariables(messageCase).map((name) => `{${name}}`);
    return { text: t("providerMessages.errors.unknownVariable", { variable: details.variable ?? "", allowed: allowed.join(" ") }), ...(locale ? { locale } : {}) };
  }
  if (code === "CONTACT_IN_TEXT") return { text: t("providerMessages.errors.contactInText", { language, fragment: details.fragment ?? "" }), ...(locale ? { locale } : {}) };
  if (code === "TEMPLATE_LIMIT") return { text: t("providerMessages.errors.limit") };
  if (code === "TEMPLATE_OFFER_LIMIT") return { text: t("providerMessages.errors.offerLimit") };
  if (code === "TEMPLATE_VERSION_CONFLICT" || error.status === 412) return { text: t("providerMessages.errors.conflict") };
  if (error.status === 404 && code !== "PROVIDER_NOT_FOUND") return { text: t("providerMessages.errors.gone") };
  return null;
}
const isConflict = (error: unknown): boolean => error instanceof ApiError && (error.status === 412 || error.problem?.code === "TEMPLATE_VERSION_CONFLICT");

/** The editor of one own template (new, from DOne's base, or an existing one with its version for If-Match). */
function TemplateEditor({ provider, messageCase, start, offeredByOthers, list, onDone, onCancel, refetch }: {
  readonly provider: Provider; readonly messageCase: ProviderMessageCase; readonly start: { readonly template?: OwnMessageTemplate; readonly draft: EditorDraft };
  readonly offeredByOthers: number; readonly list: MessageTemplateList | undefined; readonly onDone: (message: string) => void; readonly onCancel: () => void; readonly refetch: () => Promise<MessageTemplateList | undefined>;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const uiLocale = useLocale() as MessageLocale;
  const client = useApiClient();
  const create = useCreateMessageTemplate(client, provider.id);
  const replace = useReplaceMessageTemplate(client, provider.id);
  const [draft, setDraft] = useState<EditorDraft>(start.draft);
  const [version, setVersion] = useState(start.template?.version);
  const [locale, setLocale] = useState<MessageLocale>(ALL_LOCALES.find((key) => start.draft.texts[key]) ?? uiLocale);
  const [problems, setProblems] = useState<readonly DraftProblem[]>([]);
  const [reloaded, setReloaded] = useState(false);
  const [trying, setTrying] = useState(false);
  const mutation = start.template ? replace : create;
  const busy = mutation.isPending;
  const inbound = isInboundCase(messageCase);
  const text = draft.texts[locale] ?? "";
  const language = (key: MessageLocale): string => t(`providerMessages.languages.${key}`);
  const update = (change: Partial<EditorDraft>): void => { setDraft((current) => ({ ...current, ...change })); setProblems([]); if (mutation.isError) mutation.reset(); };
  const setText = (value: string): void => update({ texts: { ...draft.texts, [locale]: value } });
  const insert = (variable: MessageVariable): void => { const token = `{${variable}}`; setText(text.length === 0 || text.endsWith(" ") ? `${text}${token}` : `${text} ${token}`); };

  const save = (): void => {
    if (busy) return;
    const found = draftProblems(draft, messageCase);
    setProblems(found);
    const first = found.find((problem) => "locale" in problem);
    if (first && "locale" in first) setLocale(first.locale);
    if (found.length) return;
    const body = { name: draft.name.trim(), texts: cleanTexts(draft.texts), offerToClients: inbound && draft.offer };
    const done = (): void => onDone(t("providerMessages.editor.saved"));
    if (start.template && version !== undefined) replace.mutate({ templateId: start.template.id, version, input: { ...body, case: messageCase } }, { onSuccess: done });
    else create.mutate({ ...body, case: messageCase }, { onSuccess: done });
  };
  // 412: somebody saved first. The fresh version is loaded under what was typed, and the notice says that saving replaces their change.
  const loadFresh = async (): Promise<void> => {
    const fresh = (await refetch())?.items.find((item) => item.id === start.template?.id);
    mutation.reset();
    if (fresh) { setVersion(fresh.version); setReloaded(true); }
  };
  const failure = templateErrorMessage(mutation.error, t, messageCase);
  const localProblem = (problem: DraftProblem): string => {
    switch (problem.kind) {
      case "name": return t("providerMessages.errors.name");
      case "noText": return t("providerMessages.errors.noText");
      case "textLong": return t("providerMessages.errors.textLong", { language: language(problem.locale), max: TEMPLATE_MAX_CHARS });
      case "unknownVariable": return t("providerMessages.errors.unknownVariable", { variable: problem.variable, allowed: caseVariables(messageCase).map((name) => `{${name}}`).join(" ") });
    }
  };
  const nameError = problems.some((problem) => problem.kind === "name") ? t("providerMessages.errors.name") : undefined;
  const fieldProblem = problems.find((problem) => "locale" in problem && problem.locale === locale);
  const fieldError = fieldProblem ? localProblem(fieldProblem) : failure?.locale === locale ? failure.text : undefined;
  const values = sampleValues(t, provider.name);
  const preview = text.trim() ? renderMessage(text, values, messageCase) : "";
  const offerDisabled = busy || (!draft.offer && offeredByOthers >= OFFERED_PER_CASE);
  const tryChoices: readonly MessageChoice[] = [
    ...(text.trim() ? [{ ref: "own:draft", source: "own" as const, name: draft.name.trim() || t("providerMessages.editor.newTitle"), text }] : []),
    ...libraryChoices(messageCase, locale)
  ];
  const defaultRef = list?.defaults?.[messageCase];

  return (
    <Section title={t(start.template ? "providerMessages.editor.editTitle" : "providerMessages.editor.newTitle")}>
      <View style={{ gap: spacing[4] }} testID="message-editor">
        <Field label={t("providerMessages.editor.name")} value={draft.name} onChange={(name) => update({ name })} maxLength={NAME_MAX} help={t("providerMessages.editor.nameHelp")} editable={!busy} {...(nameError ? { error: nameError } : {})} testID="message-name" />
        <ChoiceGroup<MessageLocale> label={t("providerMessages.editor.language")} value={locale} onChange={setLocale} disabled={busy}
          choices={ALL_LOCALES.map((key) => ({ value: key, label: t(draft.texts[key]?.trim() ? "providerMessages.editor.languageFilled" : "providerMessages.editor.languageEmpty", { language: language(key) }), testID: `message-locale-${key}` }))} />
        <Field label={t("providerMessages.editor.text", { language: language(locale) })} value={text} onChange={setText} multiline maxLength={TEMPLATE_MAX_CHARS} help={t("providerMessages.editor.textHelp")} editable={!busy} {...(fieldError ? { error: fieldError } : {})} testID="message-text" />
        <Text style={[styles.muted, { fontVariant: ["tabular-nums"] }]} testID="message-count">{t("providerMessages.editor.count", { count: text.length, max: TEMPLATE_MAX_CHARS })}</Text>
        <View role="group" aria-label={t("providerMessages.editor.variables")} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
          {caseVariables(messageCase).map((variable) => <VariableButton key={variable} variable={variable} disabled={busy || text.length >= TEMPLATE_MAX_CHARS} onPress={() => insert(variable)} />)}
        </View>
        <View role="group" aria-label={t("providerMessages.editor.preview")} style={{ gap: spacing[2], padding: spacing[4], borderRadius: radius.md, backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border }}>
          <Text style={styles.label}>{t("providerMessages.editor.preview")}</Text>
          <Text selectable style={preview ? styles.body : styles.muted} testID="message-preview" aria-live="polite" accessibilityLiveRegion="polite">{preview || t("providerMessages.editor.previewEmpty")}</Text>
        </View>
        <View style={{ alignSelf: "flex-start" }}>
          <ActionButton variant="secondary" icon="share" label={t("providerMessages.editor.tryPicker")} disabled={busy} onPress={() => setTrying(true)} testID="message-try" />
        </View>
        {inbound ? (
          <View style={{ gap: spacing[1] }}>
            <ToggleChip label={t("providerMessages.editor.offer")} on={draft.offer} disabled={offerDisabled} onPress={() => update({ offer: !draft.offer })} testID="message-offer" />
            <Text style={styles.muted}>{offerDisabled && !draft.offer && !busy ? t("providerMessages.own.offerFull", { max: OFFERED_PER_CASE }) : t("providerMessages.editor.offerHelp", { max: OFFERED_PER_CASE })}</Text>
          </View>
        ) : null}
        {problems.some((problem) => problem.kind === "noText") ? <Notice kind="error">{t("providerMessages.errors.noText")}</Notice> : null}
        {reloaded && !mutation.isError ? <Notice>{t("providerMessages.errors.conflictLoaded")}</Notice> : null}
        {mutation.isError ? (
          failure && !failure.locale ? (
            <Notice kind="error">
              <View style={{ gap: spacing[2] }} testID="message-error">
                <Text style={styles.body}>{failure.text}</Text>
                {isConflict(mutation.error) ? <View style={{ alignSelf: "flex-start" }}><ActionButton variant="secondary" icon="refresh" label={t("providerMessages.errors.conflictReload")} onPress={() => { void loadFresh(); }} testID="message-reload" /></View> : null}
              </View>
            </Notice>
          ) : failure ? null : <PortalErrorNotice error={mutation.error} onRetry={save} />
        ) : null}
        <View style={[styles.row, { gap: spacing[2] }]}>
          <ActionButton icon="check" label={busy ? t("providerMessages.editor.saving") : t("providerMessages.editor.save")} busy={busy} disabled={busy} onPress={save} testID="message-save" />
          <ActionButton icon="close" variant="secondary" label={t("providerMessages.editor.cancel")} disabled={busy} onPress={onCancel} testID="message-cancel" />
        </View>
      </View>
      <MessagePicker visible={trying} onClose={() => setTrying(false)} messageCase={messageCase} choices={tryChoices} defaultRef={text.trim() ? "own:draft" : defaultRef ?? null} values={values} phoneE164={null} editable={!inbound} testID="message-try-picker" />
    </Section>
  );
}

function Badges({ items }: { readonly items: readonly string[] }): ReactNode {
  return items.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>{items.map((item) => <Chip key={item} tone="yes">{item}</Chip>)}</View> : null;
}

/** One case: the default, the provider's own templates, DOne's library and (products) the business's general message. */
function CaseView({ provider, messageCase, list, hasBusiness, onEdit, onNote, onError }: {
  readonly provider: Provider; readonly messageCase: ProviderMessageCase; readonly list: MessageTemplateList; readonly hasBusiness: boolean;
  readonly onEdit: (start: { readonly template?: OwnMessageTemplate; readonly draft: EditorDraft }) => void; readonly onNote: (message: string) => void; readonly onError: (error: unknown) => void;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const uiLocale = useLocale();
  const client = useApiClient();
  const setDefault = useSetMessageTemplateDefault(client, provider.id);
  const replace = useReplaceMessageTemplate(client, provider.id);
  const remove = useDeleteMessageTemplate(client, provider.id);
  const [removing, setRemoving] = useState<OwnMessageTemplate | null>(null);
  const own = list.items.filter((item) => item.case === messageCase);
  const library = caseLibrary(list, messageCase);
  const inbound = isInboundCase(messageCase);
  const offered = own.filter((item) => item.offerToClients).length;
  const current = effectiveDefault(list, messageCase, hasBusiness);
  const busy = setDefault.isPending || replace.isPending || remove.isPending;
  const defaultDone = library.find((item) => item.templateRef === current.ref);
  const doneName = (item: LibraryMessageTemplate): string => item.name[uiLocale as MessageLocale] ?? item.name["es-BO"] ?? item.id;
  const defaultName = current.kind === "business" ? t("providerMessages.business.title")
    : current.kind === "own" ? `${own.find((item) => item.templateRef === current.ref)?.name ?? ""} (${t("providerMessages.defaultOwn")})`
      : `${defaultDone ? doneName(defaultDone) : current.ref ?? ""} (${t("providerMessages.defaultDone")})`;
  const makeDefault = (ref: string, name: string): void => setDefault.mutate({ messageCase, templateRef: ref }, { onSuccess: () => onNote(t("providerMessages.editor.defaultSaved", { name })), onError });
  const toggleOffer = (item: OwnMessageTemplate): void => replace.mutate({ templateId: item.id, version: item.version, input: { name: item.name, texts: item.texts, offerToClients: !item.offerToClients } }, {
    onSuccess: () => onNote(t(item.offerToClients ? "providerMessages.editor.unofferSaved" : "providerMessages.editor.offerSaved", { name: item.name })), onError
  });
  const card = { gap: spacing[2], padding: spacing[4], borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface } as const;
  const languages = (texts: Texts): string => ALL_LOCALES.filter((key) => texts[key]).map((key) => t(`providerMessages.languages.${key}`)).join(" · ");

  return (
    <View style={{ gap: spacing[6] }}>
      <View style={{ gap: spacing[2] }}>
        <Text style={styles.body}>{t(`providerMessages.cases.${messageCase}.help`)}</Text>
        <Text style={[styles.body, { fontWeight: "600" }]} testID="message-default-line">{t("providerMessages.defaultLine", { name: defaultName })}</Text>
      </View>

      <Section title={t("providerMessages.own.title")}>
        <View style={{ gap: spacing[3] }} testID="message-own">
          {own.length === 0 ? <Text style={styles.muted} testID="message-own-empty">{t("providerMessages.own.empty")}</Text> : (
            <View role="list" style={{ gap: spacing[3] }}>
              {own.map((item) => {
                const isDefault = current.ref === item.templateRef;
                return (
                  <View key={item.id} role="listitem" style={card} testID={`message-own-${item.id}`}>
                    <View style={[styles.row, { flexWrap: "nowrap", alignItems: "flex-start" }]}>
                      <Text accessibilityRole="header" aria-level={3} style={[styles.itemTitle, { flex: 1 }]}>{item.name}</Text>
                      <OverflowMenu label={t("providerMessages.own.menu", { name: item.name })} testID={`message-menu-${item.id}`} items={[
                        ...(isDefault ? [] : [{ key: "default", label: t("providerMessages.own.makeDefault"), disabled: busy, onPress: () => makeDefault(item.templateRef, item.name) }]),
                        ...(inbound ? [{ key: "offer", label: t(item.offerToClients ? "providerMessages.own.unoffer" : "providerMessages.own.offer"), disabled: busy || (!item.offerToClients && offered >= OFFERED_PER_CASE), onPress: () => toggleOffer(item) }] : []),
                        { key: "remove", label: t("providerMessages.own.remove"), destructive: true, disabled: busy, onPress: () => setRemoving(item) }
                      ]} />
                    </View>
                    <Badges items={[...(isDefault ? [t("providerMessages.defaultBadge")] : []), ...(inbound && item.offerToClients ? [t("providerMessages.offeredBadge")] : [])]} />
                    <Text style={styles.body} numberOfLines={3}>{textIn(item.texts, uiLocale)}</Text>
                    <Text style={styles.muted}>{t("providerMessages.languagesBadge", { list: languages(item.texts) })}</Text>
                    <View style={{ alignSelf: "flex-start" }}>
                      <ActionButton variant="secondary" icon="text" label={t("providerMessages.own.editShort")} accessibilityLabel={t("providerMessages.own.edit", { name: item.name })} disabled={busy}
                        onPress={() => onEdit({ template: item, draft: { name: item.name, texts: item.texts, offer: item.offerToClients } })} testID={`message-edit-${item.id}`} />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          {own.length >= OWN_TEMPLATES_PER_CASE ? <Text style={styles.muted} testID="message-own-limit">{t("providerMessages.own.limit", { max: OWN_TEMPLATES_PER_CASE })}</Text> : (
            <View style={{ alignSelf: "flex-start" }}>
              <ActionButton icon="plus" label={t("providerMessages.own.add")} disabled={busy} onPress={() => onEdit({ draft: { name: "", texts: {}, offer: false } })} testID="message-add" />
            </View>
          )}
        </View>
      </Section>

      <Section title={t("providerMessages.library.title")}>
        <View style={{ gap: spacing[3] }} testID="message-library">
          <Text style={styles.muted}>{t("providerMessages.library.intro")}</Text>
          <View role="list" style={{ gap: spacing[3] }}>
            {library.map((item) => {
              const name = doneName(item);
              const isDefault = current.ref === item.templateRef;
              return (
                <View key={item.templateRef} role="listitem" style={card} testID={`message-done-${item.id}`}>
                  <View style={[styles.row, { flexWrap: "nowrap", alignItems: "flex-start" }]}>
                    <Text accessibilityRole="header" aria-level={3} style={[styles.itemTitle, { flex: 1 }]}>{name}</Text>
                    {isDefault ? null : <OverflowMenu label={t("providerMessages.own.menu", { name })} testID={`message-done-menu-${item.id}`} items={[{ key: "default", label: t("providerMessages.own.makeDefault"), disabled: busy, onPress: () => makeDefault(item.templateRef, name) }]} />}
                  </View>
                  <Badges items={isDefault ? [t("providerMessages.defaultBadge")] : []} />
                  <Text style={styles.body} numberOfLines={4}>{textIn(item.text, uiLocale)}</Text>
                  <View style={{ alignSelf: "flex-start" }}>
                    <ActionButton variant="secondary" icon="copy" label={t("providerMessages.library.useBase", { name })} disabled={busy || own.length >= OWN_TEMPLATES_PER_CASE}
                      onPress={() => onEdit({ draft: { name: name.slice(0, NAME_MAX), texts: item.text, offer: false } })} testID={`message-base-${item.id}`} />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </Section>

      {messageCase === "PROVIDER_INBOUND_PRODUCT" ? (
        <View style={{ gap: spacing[2] }}>
          <Text style={styles.muted}>{t("providerMessages.business.intro")}</Text>
          <BusinessTemplateSection provider={provider} />
        </View>
      ) : null}

      <ConfirmDialog visible={Boolean(removing)} danger busy={remove.isPending} title={t("providerMessages.errors.removeTitle", { name: removing?.name ?? "" })} body={t("providerMessages.errors.removeBody")}
        confirmLabel={t("providerMessages.errors.removeConfirm")} confirmTestID="message-remove-confirm" cancelTestID="message-remove-cancel"
        onCancel={() => setRemoving(null)} onConfirm={() => { if (removing) remove.mutate(removing.id, { onSuccess: () => { setRemoving(null); onNote(t("providerMessages.editor.removed")); }, onError: (error) => { setRemoving(null); onError(error); } }); }} />
    </View>
  );
}

function Messages({ provider }: { readonly provider: Provider }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const list = useProviderMessageTemplates(client, provider.id);
  const business = useWhatsappTemplate(client, provider.id);
  const [messageCase, setMessageCase] = useState<ProviderMessageCase>("PROVIDER_INBOUND_PRODUCT");
  const [editing, setEditing] = useState<{ readonly template?: OwnMessageTemplate; readonly draft: EditorDraft } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  if (list.isPending) return <RowsSkeleton count={4} minHeight={96} />;
  if (list.isError) return <PortalErrorState error={list.error} onRetry={() => { void list.refetch(); }} />;
  const hasBusiness = Boolean(business.data?.template && Object.values(business.data.template).some(Boolean));
  const failed = failure ? templateErrorMessage(failure, t, messageCase) : null;
  const offeredByOthers = list.data.items.filter((item) => item.case === messageCase && item.offerToClients && item.id !== editing?.template?.id).length;
  return (
    <View style={{ gap: spacing[6] }} testID="provider-messages">
      {/* Six cases: above FILTER_SELECT_THRESHOLD a row of chips stops reading well, so the case is a select (a native <select> on the web). */}
      {editing ? <Text style={[styles.body, { fontWeight: "600" }]} testID="message-case-current">{t(`providerMessages.cases.${messageCase}.label`)}</Text> : (
        <View style={{ gap: spacing[1] }}>
          <Text style={styles.label}>{t("providerMessages.caseLabel")}</Text>
          <FilterSelect<ProviderMessageCase> label={t("providerMessages.caseLabel")} value={messageCase} onChange={(next) => { setMessageCase(next); setNote(null); setFailure(null); }}
            options={PROVIDER_MESSAGE_CASES.map((value) => ({ value, label: t(`providerMessages.cases.${value}.label`) }))} testID="message-case" />
        </View>
      )}
      {note ? <SuccessNote message={note} /> : null}
      {failure ? (failed ? <Notice kind="error"><Text testID="message-action-error">{failed.text}</Text></Notice> : <PortalErrorNotice error={failure} onRetry={() => { setFailure(null); void list.refetch(); }} />) : null}
      {editing ? (
        <TemplateEditor key={editing.template?.id ?? "new"} provider={provider} messageCase={messageCase} start={editing} offeredByOthers={offeredByOthers} list={list.data}
          onDone={(message) => { setEditing(null); setNote(message); }} onCancel={() => setEditing(null)} refetch={async () => (await list.refetch()).data} />
      ) : (
        <CaseView provider={provider} messageCase={messageCase} list={list.data} hasBusiness={hasBusiness}
          onEdit={(start) => { setNote(null); setFailure(null); setEditing(start); }} onNote={(message) => { setFailure(null); setNote(message); }} onError={(error) => { setNote(null); setFailure(error); void list.refetch(); }} />
      )}
    </View>
  );
}

export function MessagesScreen(): ReactNode {
  const t = useT();
  return <PortalScreen title={t("providerMessages.title")} intro={t("providerMessages.intro")} current="messages">{(provider) => <Messages provider={provider} />}</PortalScreen>;
}
