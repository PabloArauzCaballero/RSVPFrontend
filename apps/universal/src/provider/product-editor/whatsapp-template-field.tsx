import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { radius, spacing } from "@rsvp/design-tokens";
import { caseVariables, libraryDefault, renderMessage, TEMPLATE_MAX_CHARS, type MessageCase, type MessageValues, type MessageVariable } from "@rsvp/forms/whatsapp";
import type { MessageTemplateList, WhatsappTemplateView } from "@rsvp/query-hooks";
import { fonts, pressVisual, useColors, useReducedMotion } from "@rsvp/ui";
import { useT } from "../../platform/providers";
import { Field, FilterSelect, ToggleChip, useStyles } from "../../host/ui";

/** Sample values of the preview: never a real guest, celebration or date (§5.8, decision 23). */
export interface TemplateSample { readonly producto: string; readonly version: string; readonly precio: string; readonly proveedor: string }

/** The cases a listing's own message belongs to (W4-1): a product's or a service's. */
export type ListingMessageCase = Extract<MessageCase, "PROVIDER_INBOUND_PRODUCT" | "PROVIDER_INBOUND_SERVICE">;

const VARIABLE = /\{([^{}]*)\}/gu;
/** Variables in braces that the catalog would refuse for this case with 422 UNKNOWN_TEMPLATE_VARIABLE. */
export function unknownVariables(text: string, messageCase: MessageCase): readonly string[] {
  const allowed = caseVariables(messageCase) as readonly string[];
  const unknown = new Set<string>();
  for (const match of text.matchAll(VARIABLE)) if (!allowed.includes(match[1] ?? "")) unknown.add(`{${match[1] ?? ""}}`);
  return [...unknown];
}

/** Where the text `/r` sends comes from when the listing has no message of its own (W4-5): the order of provider-catalog 3.19.0. */
export type FallbackSource = "default" | "business" | "done";
export interface InboundFallback { readonly text: string; readonly source: FallbackSource; readonly name?: string }

/** es-BO first (the portal edits es-BO), then any other language of the same template. */
const textOf = (texts: Readonly<Partial<Record<string, string>>> | null | undefined): string | undefined => texts?.["es-BO"] ?? Object.values(texts ?? {}).find((text): text is string => Boolean(text));

/**
 * W4-5 · The message a client gets when the listing has no message of its own, resolved as `/r` does (provider-catalog 3.19.0): the
 * provider's default of the case (`own:` or `done:`), else the business's general message (products and services), else DOne's default
 * of the case. A legacy `wa.me?text=` destination also takes part on the server, but the portal never sees stored values.
 */
export function inboundFallback(messageCase: ListingMessageCase, templates: MessageTemplateList | undefined, business: WhatsappTemplateView | undefined): InboundFallback {
  const ref = templates?.defaults?.[messageCase];
  if (ref?.startsWith("own:")) {
    const own = templates?.items.find((item) => item.templateRef === ref);
    const text = textOf(own?.texts);
    if (own && text) return { text, source: "default", name: own.name };
  } else if (ref?.startsWith("done:")) {
    const done = templates?.library.find((item) => item.templateRef === ref);
    const text = textOf(done?.text);
    if (done && text) return { text, source: "default", ...(done.name["es-BO"] ? { name: done.name["es-BO"] } : {}) };
  }
  const general = textOf(business?.template ?? undefined);
  if (!ref && general) return { text: general, source: "business" };
  // The catalog's own copy of DOne's product default (`defaultTemplate` of GET …/whatsapp-template) wins when it is there: the server says.
  const served = messageCase === "PROVIDER_INBOUND_PRODUCT" ? business?.defaultTemplate?.["es-BO"] : undefined;
  return { text: served ?? libraryDefault(messageCase).text["es-BO"], source: "done" };
}

/** «Partir de un mensaje»: the provider's own templates of the case and DOne's, as starting texts (es-BO). */
export interface TemplateBase { readonly ref: string; readonly name: string; readonly text: string }
export function templateBases(messageCase: ListingMessageCase, templates: MessageTemplateList | undefined, doneLabel: string): readonly TemplateBase[] {
  const own = (templates?.items ?? []).filter((item) => item.case === messageCase).flatMap((item) => { const text = textOf(item.texts); return text ? [{ ref: item.templateRef, name: item.name, text }] : []; });
  const done = (templates?.library ?? []).filter((item) => item.case === messageCase).flatMap((item) => { const text = textOf(item.text); return text ? [{ ref: item.templateRef, name: `${item.name["es-BO"] ?? item.id} (${doneLabel})`, text }] : []; });
  return [...own, ...done];
}

/** A variable is inserted, not toggled: a plain button that names what it adds («Agregar {producto}»). */
export function VariableButton({ variable, disabled, onPress }: { readonly variable: MessageVariable; readonly disabled: boolean; readonly onPress: () => void }): ReactNode {
  const t = useT();
  const styles = useStyles();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const token = `{${variable}}`;
  return (
    <Pressable role="button" aria-disabled={disabled} disabled={disabled} accessibilityLabel={t("portal.product.whatsapp.insert", { variable: token })} onPress={onPress} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)} testID={`template-var-${variable}`}>
      <View style={[styles.choice, disabled && styles.buttonDisabled, pressVisual(pressed && !disabled, reduced)]}><Text style={[styles.body, { fontFamily: fonts.mono }]}>{token}</Text></View>
    </Pressable>
  );
}

/**
 * §5.8 · The listing's own WhatsApp message, or the one `/r` falls back to (W4-5: the provider's default of the case, the business's
 * general message, DOne's). W4-1: a product's (`PROVIDER_INBOUND_PRODUCT`) or a service's (`PROVIDER_INBOUND_SERVICE`) message, each with
 * its case's variables, which are inserted by tapping them (no braces to type); unknown ones are flagged before saving. «Partir de un
 * mensaje» fills the text from one of the provider's templates or DOne's. The preview is `renderMessage` of the shared core with sample
 * data. The server stays the judge (422 UNKNOWN_TEMPLATE_VARIABLE, CONTACT_IN_TEXT with {field, fragment}) and resolves it in `/r`.
 */
export function WhatsappTemplateField({ own, value, fallback, fallbackIsProvider, fallbackLabel, sample, error, disabled = false, ownLabel, heading = true, title, messageCase = "PROVIDER_INBOUND_PRODUCT", bases, keptLocales = [], onOwn, onChange }: {
  readonly own: boolean; readonly value: string; readonly fallback: string; readonly fallbackIsProvider: boolean;
  /** W4-5: says where the fallback comes from («Tu mensaje por defecto: …»); without it the R2 wording. */
  readonly fallbackLabel?: string;
  readonly sample: TemplateSample & Partial<MessageValues>;
  readonly error?: string | undefined; readonly disabled?: boolean;
  /** The switch's wording: the product's own message by default, the business's one on «Cómo te contactan». */
  readonly ownLabel?: string;
  /** False when the surrounding section already names the message. */
  readonly heading?: boolean;
  readonly title?: string;
  readonly messageCase?: ListingMessageCase;
  /** W4-1: templates to start from (own and DOne's). Picking one switches the own message on with its text. */
  readonly bases?: readonly TemplateBase[];
  /**
   * The other languages (en-US, pt-BR) the stored message holds. The editor writes es-BO only and sends those back as they came, so
   * switching the own message off keeps them for customers in those languages: the screen says so instead of hiding it.
   */
  readonly keptLocales?: readonly string[];
  readonly onOwn: (own: boolean) => void; readonly onChange: (value: string) => void;
}): ReactNode {
  const t = useT();
  const styles = useStyles();
  const palette = useColors();
  const variables = caseVariables(messageCase);
  const unknown = own ? unknownVariables(value, messageCase) : [];
  const shown = error ?? (unknown.length ? t("portal.product.whatsapp.unknown", { list: unknown.join(", ") }) : undefined);
  const text = own ? value : fallback;
  const values: MessageValues = {
    cantidad: t("portal.product.whatsapp.sample.cantidad"), celebracion: t("portal.product.whatsapp.sample.celebracion"), fecha: t("portal.product.whatsapp.sample.fecha"),
    ciudad: t("portal.product.whatsapp.sample.ciudad"), entrega: t("portal.product.whatsapp.sample.entrega"), servicio: sample.producto, ...sample
  };
  const insert = (variable: MessageVariable): void => {
    const token = `{${variable}}`;
    onChange(value.length === 0 || value.endsWith(" ") ? `${value}${token}` : `${value} ${token}`);
  };
  const [base, setBase] = useState("");
  const useBase = (ref: string): void => {
    const chosen = bases?.find((item) => item.ref === ref);
    if (!chosen) return;
    setBase(ref);
    onOwn(true);
    onChange(chosen.text);
  };
  return (
    <View style={{ gap: spacing[3] }} testID="whatsapp-template">
      {heading ? <Text accessibilityRole="header" aria-level={2} style={styles.itemTitle}>{title ?? t("portal.product.whatsapp.title")}</Text> : null}
      <ToggleChip label={ownLabel ?? t("portal.product.whatsapp.useOwn")} on={own} disabled={disabled} onPress={() => onOwn(!own)} testID="template-own" />
      {!own && keptLocales.length ? <Text style={styles.muted} testID="template-kept">{t("providerMessages.template.kept", { count: keptLocales.length, list: keptLocales.map((locale) => t(`providerMessages.template.inSentence.${locale}`)).join(t("providerMessages.template.and")) })}</Text> : null}
      {bases?.length ? (
        <View style={{ gap: spacing[1] }}>
          <Text style={styles.label}>{t("providerMessages.service.base")}</Text>
          <FilterSelect compactOnDesktop label={t("providerMessages.service.base")} value={base} onChange={useBase} options={[{ value: "", label: t("providerMessages.service.basePlaceholder") }, ...bases.map((item) => ({ value: item.ref, label: item.name }))]} testID="template-base" />
          <Text style={styles.muted}>{t("providerMessages.service.baseHelp")}</Text>
        </View>
      ) : null}
      {own ? (
        <>
          <Field label={t("portal.product.whatsapp.field")} value={value} onChange={onChange} multiline maxLength={TEMPLATE_MAX_CHARS} help={t("portal.product.whatsapp.help")} editable={!disabled}
            {...(shown ? { error: shown } : {})} testID="template-text" />
          <Text style={styles.muted}>{t("portal.product.whatsapp.count", { count: value.length, max: TEMPLATE_MAX_CHARS })}</Text>
          <View role="group" aria-label={t("portal.product.whatsapp.variables")} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing[2] }}>
            {variables.map((variable) => <VariableButton key={variable} variable={variable} disabled={disabled || value.length >= TEMPLATE_MAX_CHARS} onPress={() => insert(variable)} />)}
          </View>
        </>
      ) : <Text style={styles.muted} testID="template-fallback-source">{fallbackLabel ?? t(fallbackIsProvider ? "portal.product.whatsapp.usesProvider" : "portal.product.whatsapp.usesDefault")}</Text>}
      <View role="group" aria-label={t("portal.product.whatsapp.previewTitle")} style={{ gap: spacing[2], padding: spacing[4], borderRadius: radius.md, backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border }}>
        <Text style={styles.label}>{t("portal.product.whatsapp.previewTitle")}</Text>
        <Text style={styles.body} testID="template-preview">{renderMessage(text, values, messageCase)}</Text>
        <Text style={styles.muted}>{t("portal.product.whatsapp.previewNote")}</Text>
      </View>
    </View>
  );
}
