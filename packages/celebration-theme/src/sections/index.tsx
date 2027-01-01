import type { ReactNode } from "react";
import { GIFTS_CTA_KEYS, partnerHref, shownVenues, venueLines, type CelebrationContent, type ScheduleItem, type GalleryImage, type GiftsStatus } from "../content.js";
import { formatTime, zoneLabel } from "../format.js";
import { directionsHref, placeSearchHref } from "../location.js";
import { ActionIcon } from "../icon.js";
import type { SectionId, Translate } from "../types.js";
import { LocationView } from "../map/location-view.js";
import { locationLabels } from "../map/labels.js";
import { GalleryView } from "./gallery-view.js";

/** What every section receives. Sections never fetch and never hold copy of their own. */
export interface SectionProps {
  readonly content: CelebrationContent;
  readonly gallery: readonly GalleryImage[];
  readonly timeZone: string;
  readonly locale: string;
  readonly t: Translate;
  /** Where the RSVP call to action points when the visitor has their personal link: «Confirmar asistencia». */
  readonly rsvpHref?: string;
  /** Where a visitor without their personal link is helped (`/c/{slug}/rsvp`): «Busca tu enlace personal». */
  readonly rsvpHelpHref?: string;
  /**
   * The page is shared and server-rendered, so it cannot know whether the visitor holds their link. With this on, the help
   * button carries both faces («Busca tu enlace personal» / «Confirmar asistencia») stacked in one box, so a client island
   * can switch the face (`data-credential`) without moving anything. The destination is the same either way and never has a token.
   */
  readonly rsvpAdaptive?: boolean;
  /** The guest's gift list (`giftsPath`); never carries the guest's link. */
  readonly giftsHref: string;
  /** What the gift list holds; until the public view says it, OPEN. Only the button's label depends on it. */
  readonly giftsStatus?: GiftsStatus;
  /**
   * The gifts SECTION stays on the page with what is its own (its drawing, its intro) but without the button, which lives in the reply's
   * one block (PL-139-01). Off: the gifts section is not on the page, or it is the gifts page itself, and the button is where it was.
   */
  readonly giftsApart?: boolean;
  /** Backend `GET /providers/geo/map-config`, so the tile server can change without publishing; absent: OpenStreetMap's own. */
  readonly mapConfigUrl?: string;
}

type Section = (props: SectionProps) => ReactNode;

function Story({ content }: SectionProps): ReactNode {
  return content.story.split("\n\n").filter(Boolean).map((paragraph) => <p key={paragraph.slice(0, 32)}>{paragraph}</p>);
}

/** The calendar day of an instant in the celebration's zone (`YYYY-MM-DD`), never the device's. */
const dayKey = (instant: string, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(instant));
  const part = (type: string): string => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};
const dayTitle = (instant: string, timeZone: string, locale: string): string => {
  const text = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone }).format(new Date(instant));
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
};

/** One timeline per day (D-1): the day heading appears only when the event lasts more than one day; every activity keeps time, name, place and «Cómo llegar». */
function Schedule({ content, timeZone, locale, t }: SectionProps): ReactNode {
  const schedule = content.schedule.filter((item) => !Number.isNaN(Date.parse(item.startsAt)));
  const first = schedule[0];
  const venues = shownVenues(content);
  const venueOf = (key: string | undefined) => (key ? venues.find((venue) => venue.key === key) : undefined);
  const days: { key: string; startsAt: string; items: ScheduleItem[] }[] = [];
  for (const item of [...schedule].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))) {
    const key = dayKey(item.startsAt, timeZone);
    const day = days.find((entry) => entry.key === key);
    if (day) day.items.push(item); else days.push({ key, startsAt: item.startsAt, items: [item] });
  }
  const multiDay = days.length > 1;
  const list = (items: readonly ScheduleItem[], label?: string): ReactNode => (
    <ol className="celebration-schedule" {...(label ? { "aria-label": label } : {})}>
      {items.map((item) => {
        const venue = venueOf(item.venueKey);
        const href = venue ? (venue.location ? directionsHref(venue.location) : placeSearchHref(venue.name, venueLines(venue)[0])) : null;
        return (
          <li key={item.id}>
            <time dateTime={item.startsAt}>{formatTime(item.startsAt, timeZone, locale)}</time>
            <div>
              <strong>{item.title}</strong>
              {item.description ? <p>{item.description}</p> : null}
              {venue ? <p className="celebration-schedule-place">{t("celebration.schedule.at", { place: venue.name })}</p> : null}
              {href ? <a className="celebration-schedule-directions" href={href} target="_blank" rel="noopener noreferrer" data-link-kind="navigation" data-directions={venue?.location ? "point" : "search"}>{t("celebration.venues.howToGetThere")}<span className="celebration-visually-hidden"> · {venue?.name}</span></a> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
  return (
    <>
      {multiDay
        ? days.map((day) => (
            <div className="celebration-schedule-day" key={day.key} data-day={day.key}>
              <h3 className="celebration-schedule-day-title">{dayTitle(day.startsAt, timeZone, locale)}</h3>
              {list(day.items, dayTitle(day.startsAt, timeZone, locale))}
            </div>
          ))
        : list(days[0]?.items ?? [])}
      {first ? <p className="celebration-note">{t("celebration.schedule.zoneNote", { zone: zoneLabel(first.startsAt, timeZone, locale), timeZone })}</p> : null}
    </>
  );
}

function Venues({ content, t, mapConfigUrl }: SectionProps): ReactNode {
  const venues = shownVenues(content);
  return (
    <ul className="celebration-venues">
      {venues.map((venue) => (
        <li key={venue.key}>
          <p className="celebration-eyebrow">{t(`celebration.venues.kind.${venue.kind}`)}</p>
          <strong>{venue.name}</strong>
          <LocationView name={venue.name} lines={venueLines(venue)} location={venue.location} labels={locationLabels(t, venue.name)} mapConfigUrl={mapConfigUrl} />
        </li>
      ))}
    </ul>
  );
}

function Gallery({ gallery, t }: SectionProps): ReactNode {
  const available = gallery.flatMap(({ id, width, height, variants }) => {
    const href = variants.full ?? variants.webp ?? variants.svg ?? variants.medium ?? variants.thumb;
    return href ? [{ media: { id, width, height, variants }, href }] : [];
  });
  const photos = available.map((photo, index) => {
    const label = t("celebration.gallery.photo", { n: index + 1, total: available.length });
    return { ...photo, label, openLabel: t("celebration.gallery.open", { label }) };
  });
  const labels = {
    title: t("celebration.sections.gallery"),
    enlarge: t("celebration.gallery.enlarge"),
    close: t("celebration.gallery.close"),
    previous: t("celebration.gallery.previous"),
    next: t("celebration.gallery.next")
  };
  return <GalleryView photos={photos} labels={labels} />;
}

function DressCode({ content }: SectionProps): ReactNode {
  return <p>{content.dressCode}</p>;
}

function Faq({ content }: SectionProps): ReactNode {
  return content.faq.map((item) => (
    <details key={item.question}>
      <summary>{item.question}</summary>
      <p>{item.answer}</p>
    </details>
  ));
}

function Recommendations({ content, t }: SectionProps): ReactNode {
  return (
    <ul className="celebration-recommendations">
      {content.recommendations.map((item) => (
        <li key={`${item.kind}-${item.name}`}>
          <p className="celebration-eyebrow">{t(`celebration.recommendations.kind.${item.kind}`)}</p>
          <strong>{item.name}</strong>
          {item.description ? <p>{item.description}</p> : null}
          {item.listingId ? <a href={partnerHref(item.listingId)} rel="sponsored nofollow" data-link-kind="partner">{t("celebration.recommendations.view")}</a> : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * PL-A11: the reply always leads somewhere. With the personal link, «Confirmar asistencia»; without it, the help that
 * explains the personal link and lets an open celebration register the visitor (`/c/{slug}/rsvp`).
 */
export function RsvpAction({ t, rsvpHref, rsvpHelpHref, rsvpAdaptive, label, variant }: Pick<SectionProps, "t" | "rsvpHref" | "rsvpHelpHref" | "rsvpAdaptive"> & { readonly label?: string; readonly variant?: string }): ReactNode {
  const confirm = label ?? t("celebration.rsvp.cta");
  const action = rsvpHref
    ? <a className="celebration-cta" href={rsvpHref} data-link-kind="internal" data-action="rsvp" data-variant={variant}><ActionIcon name="check" /><span>{confirm}</span></a>
    : null;
  const help = !rsvpHref && rsvpHelpHref
    ? rsvpAdaptive
      ? (
        <a className="celebration-cta" href={rsvpHelpHref} data-link-kind="internal" data-action="rsvp-help" data-credential="absent" data-variant={variant}>
          <span className="celebration-cta-face" data-face="find"><ActionIcon name="invitation" /><span>{t("celebration.rsvp.findLink")}</span></span>
          <span className="celebration-cta-face" data-face="confirm" aria-hidden="true"><ActionIcon name="check" /><span>{confirm}</span></span>
        </a>
      )
      : <a className="celebration-cta" href={rsvpHelpHref} data-link-kind="internal" data-action="rsvp-help" data-variant={variant}><ActionIcon name="invitation" /><span>{t("celebration.rsvp.findLink")}</span></a>
    : null;
  return <>{action}{help}</>;
}

/**
 * FE #114 follow-up, decision 8: the reply and the gifts button are ONE block, both primary and of the same weight, side by side
 * from 768 px and stacked on the phone. It is the renderer's chrome (`rsvp-protected`), not an element of a canvas: no document can
 * hide, cover or move one of the two apart from the other. The gifts link is always `giftsHref` and never carries the guest's link.
 */
export function ActionsBlock(props: Pick<SectionProps, "t" | "rsvpHref" | "rsvpHelpHref" | "rsvpAdaptive" | "giftsHref" | "giftsStatus">): ReactNode {
  return (
    <div className="celebration-actions rsvp-protected" role="group" aria-label={props.t("celebration.actions.label")} data-actions-block="">
      <RsvpAction {...props} />
      <GiftsAction {...props} />
    </div>
  );
}

function Rsvp(props: SectionProps): ReactNode {
  return (
    <>
      <p>{props.t("celebration.rsvp.body")}</p>
      {props.giftsApart ? null : <p>{props.t("celebration.gifts.intro")}</p>}
      <ActionsBlock {...props} />
    </>
  );
}

/**
 * P22 / PL-A10: the gifts button. Always `giftsHref` (`/c/{slug}/regalos`, never the guest's token); only its label depends on the
 * gift list's status, unless a design document gives it a label of its own.
 */
export function GiftsAction({ t, giftsHref, giftsStatus, label, variant, dock }: Pick<SectionProps, "t" | "giftsHref" | "giftsStatus"> & { readonly label?: string; readonly variant?: string; readonly dock?: boolean }): ReactNode {
  return <a className="celebration-cta" href={giftsHref} data-link-kind="internal" data-action="gifts" data-gifts-status={giftsStatus} data-variant={variant} data-dock={dock ? "" : undefined}><ActionIcon name="gifts" /><span>{label ?? t(GIFTS_CTA_KEYS[giftsStatus ?? "OPEN"])}</span></a>;
}

/**
 * P22 / PL-A10: the gifts button, present on every invitation. The list itself lives on its own page, which resolves the
 * guest's credential; this link never carries it.
 */
function Gifts(props: SectionProps): ReactNode {
  return (
    <>
      <p>{props.t("celebration.gifts.intro")}</p>
      {props.giftsApart ? null : <GiftsAction {...props} />}
    </>
  );
}

export const SECTIONS: Readonly<Record<SectionId, Section>> = {
  story: Story,
  schedule: Schedule,
  venues: Venues,
  gallery: Gallery,
  dressCode: DressCode,
  faq: Faq,
  recommendations: Recommendations,
  gifts: Gifts,
  rsvp: Rsvp
};
