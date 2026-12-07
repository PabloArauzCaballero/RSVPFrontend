import type { ReactNode } from "react";

/**
 * State drawings of the public site, staged like the app's illustrations (`packages/ui/src/illustrations.ts`, same shapes):
 * a stone disc, a flat contact shadow, the object as a filled ink figure and ONE piece in a muted pastel. Colours come from
 * CSS (`.art` in globals.css) so they follow the light and dark schemes; every drawing is decorative because the text next to
 * it says the same thing. The tone class (`art--blue`, `art--green`, `art--red`, `art--gray`) picks the pastel; there is no yellow one (never yellow, Pablo 2026-11-21).
 * `apps/seo-web` cannot import `packages/ui`, so the paths are copied here. Each drawing names the app illustration it copies
 * ("the app's `name`"), and `apps/universal/test/site-art-sync.test.ts` fails if a copy drifts from `@rsvp/ui`.
 */
const base = { strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: "false", viewBox: "0 0 120 120" } as const;
const GROUND = "M14 56a46 46 0 1 0 92 0a46 46 0 1 0 -92 0Z";

/**
 * State drawings carry `data-art` with the app's name (the hook the app exposes as `data-illustration`) and its group pastel;
 * `tests/state-art-sync.test.tsx` fails when a path or a pastel stops matching `ILLUSTRATIONS` and `ILLUSTRATION_PASTEL`.
 */

/** 404: a compass whose needle lost the north (the app's `notFound`). */
export function LostArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="notFound" className={`art art--gray ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M34 99a26 5 0 1 0 52 0a26 5 0 1 0 -52 0Z" />
      <path className="art__solid" d="M28 58a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z" />
      <path className="art__knock" strokeWidth={2} d="M35 58a25 25 0 1 0 50 0a25 25 0 1 0 -50 0Z" />
      <path className="art__pastel" d="M72 40L64 61L56 55Z" />
      <path className="art__knock-fill" d="M56 55L48 76L64 61Z" />
      <path className="art__solid" d="M57 58a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z" />
    </svg>
  );
}

/** Service did not answer: the signal arcs with a pastel bar across them (the app's `offline`). */
export function OfflineArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="offline" className={`art art--gray ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M36 99a24 5 0 1 0 48 0a24 5 0 1 0 -48 0Z" />
      <path className="art__ink" strokeWidth={7} d="M28 54C46 36 74 36 92 54M40 68C52 57 68 57 80 68" />
      <path className="art__solid" d="M53 84a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z" />
      <path className="art__knock-fill" d="M26.81 89.3L84.81 25.3A7 7 0 0 1 95.19 34.7L37.19 98.7A7 7 0 0 1 26.81 89.3Z" />
      <path className="art__pastel" d="M28.67 90.98L86.67 26.98A4.5 4.5 0 0 1 93.33 33.02L35.33 97.02A4.5 4.5 0 0 1 28.67 90.98Z" />
    </svg>
  );
}

/** No results: a magnifier with a pastel glass that found nothing (the app's `emptySearch`). */
export function EmptyArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="emptySearch" className={`art art--gray ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M34 99a26 5 0 1 0 52 0a26 5 0 1 0 -52 0Z" />
      <path className="art__solid" d="M72.6 63.4L92.6 83.4A6.5 6.5 0 0 1 83.4 92.6L63.4 72.6A6.5 6.5 0 0 1 72.6 63.4Z" />
      <path className="art__solid" d="M26 52a26 26 0 1 0 52 0a26 26 0 1 0 -52 0Z" />
      <path className="art__pastel" d="M34 52a18 18 0 1 0 36 0a18 18 0 1 0 -36 0Z" />
      <path className="art__ink" strokeWidth={3} d="M44 58C48 54 56 54 60 58" />
      <path className="art__solid" d="M42.4 48a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0ZM56.4 48a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0Z" />
    </svg>
  );
}

/** Guest link expired, revoked or incomplete: a broken chain with the pastel gap between its links (the app's `linkExpired`). */
export function LinkExpiredArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="linkExpired" className={`art art--blue ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__solid" d="M18.81 80.81L38.81 60.81A13 13 0 0 1 57.19 79.19L37.19 99.19A13 13 0 0 1 18.81 80.81Z" />
      <path className="art__knock-fill" d="M24.11 86.11L44.11 66.11A5.5 5.5 0 0 1 51.89 73.89L31.89 93.89A5.5 5.5 0 0 1 24.11 86.11Z" />
      <path className="art__solid" d="M62.81 36.81L82.81 16.81A13 13 0 0 1 101.19 35.19L81.19 55.19A13 13 0 0 1 62.81 36.81Z" />
      <path className="art__knock-fill" d="M68.11 42.11L88.11 22.11A5.5 5.5 0 0 1 95.89 29.89L75.89 49.89A5.5 5.5 0 0 1 68.11 42.11Z" />
      <path className="art__pastel" d="M53 58a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z" />
    </svg>
  );
}

/** Answers only with a personal link, or a link that cannot do this: the padlock with a pastel keyhole (the app's `noAccess`). */
export function NoAccessArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="noAccess" className={`art art--red ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M30 99a30 5 0 1 0 60 0a30 5 0 1 0 -60 0Z" />
      <path className="art__ink" strokeWidth={8} d="M44 54V42a16 16 0 0 1 32 0V54" />
      <path className="art__solid" d="M40 52H80a10 10 0 0 1 10 10V88a10 10 0 0 1 -10 10H40a10 10 0 0 1 -10 -10V62a10 10 0 0 1 10 -10Z" />
      <path className="art__pastel" d="M54 70a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM60 72H60a3 3 0 0 1 3 3V83a3 3 0 0 1 -3 3H60a3 3 0 0 1 -3 -3V75a3 3 0 0 1 3 -3Z" />
    </svg>
  );
}

/** The deadline to answer passed: the clock with a small pastel padlock (the app's `deadlineClosed`). */
export function DeadlineClosedArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="deadlineClosed" className={`art art--blue ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__solid" d="M22 56a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z" />
      <path className="art__knock" strokeWidth={4} d="M54 56V38M54 56L68 64" />
      <path className="art__knock" strokeWidth={3} d="M54 30V33M54 79V82M28 56H31M77 56H80" />
      <path className="art__ink" strokeWidth={4} d="M82 76V70a7 7 0 0 1 14 0V76" />
      <path className="art__knock-fill" d="M80 73H98a7 7 0 0 1 7 7V93a7 7 0 0 1 -7 7H80a7 7 0 0 1 -7 -7V80a7 7 0 0 1 7 -7Z" />
      <path className="art__pastel" d="M81 76H97a5 5 0 0 1 5 5V92a5 5 0 0 1 -5 5H81a5 5 0 0 1 -5 -5V81a5 5 0 0 1 5 -5Z" />
      <path className="art__solid" d="M86.4 85a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0Z" />
    </svg>
  );
}

/** The guest said they cannot come: the envelope with a pastel card and its tick, a thank-you (the app's `welcomeGuest`). */
export function WelcomeGuestArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="welcomeGuest" className={`art art--blue ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__stone" d="M30 52H90a6 6 0 0 1 6 6V92a6 6 0 0 1 -6 6H30a6 6 0 0 1 -6 -6V58a6 6 0 0 1 6 -6Z" />
      <path className="art__pastel" d="M42 22H78a6 6 0 0 1 6 6V70a6 6 0 0 1 -6 6H42a6 6 0 0 1 -6 -6V28a6 6 0 0 1 6 -6Z" />
      <path className="art__ink" strokeWidth={3} d="M49.5 40L57 47.5L70.5 31" />
      <path className="art__solid" d="M24 56L60 78L96 56V92a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6Z" />
    </svg>
  );
}

/** A gift was reserved: the box with its pastel ribbon and the seal with the tick (the app's `giftReserved`). */
export function GiftReservedArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="giftReserved" className={`art art--blue ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__solid" d="M32 56H76a8 8 0 0 1 8 8V90a8 8 0 0 1 -8 8H32a8 8 0 0 1 -8 -8V64a8 8 0 0 1 8 -8Z" />
      <path className="art__solid" d="M26 44H82a6 6 0 0 1 6 6V52a6 6 0 0 1 -6 6H26a6 6 0 0 1 -6 -6V50a6 6 0 0 1 6 -6Z" />
      <path className="art__knock" strokeWidth={2.5} d="M24 58H84" />
      <path className="art__pastel" d="M51 44H57a2 2 0 0 1 2 2V96a2 2 0 0 1 -2 2H51a2 2 0 0 1 -2 -2V46a2 2 0 0 1 2 -2ZM54 44C46 26 30 30 36 40C39 44 46 44 54 44ZM54 44C62 26 78 30 72 40C69 44 62 44 54 44Z" />
      <path className="art__ink" strokeWidth={2.5} d="M54 44C46 26 30 30 36 40C39 44 46 44 54 44ZM54 44C62 26 78 30 72 40C69 44 62 44 54 44Z" />
      <path className="art__knock-fill" d="M73 86a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z" />
      <path className="art__solid" d="M76 86a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z" />
      <path className="art__knock" strokeWidth={3.5} d="M82.4 86L86.4 90L93.6 81.2" />
    </svg>
  );
}

/** No gifts yet: the open box with its lid aside and a pastel tag (the app's `noGifts`). */
export function NoGiftsArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="noGifts" className={`art art--blue ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__solid" d="M36 60H84a8 8 0 0 1 8 8V90a8 8 0 0 1 -8 8H36a8 8 0 0 1 -8 -8V68a8 8 0 0 1 8 -8Z" />
      <path className="art__stone" d="M35 60H85a3 3 0 0 1 3 3V65a3 3 0 0 1 -3 3H35a3 3 0 0 1 -3 -3V63a3 3 0 0 1 3 -3Z" />
      <path className="art__solid" d="M30 46L86 30L90 42L34 58Z" />
      <path className="art__pastel" d="M55 38.8L61 37.1L65 49.1L59 50.8Z" />
    </svg>
  );
}

/** Provider directory: two stalls side by side, the one in front under its pastel awning (the app's `vendorMarket`). */
export function DirectoryArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="vendorMarket" className={`art art--green ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M20 99a40 5 0 1 0 80 0a40 5 0 1 0 -80 0Z" />
      <path className="art__stone" d="M62 30H102V42a5 5 0 0 1 -10 0a5 5 0 0 1 -10 0a5 5 0 0 1 -10 0a5 5 0 0 1 -10 0ZM69 46H95a5 5 0 0 1 5 5V93a5 5 0 0 1 -5 5H69a5 5 0 0 1 -5 -5V51a5 5 0 0 1 5 -5Z" />
      <path className="art__ink" strokeWidth={4} d="M22 48V64M70 48V64" />
      <path className="art__solid" d="M24 62H68a6 6 0 0 1 6 6V92a6 6 0 0 1 -6 6H24a6 6 0 0 1 -6 -6V68a6 6 0 0 1 6 -6Z" />
      <path className="art__knock" strokeWidth={4} d="M36.9 80L43.4 86.5L55.1 72.2" />
      <path className="art__pastel" d="M18 36H74V48a7 7 0 0 1 -14 0a7 7 0 0 1 -14 0a7 7 0 0 1 -14 0a7 7 0 0 1 -14 0Z" />
    </svg>
  );
}

/** A provider's offers: an open box with a pastel price tag (the app's `productBox`). */
export function OffersArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="productBox" className={`art art--green ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M26 99a34 5 0 1 0 68 0a34 5 0 1 0 -68 0Z" />
      <path className="art__stone" d="M26 54L14 40L44 40L50 54ZM86 54L98 40L68 40L62 54Z" />
      <path className="art__solid" d="M32 54H80a6 6 0 0 1 6 6V92a6 6 0 0 1 -6 6H32a6 6 0 0 1 -6 -6V60a6 6 0 0 1 6 -6Z" />
      <path className="art__pastel" d="M44 70L64 70L72 79L64 88L44 88Z" />
      <path className="art__knock-fill" d="M48.4 79a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0Z" />
    </svg>
  );
}

/** A provider's agenda: an open calendar with the pastel spot for the first booking (the app's `freeAgenda`). */
export function AgendaArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="freeAgenda" className={`art art--green ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__solid" d="M38 34H82a10 10 0 0 1 10 10V86a10 10 0 0 1 -10 10H38a10 10 0 0 1 -10 -10V44a10 10 0 0 1 10 -10Z" />
      <path className="art__ink" strokeWidth={5} d="M44 26V40M76 26V40" />
      <path className="art__knock" strokeWidth={3} d="M28 50H92" />
      <path className="art__knock-fill" d="M36.8 62a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0ZM48.8 62a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0ZM60.8 62a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0ZM72.8 62a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0ZM36.8 78a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0ZM48.8 78a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0Z" />
      <path className="art__pastel" d="M70 70H80a4 4 0 0 1 4 4V82a4 4 0 0 1 -4 4H70a4 4 0 0 1 -4 -4V74a4 4 0 0 1 4 -4Z" />
      <path className="art__ink" strokeWidth={2.5} d="M75 73V83M70 78H80" />
    </svg>
  );
}

/** Ask for a quote: the receipt with its torn edge and the pastel coin of the price (the app's `quoteNote`). */
export function QuoteArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="quoteNote" className={`art art--green ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M30 99a30 5 0 1 0 60 0a30 5 0 1 0 -60 0Z" />
      <path className="art__solid" d="M38 20H80a6 6 0 0 1 6 6V96L81 91L76 96L71 91L66 96L61 91L56 96L51 91L46 96L41 91L36 96L32 92V26a6 6 0 0 1 6-6Z" />
      <path className="art__knock" strokeWidth={3} d="M42 36H76M42 48H70M42 60H62" />
      <path className="art__knock-fill" d="M69 78a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z" />
      <path className="art__pastel" d="M72 78a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z" />
      <path className="art__ink" strokeWidth={2.5} d="M78 78a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z" />
    </svg>
  );
}

/** Privacy and terms: a page with its folded corner, three lines and the pastel seal (the app's `legalDoc`). */
export function LegalArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} data-art="legalDoc" className={`art art--gray ${className}`.trim()}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M30 99a30 5 0 1 0 60 0a30 5 0 1 0 -60 0Z" />
      <path className="art__solid" d="M36 20H70L90 40V92a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6Z" />
      <path className="art__stone" d="M70 20V34a6 6 0 0 0 6 6H90Z" />
      <path className="art__knock" strokeWidth={3} d="M40 52H76M40 62H76M40 72H62" />
      <path className="art__knock-fill" d="M68 86a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z" />
      <path className="art__pastel" d="M71 86a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z" />
      <path className="art__ink" strokeWidth={3} d="M76.5 86L80.43 89.93L87.5 81.29" />
    </svg>
  );
}

/** Landing, the host: a garland over the D with the tick (the app's `welcomeHost`). */
export function HostArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} className={`art art--blue ${className}`.trim()}>
      <path className="art__ground" d="M14 56a46 46 0 1 0 92 0a46 46 0 1 0 -92 0Z" />
      <path className="art__shadow" d="M32 99a28 5 0 1 0 56 0a28 5 0 1 0 -56 0Z" />
      <path className="art__ink" strokeWidth={3} d="M10 14Q60 36 110 14" />
      <path className="art__solid" d="M16 20.3L32 20.3L24 36.3ZM52 26L68 26L60 42ZM88 20.3L104 20.3L96 36.3Z" />
      <path className="art__pastel" d="M34 24.57L50 24.57L42 40.57ZM70 24.57L86 24.57L78 40.57Z" />
      <path className="art__solid" d="M41.2 46H54.72a26 26 0 0 1 0 52H41.2a5.2 5.2 0 0 1 -5.2 -5.2V51.2a5.2 5.2 0 0 1 5.2 -5.2Z" />
      <path className="art__knock" strokeWidth={5} d="M45.36 72L54.65 81.29L71.36 60.86" />
    </svg>
  );
}

/** Landing, the guest: the pastel invitation rising out of its envelope (the app's `welcomeGuest`). */
export function GuestArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} className={`art art--blue ${className}`.trim()}>
      <path className="art__ground" d="M14 56a46 46 0 1 0 92 0a46 46 0 1 0 -92 0Z" />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__stone" d="M30 52H90a6 6 0 0 1 6 6V92a6 6 0 0 1 -6 6H30a6 6 0 0 1 -6 -6V58a6 6 0 0 1 6 -6Z" />
      <path className="art__pastel" d="M42 22H78a6 6 0 0 1 6 6V70a6 6 0 0 1 -6 6H42a6 6 0 0 1 -6 -6V28a6 6 0 0 1 6 -6Z" />
      <path className="art__ink" strokeWidth={3} d="M49.5 40L57 47.5L70.5 31" />
      <path className="art__solid" d="M24 56L60 78L96 56V92a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6Z" />
    </svg>
  );
}

/** Landing, the provider: the stall with its pastel awning (the app's `welcomeProvider`). */
export function ProviderArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg {...base} className={`art art--green ${className}`.trim()}>
      <path className="art__ground" d="M14 56a46 46 0 1 0 92 0a46 46 0 1 0 -92 0Z" />
      <path className="art__shadow" d="M24 99a36 5 0 1 0 72 0a36 5 0 1 0 -72 0Z" />
      <path className="art__ink" strokeWidth={4} d="M28 42V60M92 42V60" />
      <path className="art__solid" d="M30 58H90a6 6 0 0 1 6 6V92a6 6 0 0 1 -6 6H30a6 6 0 0 1 -6 -6V64a6 6 0 0 1 6 -6Z" />
      <path className="art__knock" strokeWidth={4} d="M49.5 78L57 85.5L70.5 69" />
      <path className="art__pastel" d="M28 22H92L102 42a7 7 0 0 1-14 0a7 7 0 0 1-14 0a7 7 0 0 1-14 0a7 7 0 0 1-14 0a7 7 0 0 1-14 0a7 7 0 0 1-14 0Z" />
      <path className="art__ink" strokeWidth={2.5} d="M48 22L45 42M60 22V42M72 22L75 42" />
    </svg>
  );
}

/** The landing drawings below share their frame: decorative, the tone class picks the group pastel of the app. */
function Scene({ tone, className, children }: Readonly<{ tone: "blue" | "green" | "gray"; className: string; children: ReactNode }>) {
  return <svg {...base} className={`art art--${tone} ${className}`.trim()}>{children}</svg>;
}

/** Landing, the promise: a paper plane on its way with its pastel trail (the app's `landingSend`). */
export function SendArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <Scene tone="blue" className={className}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M36 99a24 5 0 1 0 48 0a24 5 0 1 0 -48 0Z" />
      <path className="art__stone" d="M100 24L52 64L62 90Z" />
      <path className="art__solid" d="M100 24L16 52L52 64Z" />
      <path className="art__solid" d="M52 64L48 80L60 72Z" />
      <path className="art__knock" strokeWidth={2.5} d="M100 24L52 64" />
      <path className="art__pastel" d="M30.5 80a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0ZM20.5 88a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0ZM12.5 95a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z" />
    </Scene>
  );
}

/** Landing, step one: the arched invitation and the pastel pencil that writes it (the app's `landingCreate`). */
export function CreateArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <Scene tone="blue" className={className}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M30 99a30 5 0 1 0 60 0a30 5 0 1 0 -60 0Z" />
      <path className="art__solid" d="M26 88V47a25 25 0 0 1 50 0V88a10 10 0 0 1 -10 10H36a10 10 0 0 1 -10 -10Z" />
      <path className="art__knock" strokeWidth={3} d="M45 48a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z" />
      <path className="art__knock" strokeWidth={3} d="M38 66H64M42 76H60" />
      <path className="art__knock-fill" d="M105.84 34.43L79.84 80.43A9 9 0 0 1 64.16 71.57L90.16 25.57A9 9 0 0 1 105.84 34.43Z" />
      <path className="art__pastel" d="M103.22 32.95L77.22 78.95A6 6 0 0 1 66.78 73.05L92.78 27.05A6 6 0 0 1 103.22 32.95Z" />
      <path className="art__solid" d="M77.22 78.95L66.78 73.05L66.1 86.45Z" />
    </Scene>
  );
}

/** Landing, step two: the phone and the pastel bubble that carries the link (the app's `landingShare`). */
export function ShareArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <Scene tone="blue" className={className}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M34 99a26 5 0 1 0 52 0a26 5 0 1 0 -52 0Z" />
      <path className="art__solid" d="M38 18H62a10 10 0 0 1 10 10V88a10 10 0 0 1 -10 10H38a10 10 0 0 1 -10 -10V28a10 10 0 0 1 10 -10Z" />
      <path className="art__knock" strokeWidth={3} d="M44 27H56" />
      <path className="art__knock-fill" d="M47 89a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z" />
      <path className="art__knock-fill" d="M60 33H92a13 13 0 0 1 13 13V52a13 13 0 0 1 -13 13H60a13 13 0 0 1 -13 -13V46a13 13 0 0 1 13 -13Z" />
      <path className="art__pastel" d="M60 36H92a10 10 0 0 1 10 10V52a10 10 0 0 1 -10 10H60a10 10 0 0 1 -10 -10V46a10 10 0 0 1 10 -10Z" />
      <path className="art__ink" strokeWidth={2.5} d="M62 44L70 44A5 5 0 0 1 70 54L62 54A5 5 0 0 1 62 44ZM82 44L90 44A5 5 0 0 1 90 54L82 54A5 5 0 0 1 82 44ZM70 49H82" />
    </Scene>
  );
}

/** Landing, step three: the list on its clipboard, two answers ticked and the pastel one to come (the app's `landingReplies`). */
export function RepliesArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <Scene tone="blue" className={className}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M30 99a30 5 0 1 0 60 0a30 5 0 1 0 -60 0Z" />
      <path className="art__solid" d="M37 22H83a9 9 0 0 1 9 9V89a9 9 0 0 1 -9 9H37a9 9 0 0 1 -9 -9V31a9 9 0 0 1 9 -9Z" />
      <path className="art__stone" d="M51 15H69a5 5 0 0 1 5 5V23a5 5 0 0 1 -5 5H51a5 5 0 0 1 -5 -5V20a5 5 0 0 1 5 -5Z" />
      <path className="art__knock" strokeWidth={3} d="M36.1 46L39.6 49.5L45.9 41.8M36.1 64L39.6 67.5L45.9 59.8M54 46H80M54 64H76M54 82H70" />
      <path className="art__pastel" d="M35.5 82a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0Z" />
    </Scene>
  );
}

/** Landing, the closing: the envelope with the card and its pastel seal (the app's `invitation`). */
export function InvitationArt({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <Scene tone="blue" className={className}>
      <path className="art__ground" d={GROUND} />
      <path className="art__shadow" d="M28 99a32 5 0 1 0 64 0a32 5 0 1 0 -64 0Z" />
      <path className="art__stone" d="M40 24H80a6 6 0 0 1 6 6V58a6 6 0 0 1 -6 6H40a6 6 0 0 1 -6 -6V30a6 6 0 0 1 6 -6Z" />
      <path className="art__ink" strokeWidth={3} d="M44 36H76M44 46H66" />
      <path className="art__solid" d="M32 50H88a8 8 0 0 1 8 8V90a8 8 0 0 1 -8 8H32a8 8 0 0 1 -8 -8V58a8 8 0 0 1 8 -8Z" />
      <path className="art__knock" strokeWidth={3} d="M28 56L60 78L92 56" />
      <path className="art__knock-fill" d="M48 78a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z" />
      <path className="art__pastel" d="M51 78a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z" />
      <path className="art__ink" strokeWidth={2.5} d="M55.45 78L58.7 81.25L64.55 74.1" />
    </Scene>
  );
}
