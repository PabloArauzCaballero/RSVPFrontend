import type { SectionId, TranslatedEventType } from "@rsvp/query-hooks";
import type { Translate } from "@rsvp/i18n";
import { asRecords, asText } from "./content-draft";
import type { EditorSection } from "./routes";

/**
 * Event type x editor part (docs/engineering/matriz-tipo-evento.md). What each type shows is decided by two things:
 *  - which parts exist: the type's `enabledSections` from the backend (the data owns it; a new type needs no release);
 *  - how the parts read: a copy family (wedding, quince, birthday...), because the backend carries no editor text.
 * A part an old invitation already filled stays visible even if its type no longer enables it, so nothing is hidden with content in it.
 */

export type EventFamily = "wedding" | "anniversary" | "quince" | "birthday" | "baptism" | "corporate" | "graduation" | "babyShower" | "party" | "generic";

/** Event type code -> copy family. Codes with no entry (OTHER, a type an admin adds) read with the neutral `generic` copy. */
const FAMILY_OF_CODE: Readonly<Record<string, EventFamily>> = {
  WEDDING: "wedding", ENGAGEMENT: "wedding", GOLDEN_WEDDING: "anniversary", SILVER_WEDDING: "anniversary", ANNIVERSARY: "anniversary",
  QUINCEANERA: "quince", BIRTHDAY: "birthday", ADULT_BIRTHDAY: "birthday", BAUTIZO: "baptism", FIRST_COMMUNION: "baptism", CORPORATE: "corporate", OPENING: "corporate",
  GRADUATION: "graduation", BABY_SHOWER: "babyShower", PATRONAL_FEAST: "party", BACHELOR_PARTY: "party", THEMED_PARTY: "party", NEW_YEAR: "party", REUNION: "party"
};

export const eventFamily = (code: string | undefined): EventFamily => (code ? FAMILY_OF_CODE[code] : undefined) ?? "generic";

/** The copy keys a family answers; each exists for every family in both languages. */
export type EventCopyKey = "storyName" | "storyLabel" | "storyHelp" | "storyAbout" | "venuesAbout" | "titlePlaceholder" | "hostsHelp" | "venuePlaceholder" | "referenceHelp" | "referencePlaceholder" | "galleryEmptyTitle";

export const eventCopy = (t: Translate, code: string | undefined, key: EventCopyKey): string => {
  const own = `host.eventCopy.${eventFamily(code)}.${key}`;
  const text = t(own);
  return text === own ? t(`host.eventCopy.generic.${key}`) : text;
};

export type ExtraPart = "dressCode" | "faq" | "recommendations";
export const EXTRA_PARTS: readonly ExtraPart[] = ["dressCode", "faq", "recommendations"];

/** The editor part (route key) each backend section belongs to; `gifts`, `gallery` and `rsvp` have their own screens. */
const PART_OF_SECTION: Readonly<Partial<Record<SectionId, EditorSection>>> = { story: "historia", schedule: "itinerario", venues: "lugares", dressCode: "secciones", faq: "secciones", recommendations: "secciones" };

export interface EventProfile {
  readonly code: string | undefined;
  readonly parts: readonly EditorSection[];
  readonly extras: readonly ExtraPart[];
}

const hasRows = (value: unknown, key: string): boolean => asRecords(value).some((row) => asText(row[key]).trim().length > 0);
const stored = (content: Readonly<Record<string, unknown>>, part: EditorSection): boolean => {
  if (part === "historia") return asText(content["story"]).trim().length > 0;
  if (part === "lugares") return hasRows(content["venues"], "name");
  if (part === "itinerario") return hasRows(content["schedule"], "title");
  return asText(content["dressCode"]).trim().length > 0 || hasRows(content["faq"], "question") || hasRows(content["recommendations"], "name");
};
const storedExtra = (content: Readonly<Record<string, unknown>>, extra: ExtraPart): boolean => (extra === "dressCode" ? asText(content["dressCode"]).trim().length > 0 : extra === "faq" ? hasRows(content["faq"], "question") : hasRows(content["recommendations"], "name"));

/**
 * The parts to show for a celebration, in editor order. Without a type (not loaded, or one that lists no sections) every part is shown:
 * an editor that hides things for lack of data would be worse than one that shows a part a type does not use.
 */
export function eventProfile(eventType: TranslatedEventType | undefined, content: Readonly<Record<string, unknown>>, order: readonly EditorSection[]): EventProfile {
  const enabled = eventType?.enabledSections ?? [];
  const all = enabled.length === 0;
  const enabledParts = new Set(enabled.map((section) => PART_OF_SECTION[section]));
  const parts = order.filter((part) => part === "general" || part === "anfitriones" || all || enabledParts.has(part) || stored(content, part));
  const extras = EXTRA_PARTS.filter((extra) => all || enabled.includes(extra) || storedExtra(content, extra));
  return { code: eventType?.code, parts, extras };
}

export type VenueKind = "ceremony" | "reception" | "other";
export type RecommendationKind = "lodging" | "transport" | "other";

/**
 * The kinds of place and of recommendation each family offers. The kinds are the contract's closed set, so a family can only
 * narrow it and relabel it (`host.eventCopy.<family>.venueKinds.<kind>`): a birthday has no ceremony and a baby shower no lodging.
 * Families absent here (and `generic`) offer every kind. A kind an invitation already stored always stays in the list.
 */
const VENUE_KINDS_OF_FAMILY: Readonly<Partial<Record<EventFamily, readonly VenueKind[]>>> = {
  birthday: ["reception", "other"], party: ["reception", "other"], babyShower: ["reception", "other"], corporate: ["ceremony", "other"]
};
const RECOMMENDATION_KINDS_OF_FAMILY: Readonly<Partial<Record<EventFamily, readonly RecommendationKind[]>>> = {
  birthday: ["transport", "other"], babyShower: ["transport", "other"], party: ["transport", "other"], graduation: ["transport", "other"], baptism: ["transport", "other"]
};
const ALL_VENUE_KINDS: readonly VenueKind[] = ["ceremony", "reception", "other"];
const ALL_RECOMMENDATION_KINDS: readonly RecommendationKind[] = ["lodging", "transport", "other"];

export interface KindChoice { readonly value: string; readonly label: string }

/** The choices of a «tipo» selector for a list of rows: the family's kinds plus any already stored, labelled by the family when it has its own word. */
export function kindChoices(t: Translate, code: string | undefined, list: "venues" | "recommendations", stored: readonly string[]): KindChoice[] {
  const family = eventFamily(code);
  const all: readonly string[] = list === "venues" ? ALL_VENUE_KINDS : ALL_RECOMMENDATION_KINDS;
  const own: readonly string[] = (list === "venues" ? VENUE_KINDS_OF_FAMILY[family] : RECOMMENDATION_KINDS_OF_FAMILY[family]) ?? all;
  const base = list === "venues" ? "host.editor.venues.kinds" : "host.editor.extra.kinds";
  const kinds = all.filter((kind) => own.includes(kind) || stored.includes(kind));
  return kinds.map((kind) => {
    const special = `host.eventCopy.${family}.${list === "venues" ? "venueKinds" : "recommendationKinds"}.${kind}`;
    const word = t(special);
    return { value: kind, label: word === special ? t(`${base}.${kind}`) : word };
  });
}
