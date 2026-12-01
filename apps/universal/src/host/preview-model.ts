import type { PublicCelebrationView } from "@rsvp/celebration-theme/model";
import type { AutoTranslatedLocale, Celebration, TranslatedEventType } from "@rsvp/query-hooks";

/** What the preview needs of a celebration: a saved one, or the draft being typed in the guided sign-up. */
export type PreviewSource = Pick<Celebration, "id" | "slug" | "eventTypeCode" | "defaultLocale" | "supportedLocales" | "timeZone" | "currency" | "templateId" | "content" | "translations" | "publishedAt" | "version" | "eventTiming"> & {
  readonly localTimes?: Celebration["localTimes"];
  readonly settings?: Pick<Celebration["settings"], "rsvpDeadline">;
};

/**
 * The public page as the theme engine expects it, built from the host's own celebration: the
 * preview renders exactly what guests will see, not an approximation (F12).
 */
export function previewView(celebration: PreviewSource, eventType: TranslatedEventType | undefined, locale?: string, auto?: Pick<AutoTranslatedLocale, "locale" | "content" | "blocks">): PublicCelebrationView {
  const pageLocale = locale && celebration.supportedLocales.includes(locale) ? locale : celebration.defaultLocale;
  return {
    celebrationId: celebration.id,
    slug: celebration.slug,
    locale: pageLocale,
    availableLocales: celebration.supportedLocales,
    eventType: { code: celebration.eventTypeCode, name: eventType?.name ?? celebration.eventTypeCode, hostRoles: eventType?.hostRoles ?? [] },
    enabledSections: eventType?.enabledSections ?? [],
    timeZone: celebration.timeZone,
    currency: celebration.currency,
    templateId: celebration.templateId,
    content: localizedContent(celebration, pageLocale, auto?.locale === pageLocale ? auto : undefined),
    localTimes: celebration.localTimes ?? {},
    ...(celebration.eventTiming ? { eventTiming: celebration.eventTiming } : {}),
    rsvpDeadline: celebration.settings?.rsvpDeadline ?? null,
    publishedAt: celebration.publishedAt,
    version: celebration.version
  };
}

type Blocks = Readonly<Record<string, Readonly<Record<string, unknown>>>>;
const asBlocks = (value: unknown): Blocks => (typeof value === "object" && value !== null && !Array.isArray(value) ? value as Blocks : {});

/**
 * L3 · the same layering the server applies to the public page (Celebration 1.15.0): original < machine < host, whole keys at the top level;
 * the design's `blocks` merge block by block and field by field, so a heading the host corrected keeps the machine's button next to it.
 * The default language is the original as written.
 */
export function localizedContent(celebration: Pick<PreviewSource, "content" | "translations" | "defaultLocale">, locale: string, auto?: Pick<AutoTranslatedLocale, "content" | "blocks">): Readonly<Record<string, unknown>> {
  if (locale === celebration.defaultLocale) return { ...celebration.content, ...(celebration.translations[locale] ?? {}) };
  const own = celebration.translations[locale] ?? {};
  const machineBlocks = asBlocks(auto?.blocks);
  const ownBlocks = asBlocks(own["blocks"]);
  const ids = [...new Set([...Object.keys(machineBlocks), ...Object.keys(ownBlocks)])];
  const blocks = Object.fromEntries(ids.map((id) => [id, { ...(machineBlocks[id] ?? {}), ...(ownBlocks[id] ?? {}) }]));
  return { ...celebration.content, ...(auto?.content ?? {}), ...own, ...(ids.length ? { blocks } : {}) };
}
