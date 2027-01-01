import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { spacing, typography } from "@rsvp/design-tokens";
import { ApiError } from "@rsvp/api-client";
import { MESSAGE_LOCALES, TEMPLATE_MAX_CHARS, caseVariables, isMessageLocale, renderMessage, validateTemplateText, type MessageLocale } from "@rsvp/forms/whatsapp";
import {
  HOST_MESSAGE_CASES, HOST_TEMPLATE_LIMIT, HOST_TEMPLATE_NAME_MAX, HOST_TEMPLATE_PROBLEMS, useCreateHostMessageTemplate, useDeleteHostMessageTemplate, useHostMessageTemplates, useReplaceHostMessageTemplate, useSetHostMessageDefault,
  type HostLibraryTemplate, type HostMessageCase, type HostMessageTemplate
} from "@rsvp/query-hooks";
import { Chip, useColors } from "@rsvp/ui";
import { useApiClient, useLocale, useT } from "../../platform/providers";
import { siteOrigin } from "../../platform/site-origin";
import { CelebrationScreen, type ScreenProps } from "../gate";
import { ActionButton, ConfirmDialog, EmptyState, Field, Notice, useStyles } from "../ui";
import { BlockSkeleton, RetryNotice, StatusFilter, TextAction, useGuestsBack } from "./parts";

/**
 * W6-3 · «Mis mensajes» (plan WhatsApp 04-12 §2.2): the host's own WhatsApp templates per account (P-4), for every celebration, next to
 * DOne's library of the HOST_* cases. One default per case; a text per language (es-BO, en-US, pt-BR, at least one), only the case's
 * variables, and the host may write contact details (they write from their own WhatsApp). The preview uses sample data: the real text is
 * the one guest-rsvp confirms when WhatsApp opens.
 */

type Draft = { readonly id: string | null; readonly version: number; readonly name: string; readonly texts: Readonly<Record<MessageLocale, string>> };
/** The sample values of the preview (never a real guest's data); `{enlace}` is shown masked, as guest-rsvp shows it. */
const SAMPLE_VARIABLES = ["nombre", "anfitrion", "celebracion", "fecha", "hora", "lugar", "fechaLimite"] as const;
const EMPTY_TEXTS: Readonly<Record<MessageLocale, string>> = { "es-BO": "", "en-US": "", "pt-BR": "" };

const pick = (texts: Readonly<Partial<Record<string, string>>>, locale: MessageLocale): string => texts[locale] ?? Object.values(texts).find((text): text is string => typeof text === "string") ?? "";

/** The problems of a draft before it is sent, in the order the person reads the form. */
export function draftProblems(messageCase: HostMessageCase, draft: Draft): { readonly name?: "nameRequired"; readonly texts?: "textRequired"; readonly byLocale: Partial<Record<MessageLocale, { readonly kind: "tooLong" } | { readonly kind: "unknownVariable"; readonly variable: string; readonly allowed: readonly string[] }>> } {
  const byLocale: Partial<Record<MessageLocale, { readonly kind: "tooLong" } | { readonly kind: "unknownVariable"; readonly variable: string; readonly allowed: readonly string[] }>> = {};
  for (const locale of MESSAGE_LOCALES) {
    const text = draft.texts[locale];
    if (text.trim() === "") continue;
    const checked = validateTemplateText(messageCase, locale, text);
    if (!checked.ok) byLocale[locale] = checked.code === "UNKNOWN_TEMPLATE_VARIABLE" ? { kind: "unknownVariable", variable: checked.variable, allowed: checked.allowed } : { kind: "tooLong" };
  }
  return {
    ...(draft.name.trim() === "" ? { name: "nameRequired" as const } : {}),
    ...(MESSAGE_LOCALES.every((locale) => draft.texts[locale].trim() === "") ? { texts: "textRequired" as const } : {}),
    byLocale
  };
}

function Editor({ messageCase, draft, onChange, onCancel, onSaved, onStale, ownCount }: { readonly messageCase: HostMessageCase; readonly draft: Draft; readonly onChange: (draft: Draft) => void; readonly onCancel: () => void; readonly onSaved: () => void; readonly onStale: (templateId: string) => void; readonly ownCount: number }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const client = useApiClient();
  const appLocale = useLocale();
  const create = useCreateHostMessageTemplate(client);
  const replace = useReplaceHostMessageTemplate(client);
  const [tried, setTried] = useState(false);
  const [focused, setFocused] = useState<MessageLocale>(isMessageLocale(appLocale) ? appLocale : "es-BO");
  const problems = draftProblems(messageCase, draft);
  const invalid = Boolean(problems.name || problems.texts || Object.keys(problems.byLocale).length);
  const error = create.error ?? replace.error;
  const code = error instanceof ApiError ? error.problem?.code : undefined;
  const busy = create.isPending || replace.isPending;
  const sample = { ...Object.fromEntries(SAMPLE_VARIABLES.map((variable) => [variable, t(`hostMessages.messages.sample.${variable}`)])), enlace: `${siteOrigin()}/c/…/rsvp/•••` };
  const previewLocale = draft.texts[focused].trim() ? focused : MESSAGE_LOCALES.find((locale) => draft.texts[locale].trim()) ?? focused;
  const preview = draft.texts[previewLocale].trim() ? renderMessage(draft.texts[previewLocale], sample, messageCase) : "";
  const save = (): void => {
    setTried(true);
    if (invalid || busy) return;
    const texts = Object.fromEntries(MESSAGE_LOCALES.filter((locale) => draft.texts[locale].trim()).map((locale) => [locale, draft.texts[locale].trim()]));
    const body = { name: draft.name.trim(), texts };
    const templateId = draft.id;
    // 412: someone saved this template elsewhere. The editor takes the version saved now (its words and its version), so «revísalo y vuelve
    // a guardar» is true: the next «Guardar» sends the new version in If-Match instead of failing again with the old one.
    if (templateId) replace.mutate({ templateId, version: draft.version, body }, { onSuccess: onSaved, onError: (failure) => { if (failure instanceof ApiError && failure.problem?.code === HOST_TEMPLATE_PROBLEMS.stale) onStale(templateId); } });
    else create.mutate({ case: messageCase, ...body }, { onSuccess: onSaved });
  };
  const textError = (locale: MessageLocale): string | undefined => {
    const problem = problems.byLocale[locale];
    if (!problem) return undefined;
    return problem.kind === "unknownVariable" ? t("hostMessages.messages.unknownVariable", { variable: problem.variable, allowed: problem.allowed.join(" ") }) : t("hostMessages.messages.tooLong", { max: TEMPLATE_MAX_CHARS, count: draft.texts[locale].length });
  };
  const serverError = code === HOST_TEMPLATE_PROBLEMS.stale ? t("hostMessages.messages.stale") : code === HOST_TEMPLATE_PROBLEMS.limit ? t("hostMessages.messages.limit") : error ? t("hostMessages.messages.saveError") : undefined;
  return (
    <View style={[styles.card, { maxWidth: 720, gap: spacing[4] }]} testID="message-editor">
      <Text accessibilityRole="header" style={styles.subtitle}>{draft.id ? t("hostMessages.messages.edit") : t("hostMessages.messages.create")}</Text>
      <Field label={t("hostMessages.messages.name")} value={draft.name} onChange={(name) => onChange({ ...draft, name })} help={t("hostMessages.messages.nameHelp")} maxLength={HOST_TEMPLATE_NAME_MAX} error={tried && problems.name ? t("hostMessages.messages.nameRequired") : undefined} testID="message-name" />
      <Text style={styles.muted}>{t("hostMessages.messages.textHelp")}</Text>
      {MESSAGE_LOCALES.map((locale) => (
        <View key={locale} style={{ gap: spacing[1] }}>
          <Field label={t("hostMessages.messages.textFor", { language: t(`hostMessages.messages.languages.${locale}`) })} value={draft.texts[locale]} multiline
            onChange={(text) => { setFocused(locale); onChange({ ...draft, texts: { ...draft.texts, [locale]: text } }); }}
            error={textError(locale) ?? (tried && problems.texts && locale === MESSAGE_LOCALES[0] ? t("hostMessages.messages.textRequired") : undefined)} testID={`message-text-${locale}`} />
          <Text style={[styles.muted, { alignSelf: "flex-end", fontVariant: ["tabular-nums"], color: draft.texts[locale].length > TEMPLATE_MAX_CHARS ? palette.danger : palette.textMuted }]}>{`${draft.texts[locale].length}/${TEMPLATE_MAX_CHARS}`}</Text>
        </View>
      ))}
      <View style={{ gap: spacing[2] }}>
        <Text style={styles.label}>{t("hostMessages.messages.variables")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
          {caseVariables(messageCase).map((variable) => (
            <TextAction key={variable} label={`{${variable}}`} accessibilityLabel={t("hostMessages.messages.insert", { variable: `{${variable}}` })} testID={`message-insert-${variable}`}
              onPress={() => onChange({ ...draft, texts: { ...draft.texts, [focused]: `${draft.texts[focused]}${draft.texts[focused] && !draft.texts[focused].endsWith(" ") ? " " : ""}{${variable}}` } })} />
          ))}
        </View>
        <Text style={styles.body} testID="message-name-notice">{t("hostMessages.messages.nameNotice")}</Text>
      </View>
      {preview ? (
        <View style={{ gap: spacing[2] }}>
          <Text style={styles.label}>{t("hostMessages.messages.preview")} · {t(`hostMessages.messages.languages.${previewLocale}`)}</Text>
          <View aria-live="polite" accessibilityLiveRegion="polite" style={{ borderWidth: 1, borderColor: palette.border, borderRadius: 12, backgroundColor: palette.surfaceMuted, padding: spacing[4] }} testID="message-preview">
            <Text selectable style={[styles.body, { color: palette.text }]}>{preview}</Text>
          </View>
          <Text style={[styles.muted, { fontSize: typography.fontSize.sm }]}>{t("hostMessages.messages.previewNote")}</Text>
        </View>
      ) : null}
      {serverError ? <Notice kind="error"><Text accessibilityRole="alert" style={styles.body} testID="message-save-error">{serverError}</Text></Notice> : null}
      {!draft.id && ownCount >= HOST_TEMPLATE_LIMIT ? <Notice><Text style={styles.body}>{t("hostMessages.messages.limit")}</Text></Notice> : null}
      <View style={styles.row}>
        <ActionButton icon="check" label={t("hostMessages.messages.save")} busy={busy} disabled={!draft.id && ownCount >= HOST_TEMPLATE_LIMIT} onPress={save} testID="message-save" />
        <ActionButton icon="close" variant="secondary" label={t("hostMessages.messages.cancel")} onPress={onCancel} testID="message-cancel" />
      </View>
    </View>
  );
}

function TemplateCard({ name, text, isDefault, onDefault, onEdit, onRemove, testID }: { readonly name: string; readonly text: string; readonly isDefault: boolean; readonly onDefault: () => void; readonly onEdit?: () => void; readonly onRemove?: () => void; readonly testID: string }): ReactNode {
  const t = useT();
  const styles = useStyles();
  return (
    <View role="listitem" style={[styles.card, { maxWidth: 720, gap: spacing[2] }]} testID={testID}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing[2] }}>
        <Text style={[styles.itemTitle, { flexShrink: 1 }]}>{name}</Text>
        {isDefault ? <Chip tone="yes">{t("hostMessages.messages.defaultBadge")}</Chip> : null}
      </View>
      <Text selectable style={styles.body} numberOfLines={6}>{text}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing[4] }}>
        {isDefault ? null : <TextAction label={t("hostMessages.messages.makeDefault")} accessibilityLabel={`${t("hostMessages.messages.makeDefault")}: ${name}`} onPress={onDefault} testID={`${testID}-default`} />}
        {onEdit ? <TextAction label={t("hostMessages.messages.edit")} accessibilityLabel={`${t("hostMessages.messages.edit")}: ${name}`} onPress={onEdit} testID={`${testID}-edit`} /> : null}
        {onRemove ? <TextAction label={t("hostMessages.messages.remove")} accessibilityLabel={`${t("hostMessages.messages.remove")}: ${name}`} onPress={onRemove} testID={`${testID}-remove`} /> : null}
      </View>
    </View>
  );
}

function MessagesBody(): ReactNode {
  const t = useT();
  const styles = useStyles();
  const client = useApiClient();
  const appLocale = useLocale();
  const locale: MessageLocale = isMessageLocale(appLocale) ? appLocale : "es-BO";
  const list = useHostMessageTemplates(client);
  const setDefault = useSetHostMessageDefault(client);
  const remove = useDeleteHostMessageTemplate(client);
  const [messageCase, setMessageCase] = useState<HostMessageCase>("HOST_INVITATION");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<HostMessageTemplate | null>(null);
  const [note, setNote] = useState("");
  if (list.isPending) return <View style={{ gap: spacing[3] }}><Text style={styles.muted}>{t("hostMessages.messages.loading")}</Text><BlockSkeleton /></View>;
  if (list.isError) return <RetryNotice error={list.error} onRetry={() => { void list.refetch(); }} />;
  const data = list.data;
  const own = data.items.filter((template) => template.case === messageCase);
  const library: readonly HostLibraryTemplate[] = data.library.filter((template) => template.case === messageCase);
  const defaultRef = data.defaults[messageCase] ?? library.find((template) => template.default)?.templateRef;
  // After a 412 the editor shows the template as it is saved now (or, if it was deleted meanwhile, keeps the words to save as a new one).
  const reload = (templateId: string): void => {
    void list.refetch().then(({ data: fresh }) => {
      const saved = fresh?.items.find((template) => template.id === templateId);
      setDraft((current) => (current?.id !== templateId ? current : saved ? { id: saved.id, version: saved.version, name: saved.name, texts: { ...EMPTY_TEXTS, ...saved.texts } } : { ...current, id: null, version: 0 }));
    });
  };
  const choose = (templateRef: string, name: string): void => { setNote(""); setDefault.mutate({ messageCase, templateRef }, { onSuccess: () => setNote(t("hostMessages.messages.madeDefault", { name })) }); };
  return (
    <View style={{ gap: spacing[4] }}>
      <StatusFilter label={t("hostMessages.messages.caseGroup")} value={messageCase} onChange={(value) => { setMessageCase(value as HostMessageCase); setDraft(null); setNote(""); }}
        options={HOST_MESSAGE_CASES.map((value) => ({ value, label: t(`hostMessages.cases.${value}`) }))} />
      {note ? <Notice kind="success"><Text accessibilityLiveRegion="polite" style={styles.body} testID="messages-note">{note}</Text></Notice> : null}
      {setDefault.isError || remove.isError ? <Notice kind="error"><Text accessibilityRole="alert" style={styles.body}>{t("hostMessages.messages.saveError")}</Text></Notice> : null}
      {draft ? <Editor messageCase={messageCase} draft={draft} onChange={setDraft} onCancel={() => setDraft(null)} onSaved={() => { setDraft(null); setNote(t("hostMessages.messages.saved")); }} onStale={reload} ownCount={own.length} /> : (
        <View style={{ alignSelf: "flex-start" }}><ActionButton icon="plus" label={t("hostMessages.messages.create")} onPress={() => { setNote(""); setDraft({ id: null, version: 0, name: "", texts: EMPTY_TEXTS }); }} testID="message-create" /></View>
      )}
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("hostMessages.messages.own")}</Text>
      {own.length === 0 ? <EmptyState illustration="hostMessages" title={t("hostMessages.messages.own")} body={t("hostMessages.messages.empty")} /> : (
        <View role="list" style={{ gap: spacing[3] }}>
          {own.map((template) => (
            <TemplateCard key={template.id} name={template.name} text={pick(template.texts, locale)} isDefault={template.templateRef === defaultRef} testID={`own-${template.id}`}
              onDefault={() => choose(template.templateRef, template.name)}
              onEdit={() => { setNote(""); setDraft({ id: template.id, version: template.version, name: template.name, texts: { ...EMPTY_TEXTS, ...template.texts } }); }}
              onRemove={() => setRemoving(template)} />
          ))}
        </View>
      )}
      <Text accessibilityRole="header" aria-level={2} style={styles.subtitle}>{t("hostMessages.messages.done")}</Text>
      <View role="list" style={{ gap: spacing[3] }}>
        {library.map((template) => (
          <TemplateCard key={template.id} name={pick(template.name, locale)} text={pick(template.text, locale)} isDefault={template.templateRef === defaultRef} testID={`done-${template.id}`}
            onDefault={() => choose(template.templateRef, pick(template.name, locale))} />
        ))}
      </View>
      <ConfirmDialog visible={removing !== null} danger title={t("hostMessages.messages.removeTitle", { name: removing?.name ?? "" })} body={t("hostMessages.messages.removeBody")} confirmLabel={t("hostMessages.messages.remove")}
        busy={remove.isPending} onCancel={() => setRemoving(null)}
        onConfirm={() => { const target = removing; setRemoving(null); if (target) remove.mutate(target.id, { onSuccess: () => setNote(t("hostMessages.messages.removed")) }); }} />
    </View>
  );
}

export function HostMessagesScreen(props: ScreenProps): ReactNode {
  const t = useT();
  const back = useGuestsBack(props.celebrationId, props.onNavigate);
  return (
    <CelebrationScreen {...props} back={back} current="guests" art="hostMessages" title={t("hostMessages.messages.title")} intro={t("hostMessages.messages.intro")}>
      {() => <MessagesBody />}
    </CelebrationScreen>
  );
}
