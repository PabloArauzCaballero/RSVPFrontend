import type { QueryKey } from "@tanstack/react-query";
import type { Celebration, GuestCountSummary, GiftCountSummary, Items, TranslatedEventType } from "../celebration/types.js";
import type { GiftItem, GiftItemList, GiftSettings } from "../gift/types.js";
import type { GuestGroupSummary, GuestListItem, GuestReadList, GuestSummary, ProjectionFreshness } from "../guest/types.js";

/**
 * What the phone may keep to open without internet (carril A). The list is EXPLICIT twice over: a query that no rule below names is never
 * kept, and a kept query is rebuilt field by field, so a field a later contract adds stays out until someone writes it here.
 *
 * Of a guest only the name, the group and the answer are kept (D-11.4). Never a phone, an e-mail, a personal link or a token: those fields are
 * not copied, and free text the host typed (a name, a title) goes through `redact`, because people do write «Ana 70012345» in a name.
 */

type Json = Readonly<Record<string, unknown>>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const count = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const strings = (value: unknown): readonly string[] => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []);

const HIDDEN = "•••";
const URL_LIKE = /\b(?:https?:\/\/|www\.|wa\.me\/)\S+/gi;
/** «ana@gmail.com» and «ana @ gmail.com»; with spaces it needs a domain, so «Fiesta @ Casa» stays. */
const EMAIL_LIKE = /[^\s@<>()]+(?:@[^\s@<>()]+|\s{0,3}@\s{0,3}[^\s@<>()]+\.[^\s@<>()]{2,})/g;
/** Seven or more digits with up to three signs or spaces between them, whichever they are: only a letter ends the number. */
const PHONE_LIKE = /\+?\(?\d(?:[^A-Za-z\u00C0-\u024F\d]{0,3}\d){6,}/g;
/** What a title does carry with that many digits: a whole date (12-12-2026, 2026/12/12) and an hour (19:30). */
const DATE_LIKE = /(?<!\d)(?:(?:0?[1-9]|[12]\d|3[01])([-/.])(?:0?[1-9]|1[0-2])\1(?:19|20)\d{2}|(?:19|20)\d{2}([-/.])(?:0?[1-9]|1[0-2])\2(?:0?[1-9]|[12]\d|3[01]))(?!\d)/g;
const HOUR_LIKE = /(?<![\d:])(?:[01]?\d|2[0-3]):[0-5]\d(?![\d:])/g;
/** Digits next to a date or an hour that are still not a phone («Mesa 12, 12/12/2026»). Any more and the whole number is hidden. */
const LOOSE_DIGITS = 2;
const digitsIn = (value: string): number => value.replace(/\D/g, "").length;
function hidePhone(found: string): string {
  // «Mesa 12 +591 70012345»: the sign starts the phone, so what is before it stays.
  const plus = found.search(/\s\+\(?\d/);
  if (plus > 0 && digitsIn(found.slice(plus)) >= 7 && digitsIn(found.slice(0, plus)) < 7) return `${found.slice(0, plus + 1)}${HIDDEN}`;
  const rest = found.replace(DATE_LIKE, "").replace(HOUR_LIKE, "");
  return found.startsWith("+") || digitsIn(rest) > LOOSE_DIGITS ? HIDDEN : found;
}
/** JWTs and other long opaque strings (32+ characters with no space, holding letters and digits). */
const TOKEN_LIKE = /(?=\S*\d)(?=\S*[A-Za-z])[A-Za-z0-9_\-.=+/]{32,}/g;

/** Free text without anything that identifies a contact or opens something: links, e-mails, phone numbers and tokens become «•••». */
export function redact(value: string): string {
  return value.replace(URL_LIKE, HIDDEN).replace(EMAIL_LIKE, HIDDEN).replace(TOKEN_LIKE, HIDDEN).replace(PHONE_LIKE, hidePhone);
}
const clean = (value: unknown): string | null => { const raw = text(value); return raw === null ? null : redact(raw); };

/** Ids, codes and instants: copied only when they look like one, so nothing personal travels in a field that should be opaque. */
const CODE = /^[A-Za-z0-9_.:+\-/]{1,64}$/;
/** A value of only digits that long is a phone number in the wrong field, not a code. */
const DIGITS_ONLY = /^\+?\d{7,}$/;
const code = (value: unknown): string | null => { const raw = text(value); return raw !== null && CODE.test(raw) && !DIGITS_ONLY.test(raw) ? raw : null; };
const INSTANT = /^\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const instant = (value: unknown): string | null => { const raw = text(value); return raw !== null && INSTANT.test(raw) ? raw : null; };

const defined = <T extends object>(value: T): T => Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
const optional = <T>(value: T | null): T | undefined => value ?? undefined;

/** Of the content, only what Inicio and «Mis celebraciones» draw: the name, the moment and the place. The hosts' story, contacts and links stay out. */
function celebrationOf(value: unknown): Celebration | null {
  if (!isObject(value)) return null;
  const { settings } = value;
  const id = code(value["id"]);
  const version = count(value["version"]);
  const status = code(value["status"]);
  if (id === null || version === null || status === null || !isObject(settings) || !isObject(value["content"])) return null;
  const content = value["content"];
  const local = isObject(value["localTimes"]) ? value["localTimes"]["eventDate"] : null;
  const timing = isObject(value["eventTiming"]) ? value["eventTiming"] : null;
  return defined({
    id, version, status: status as Celebration["status"],
    slug: clean(value["slug"]) ?? "", ownerId: code(value["ownerId"]) ?? "", organizationId: code(value["organizationId"]),
    eventTypeCode: code(value["eventTypeCode"]) ?? "", defaultLocale: code(value["defaultLocale"]) ?? "es-BO", supportedLocales: strings(value["supportedLocales"]).filter((entry) => CODE.test(entry)),
    timeZone: code(value["timeZone"]) ?? "America/La_Paz", currency: code(value["currency"]) ?? "BOB",
    content: defined({ title: optional(clean(content["title"])), eventDate: optional(instant(content["eventDate"])), eventEndsAt: optional(instant(content["eventEndsAt"])), venueName: optional(clean(content["venueName"])) }),
    translations: {},
    settings: {
      giftReservationMode: settings["giftReservationMode"] === "AUTO_ACCEPT" ? "AUTO_ACCEPT" : "RESTRICTED",
      unregisteredRsvpMode: settings["unregisteredRsvpMode"] === "AUTO_ACCEPT" ? "AUTO_ACCEPT" : "RESTRICTED",
      extraCompanionMode: settings["extraCompanionMode"] === "AUTO_ACCEPT" ? "AUTO_ACCEPT" : "RESTRICTED",
      externalGiftMode: settings["externalGiftMode"] === "AUTO_ACCEPT" ? "AUTO_ACCEPT" : "RESTRICTED",
      rsvpDeadline: instant(settings["rsvpDeadline"]), partnerPriorityEnabled: settings["partnerPriorityEnabled"] === true,
      settingsVersion: count(settings["settingsVersion"]) ?? 0, effectiveFrom: instant(settings["effectiveFrom"]) ?? ""
    },
    templateId: code(value["templateId"]), collaborators: [], publishedAt: instant(value["publishedAt"]),
    createdAt: instant(value["createdAt"]) ?? "", updatedAt: instant(value["updatedAt"]) ?? "",
    access: value["access"] === "READ" ? "READ" as const : value["access"] === "MANAGE" ? "MANAGE" as const : undefined,
    // The wall clock of the event: «Duplicar» keeps its hour.
    localTimes: isObject(local) ? { eventDate: { date: instant(local["date"]) ?? "", time: text(local["time"])?.match(/^\d{2}:\d{2}$/)?.[0] ?? "", timeZone: code(local["timeZone"]) ?? "", utcOffset: text(local["utcOffset"])?.match(/^[+-]\d{2}:\d{2}$/)?.[0] ?? "" } } : undefined,
    eventTiming: timing ? { startsAt: instant(timing["startsAt"]), endsAt: instant(timing["endsAt"]), phase: code(timing["phase"]) } as Celebration["eventTiming"] : undefined
  }) as Celebration;
}

/** `null` when any row is broken: half a list would read as people or gifts that were removed. */
function rows<T>(value: unknown, row: (entry: unknown) => T | null): readonly T[] | null {
  if (!Array.isArray(value)) return null;
  const kept: T[] = [];
  for (const entry of value) { const next = row(entry); if (next === null) return null; kept.push(next); }
  return kept;
}
function itemsOf<T>(value: unknown, row: (entry: unknown) => T | null): Items<T> | null {
  const items = isObject(value) ? rows(value["items"], row) : null;
  return items && { items };
}

function freshnessOf(value: unknown): ProjectionFreshness | null {
  if (!isObject(value)) return null;
  return { updatedAt: instant(value["updatedAt"]), lastEventAt: instant(value["lastEventAt"]), pendingEvents: count(value["pendingEvents"]) ?? 0, oldestPendingAt: instant(value["oldestPendingAt"]), stale: value["stale"] === true, consistencyWindowSeconds: 5 };
}

function guestOf(value: unknown): GuestListItem | null {
  if (!isObject(value)) return null;
  const guestId = code(value["guestId"]);
  const name = clean(value["name"]);
  const status = value["status"];
  if (guestId === null || name === null || (status !== "PENDING" && status !== "CONFIRMED" && status !== "DECLINED")) return null;
  // The contract requires the other fields: they are written empty, never read from the answer.
  return { guestId, celebrationId: code(value["celebrationId"]) ?? "", name, status, groupId: code(value["groupId"]), email: null, phone: null, locale: null, allowedCompanions: 0, requestedCompanions: 0, approvedCompanions: 0 };
}
function guestListOf(value: unknown): GuestReadList | null {
  if (!isObject(value)) return null;
  const items = rows(value["items"], guestOf);
  const [total, limit, offset] = [count(value["total"]), count(value["limit"]), count(value["offset"])];
  const freshness = freshnessOf(value["freshness"]);
  return items && total !== null && limit !== null && offset !== null && freshness ? { items: [...items], total, limit, offset, freshness } : null;
}
/** The names of the groups: a guest only carries the id of theirs. */
function groupOf(value: unknown): GuestGroupSummary | null {
  if (!isObject(value)) return null;
  const [id, name] = [code(value["id"]), clean(value["name"])];
  return id === null || name === null ? null : { id, celebrationId: code(value["celebrationId"]) ?? "", name, memberCount: count(value["memberCount"]) ?? 0 };
}
function guestSummaryOf(value: unknown): GuestSummary | null {
  if (!isObject(value)) return null;
  const celebrationId = code(value["celebrationId"]);
  const freshness = freshnessOf(value["freshness"]);
  const [total, confirmed, declined, pending] = [count(value["total"]), count(value["confirmed"]), count(value["declined"]), count(value["pending"])];
  if (celebrationId === null || !freshness || total === null || confirmed === null || declined === null || pending === null) return null;
  return { celebrationId, total, confirmed, declined, pending, companions: count(value["companions"]) ?? 0, openCompanionRequests: count(value["openCompanionRequests"]) ?? 0, freshness };
}
function guestCountOf(value: unknown): GuestCountSummary | null {
  const celebrationId = isObject(value) ? code(value["celebrationId"]) : null;
  if (!isObject(value) || celebrationId === null) return null;
  const number = (key: string): number => count(value[key]) ?? 0;
  return { celebrationId, total: number("total"), confirmed: number("confirmed"), companions: number("companions"), confirmedPeople: number("confirmedPeople"), declined: number("declined"), pending: number("pending"), updatedAt: instant(value["updatedAt"]) };
}
function giftCountOf(value: unknown): GiftCountSummary | null {
  const celebrationId = isObject(value) ? code(value["celebrationId"]) : null;
  return isObject(value) && celebrationId !== null ? { celebrationId, itemCount: count(value["itemCount"]) ?? 0, reservedCount: count(value["reservedCount"]) ?? 0 } : null;
}

function moneyOf(value: unknown): { readonly amountMinor: number; readonly currency: string } | null {
  if (!isObject(value)) return null;
  const [amountMinor, currency] = [count(value["amountMinor"]), code(value["currency"])];
  return amountMinor === null || currency === null ? null : { amountMinor, currency };
}
/** A gift as the host's list draws it. Who reserved it, the store link and the free text around it are left out. */
function giftOf(value: unknown): GiftItem | null {
  if (!isObject(value) || !isObject(value["price"])) return null;
  const id = code(value["id"]);
  const title = clean(value["title"]);
  const status = code(value["status"]);
  const amountMinor = count(value["price"]["amountMinor"]);
  const currency = code(value["price"]["currency"]);
  if (id === null || title === null || status === null || amountMinor === null || currency === null) return null;
  return defined({
    id, title, status: status as GiftItem["status"], price: { amountMinor, currency }, listId: code(value["listId"]) ?? "", celebrationId: code(value["celebrationId"]) ?? "",
    source: value["source"] === "EXTERNAL" ? "EXTERNAL" as const : "CATALOGED" as const, version: count(value["version"]) ?? 0, createdAt: instant(value["createdAt"]) ?? "",
    productListingId: code(value["productListingId"]), providerId: code(value["providerId"]),
    availability: value["availability"] === "UNAVAILABLE" ? "UNAVAILABLE" as const : undefined, unavailableReason: optional(code(value["unavailableReason"])) as GiftItem["unavailableReason"],
    productUnavailable: value["productUnavailable"] === true ? true : undefined, productUnavailableReason: optional(code(value["productUnavailableReason"])) as GiftItem["productUnavailableReason"],
    // «No price» travels as an amount of 0 with this mark: without it the copy would say «Bs 0».
    // Not the link, which can carry anything: only that there is one («De una tienda»). A copy goes through here again when it is opened.
    savedStoreLink: text(value["externalUrl"]) || value["savedStoreLink"] === true ? true : undefined,
    priceKnown: value["priceKnown"] === false ? false : undefined,
    // The price the list shows when Gift could read it: without it the copy would go back to the one of the day it was added.
    currentPrice: optional(moneyOf(value["currentPrice"])),
    quantity: optional(count(value["quantity"])), groupGiftEnabled: value["groupGiftEnabled"] === true ? true : undefined,
    giftIdeaCode: optional(code(value["giftIdeaCode"])), variantCode: optional(code(value["variantCode"])),
    unitsReserved: optional(count(value["unitsReserved"])), unitsLeft: optional(count(value["unitsLeft"]))
  }) as GiftItem;
}
function giftListOf(value: unknown): GiftItemList | null {
  const list = itemsOf(value, giftOf);
  if (!list || !isObject(value)) return null;
  // `leadContext` is a bearer: never kept.
  return defined({ items: list.items, partnerPriorityEnabled: value["partnerPriorityEnabled"] === true, nextCursor: null, closed: value["closed"] === true ? true : undefined }) as GiftItemList;
}
function giftSettingsOf(value: unknown): GiftSettings | null {
  const version = isObject(value) ? count(value["version"]) : null;
  return isObject(value) && version !== null ? { showRequesterToHost: value["showRequesterToHost"] === true, showRequesterToGuests: value["showRequesterToGuests"] === true, version } : null;
}

/** The public catalogue of event types: platform texts, nothing of a person. */
function eventTypeOf(value: unknown): TranslatedEventType | null {
  if (!isObject(value)) return null;
  const [typeCode, locale, name] = [code(value["code"]), code(value["locale"]), clean(value["name"])];
  if (typeCode === null || locale === null || name === null) return null;
  const roles = Array.isArray(value["hostRoles"]) ? value["hostRoles"].filter(isObject) : [];
  return {
    code: typeCode, locale, name, description: clean(value["description"]), hostRoles: roles.map((role) => ({ role: code(role["role"]) ?? "", label: clean(role["label"]) ?? "" })),
    enabledSections: strings(value["enabledSections"]) as TranslatedEventType["enabledSections"], requiredFieldsForPublish: strings(value["requiredFieldsForPublish"]), compatibleTemplateTags: strings(value["compatibleTemplateTags"])
  };
}

/** How a query is kept. `scope` is the celebration it belongs to (`null`: the account's own lists). */
export interface OfflineRule { readonly name: OfflineName; readonly scope: string | null; readonly sanitize: (data: unknown) => unknown }
export type OfflineName = "celebrations" | "celebration" | "guestCounts" | "giftCounts" | "eventTypes" | "guestSummary" | "guestList" | "guestGroups" | "giftList" | "giftSettings";

const UUID_LIKE = /^[A-Za-z0-9-]{1,64}$/;
/** Second segment of a `["celebrations", x]` key that is a view of the list and not a celebration's id. */
const CELEBRATION_VIEWS: readonly string[] = ["archived", "guest-counts", "gift-counts", "public"];
const isId = (value: unknown): value is string => typeof value === "string" && UUID_LIKE.test(value);
const isIdList = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.split(",").every((id) => UUID_LIKE.test(id));

/** Only the plain pages of the list: a filter or a search is not kept (what the host typed in the search box can itself be a phone or an e-mail). */
function isPlainPage(filters: unknown): boolean {
  return isObject(filters) && Object.entries(filters).every(([key, value]) => value === undefined || ((key === "limit" || key === "offset") && typeof value === "number"));
}

/** The rule of a query key, or `null` when the phone may not keep it. */
export function offlineRule(queryKey: QueryKey): OfflineRule | null {
  const [family, second, third, fourth, ...rest] = queryKey;
  if (rest.length) return null;
  const size = queryKey.length;
  if (family === "celebrations") {
    if (size === 1) return { name: "celebrations", scope: null, sanitize: (data) => itemsOf(data, celebrationOf) };
    if (size === 3 && second === "guest-counts" && isIdList(third)) return { name: "guestCounts", scope: null, sanitize: (data) => rows(data, guestCountOf) };
    if (size === 3 && second === "gift-counts" && isIdList(third)) return { name: "giftCounts", scope: null, sanitize: (data) => rows(data, giftCountOf) };
    if (size === 2 && isId(second) && !CELEBRATION_VIEWS.includes(second)) return { name: "celebration", scope: second, sanitize: celebrationOf };
    return null;
  }
  if (family === "event-types") return size === 2 && typeof second === "string" && /^[a-z]{2}(-[A-Z]{2})?$/.test(second) ? { name: "eventTypes", scope: null, sanitize: (data) => itemsOf(data, eventTypeOf) } : null;
  if (family === "guests" && isId(second)) {
    if (size === 3 && third === "summary") return { name: "guestSummary", scope: second, sanitize: guestSummaryOf };
    if (size === 3 && third === "groups") return { name: "guestGroups", scope: second, sanitize: (data) => itemsOf(data, groupOf) };
    // `whole` is every page in one answer, with no search or filter in its key.
    if (size === 4 && third === "list" && (fourth === "whole" || isPlainPage(fourth))) return { name: "guestList", scope: second, sanitize: guestListOf };
    return null;
  }
  if (family === "gifts" && isId(second) && size === 3) {
    if (third === "host") return { name: "giftList", scope: second, sanitize: giftListOf };
    if (third === "settings") return { name: "giftSettings", scope: second, sanitize: giftSettingsOf };
  }
  return null;
}
