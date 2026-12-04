import { Fragment, type CSSProperties, type ReactNode } from "react";
import { artPalette, artVariables } from "../art/palette.js";
import { drawingById, InvitationArt, ornamentSetById, OrnamentCorner, OrnamentFrame, OrnamentSeparator } from "../art/index.js";
import { giftsPath, hasSectionContent, isMusicHidden, isPhotoImage, partnerHref, readContent, SECTION_PATHS, sectionTitleKey, shownVenues, venueLines, type CelebrationContent, type GalleryImage, type PublicCelebrationView } from "../content.js";
import { Countdown } from "../countdown.js";
import { Dock } from "../dock.js";
import { Flourish } from "../flourish.js";
import { formatDate } from "../format.js";
import type { CelebrationRendererProps } from "../renderer.js";
import { SectionNav } from "../section-nav.js";
import { ActionsBlock, GiftsAction, RsvpAction, SECTIONS } from "../sections/index.js";
import { AudioPlayer, EmbedFacade, MediaBackdrop, MediaImage } from "../media/components.js";
import { embedFromConfig } from "../media/embed.js";
import { LocationView } from "../map/location-view.js";
import { locationLabels } from "../map/labels.js";
import { clampScrim, hasImage, type PublicMedia } from "../media/variants.js";
import { layoutOf, themeVariables } from "../theme.js";
import type { CelebrationTheme, SectionId, Translate } from "../types.js";
import { scopeCss } from "../custom/css.js";
import { gradedVeil, requiredScrim } from "./colour.js";
import { familyById } from "./catalog.js";
import { EXTRA_TEMPLATE_IDS } from "./documents/extra-ids.js";
import { designPalette, fontStack } from "./read.js";
import { blockText, blockTranslations, type BlockTranslations } from "./translate.js";
import { MASKABLE_BLOCKS, type DesignAnimation, type DesignBackground, type PaletteRole, type DesignBlock, type DesignCanvas, type DesignDocumentV2, type DesignElement, type DesignLink, type DesignPage } from "./types.js";

/**
 * F4 b · the renderer of the design document v2 (web). The document is data: tokens become CSS custom properties, every page
 * is a canvas of elements placed on a grid (one canvas for the phone, an optional one from 900 px up), and every element names
 * a block of the registry. Nothing here knows a template by name; the three prototyped ones (Marfil, Piñata, Gala art déco) are
 * documents like any other.
 *
 * What the document cannot take away (P22): the gifts button. Whatever the canvases say, `Dock` carries «Ver regalos»
 * (`/c/{slug}/regalos`, no token) at the bottom of the phone and at the top of the desktop, so the visitor always finds the
 * flow that is the business model. Every provider link goes through `/r/{listingId}`.
 */

export type DesignRendererProps = CelebrationRendererProps & { readonly design: DesignDocumentV2 };

interface Context {
  readonly props: DesignRendererProps;
  readonly design: DesignDocumentV2;
  readonly theme: CelebrationTheme;
  readonly view: PublicCelebrationView;
  readonly content: CelebrationContent;
  /** The ordered photos (gallery and cover): what the gallery section and the cover show. */
  readonly gallery: readonly GalleryImage[];
  /** Every public file of the celebration, whatever its purpose: what blocks and backgrounds of the document point at by id. */
  readonly media: readonly GalleryImage[];
  /** Veil opacity each scheme needs over any picture so the text on it reads at AA. */
  readonly veil: { readonly light: number; readonly dark: number };
  /** The reply's one actions block is on the page (not a section's own page). */
  readonly merged: boolean;
  /** The gifts page stays, without its buttons, because it has content of its own. */
  readonly giftsApart: boolean;
  readonly cover?: GalleryImage;
  readonly t: Translate;
  readonly giftsHref: string;
  /** M7: the texts of the design's blocks in the language shown (`content.blocks`); a block without one keeps the design's text. */
  readonly blockTexts: BlockTranslations;
}

const ROLE_VAR: Readonly<Record<PaletteRole, string>> = {
  canvas: "var(--celebration-canvas)", surface: "var(--celebration-surface)", text: "var(--celebration-text)", muted: "var(--celebration-muted)",
  accent: "var(--celebration-accent)", accentFill: "var(--celebration-accent-fill)", onAccent: "var(--celebration-on-accent)", line: "var(--celebration-line)"
};
const role = (value: PaletteRole | undefined): string | undefined => (value && Object.hasOwn(ROLE_VAR, value) ? ROLE_VAR[value] : undefined);
const FONT_VAR = { heading: "var(--celebration-heading-font)", body: "var(--celebration-body-font)", monogram: "var(--celebration-monogram-font)" } as const;
const BIG_TEXT = 40;
/** A public file as the media components read it. */
const asMedia = (item: GalleryImage): PublicMedia => ({ id: item.id, width: item.width, height: item.height, variants: item.variants });
const COVER_SIZES = "(min-width: 56.25rem) 40rem, 100vw";
const FLUID_DIVISOR = 4.2;

function config(block: DesignBlock): Readonly<Record<string, unknown>> {
  return block.config;
}
const str = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined);

/** Where a link of the document goes. A provider always goes through the redirector; a gifts link never carries a token. */
function hrefOf(link: DesignLink | undefined, context: Context): string | undefined {
  if (!link) return undefined;
  switch (link.kind) {
    case "gifts": return context.giftsHref;
    case "rsvp": return context.props.rsvpHref ?? context.props.rsvpHelpHref;
    case "listing": return partnerHref(link.listingId);
    case "section": {
      const path = Object.hasOwn(SECTION_PATHS, link.section) ? SECTION_PATHS[link.section as SectionId] : undefined;
      return context.props.basePath && path ? `${context.props.basePath}/${path}` : undefined;
    }
    case "url": return /^https:\/\/[^\s]+$/.test(link.href) ? link.href : undefined;
  }
}

function backgroundStyle(background: DesignBackground | undefined): CSSProperties {
  return background?.kind === "colour" ? { background: role(background.role) } : {};
}

/** The blocks whose text sits over the picture an element carries as its own background (the whole element is then the text zone), and over a page photo with a graded veil (each gets the strong panel).
 *  Every block type of the contract is in exactly one of the two lists (a test reads the contract), so a new block cannot reach a photo without a decision about its text. The gifts and reply buttons
 *  are the protected layer: they paint their own surface and take no panel. */
export const NO_TEXT_BLOCKS: readonly string[] = ["image", "illustration", "ornament", "spacer", "giftsCta", "rsvpCta"];
export const TEXT_BLOCK_TYPES: readonly string[] = ["cover", "story", "schedule", "venues", "faq", "recommendations", "dressCode", "heading", "text", "quote", "countdown", "monogram", "imageText", "gallery", "music", "map", "video", "button", "weddingParty", "html"];
const TEXT_BLOCKS: ReadonlySet<string> = new Set(TEXT_BLOCK_TYPES);

/** The veil of a photo, per scheme, as percentages the stylesheet reads. `even` (contract 1.8.0): one veil over the whole photo, raised to what the palette needs for AA. `graded`
 *  (explicit in the document): light over the photo (`elsewhere`) and strong only behind the text (`text`), which the stylesheet paints as a feathered panel behind every text block. Either
 *  way the text sits under at least the veil the palette needs, so it is AA over any picture; the document's own `scrim` can only add. */
function veilLevels(background: Extract<DesignBackground, { kind: "media" }>, context: Context): { readonly graded: boolean; readonly backdrop: { readonly light: number; readonly dark: number }; readonly text: { readonly light: number; readonly dark: number } } {
  const own = background.scrim === undefined ? 0 : clampScrim(background.scrim);
  const light = gradedVeil(designPalette(context.design, "light"), own);
  const dark = gradedVeil(designPalette(context.design, "dark"), own);
  const even = { light: Math.max(own, context.veil.light), dark: Math.max(own, context.veil.dark) };
  const graded = background.veil === "graded";
  return { graded, backdrop: graded ? { light: light.elsewhere, dark: dark.elsewhere } : even, text: graded ? { light: light.text, dark: dark.text } : even };
}

/** A page or element background that is a picture (F6): AVIF/WebP, with the veil the palette needs so the text on top is AA; the document's own veil can only add to it.
 *  On an element that carries text, the whole element is the text zone, so its veil is the strong one. */
function BackgroundMedia({ background, context, priority = false, textZone = false }: { readonly background: DesignBackground | undefined; readonly context: Context; readonly priority?: boolean; readonly textZone?: boolean }): ReactNode {
  if (background?.kind !== "media") return null;
  const file = context.media.find((item) => item.id === background.mediaId);
  if (!file) return null;
  const levels = veilLevels(background, context);
  const veil = textZone ? levels.text : levels.backdrop;
  return <MediaBackdrop media={asMedia(file)} fit={background.fit} light={veil.light} dark={veil.dark} priority={priority} />;
}

/** Variables and marker of a page whose picture carries a graded veil: the strong level the text panels use (`--cd-tv-l`, `--cd-tv-d`). */
function pageVeil(page: DesignPage, context: Context): { readonly attr: "graded" | undefined; readonly style: CSSProperties } {
  const background = page.background;
  if (background?.kind !== "media" || !context.media.some((item) => item.id === background.mediaId)) return { attr: undefined, style: {} };
  const levels = veilLevels(background, context);
  if (!levels.graded) return { attr: undefined, style: {} };
  return { attr: "graded", style: { "--cd-tv-l": `${Math.round(levels.text.light * 100)}%`, "--cd-tv-d": `${Math.round(levels.text.dark * 100)}%` } as CSSProperties };
}

function BackgroundArt({ background }: { readonly background: DesignBackground | undefined }): ReactNode {
  if (background?.kind !== "illustration") return null;
  const drawing = drawingById(background.illustrationId);
  return drawing ? <InvitationArt drawing={drawing} className="cdesign-bg-art" /> : null;
}

/** Templates whose cover photo is put on the axis of the centred text (PL-FE143-V2). */
const PHOTO_ON_TEXT_AXIS: ReadonlySet<string> = new Set(Object.values(EXTRA_TEMPLATE_IDS));

/** Templates drawn and measured with a script title whose facts (date, place, countdown) keep the body face (PL-FE143-V1). Any other design with a script heading keeps the face it had
 * (PL-FE143-R4-1): the marker is only emitted for these, whatever the heading family of a user's design or of one already published. Like `PHOTO_ON_TEXT_AXIS` it is keyed to the theme id. */
const SCRIPT_TITLE_FACTS_IN_BODY: ReadonlySet<string> = new Set(Object.values(EXTRA_TEMPLATE_IDS));

/** The title block of the cover: who, when and where. The photo, when there is one, is part of the same block (PL-A9: every template decides where it goes). When the document centres the text
 * (`typography.align: "center"`) the photo shares its axis (PL-FE143-V2), but only for the templates that were drawn and measured with it (`PHOTO_ON_TEXT_AXIS`): the older templates keep the geometry
 * they had (PL-FE143-R2-2), until the owner decides whether the same fix reaches them. */
function CoverBlock({ block, context, centred }: { readonly block: DesignBlock; readonly context: Context; readonly centred: boolean }): ReactNode {
  const { content, view, t, cover } = context;
  const image = cover && (cover.variants.medium || cover.variants.full || cover.variants.webp || cover.variants.svg) ? asMedia(cover) : null;
  // A title made of the hosts' names ("Ana y Luis") already says who: repeating them underneath is noise.
  const hostsInTitle = content.hosts.length > 0 && content.hosts.every((host) => content.title.includes(host.name));
  return (
    <div className="cdesign-cover" data-variant={str(config(block)["variant"])} data-has-image={image ? "true" : "false"} data-align={centred ? "center" : undefined}>
      {image ? <MediaImage media={image} alt="" priority sizes={COVER_SIZES} className="cdesign-cover-photo" /> : null}
      <div className="cdesign-cover-copy">
        <h1>{content.title}</h1>
        {content.hosts.length && !hostsInTitle ? <p className="celebration-hosts">{content.hosts.map((host) => host.name).join(" & ")}</p> : null}
        {content.eventDate ? <p className="celebration-date"><time dateTime={content.eventDate}>{formatDate(content.eventDate, view.timeZone, view.locale)}</time></p> : null}
        {content.venueName ? <p className="celebration-venue">{content.venueName}</p> : null}
        {str(config(block)["countdown"]) !== "off" ? <Countdown view={view} t={t} now={context.props.now} /> : null}
      </div>
    </div>
  );
}

const initialsOf = (names: readonly string[]): string => names.map((name) => [...name.trim()][0]?.toUpperCase() ?? "").join("");

/** An ornament set id names a separator; `-esquina` and `-marco` name its corner and its frame (the decorative frame of Gala art déco). */
function OrnamentArt({ id, animate }: { readonly id: string; readonly animate: boolean }): ReactNode {
  const frame = id.endsWith("-marco") ? ornamentSetById(id.slice(0, -"-marco".length)) : undefined;
  if (frame) return <OrnamentFrame set={frame} className="cdesign-frame" animate={animate} />;
  const corner = id.endsWith("-esquina") ? ornamentSetById(id.slice(0, -"-esquina".length)) : undefined;
  if (corner) return <OrnamentCorner set={corner} className="cdesign-corner" animate={animate} />;
  const set = ornamentSetById(id);
  return set ? <OrnamentSeparator set={set} className="cdesign-ornament" animate={animate} /> : null;
}

function BlockBody({ block, element, context }: { readonly block: DesignBlock; readonly element: DesignElement; readonly context: Context }): ReactNode {
  const { props, content, gallery, view, t } = context;
  const settings = config(block);
  const draw = element.animation?.entrance === "draw" || settings["drawOnEnter"] === true;
  const sectionProps = {
    content, gallery, timeZone: view.timeZone, locale: view.locale, t, rsvpHref: props.rsvpHref, rsvpHelpHref: props.rsvpHelpHref, rsvpAdaptive: props.rsvpAdaptive,
    giftsHref: context.giftsHref, giftsStatus: props.giftsStatus, ...(props.mapConfigUrl ? { mapConfigUrl: props.mapConfigUrl } : {})
  };
  switch (block.type) {
    case "cover": return <CoverBlock block={block} context={context} centred={element.typography?.align === "center" && PHOTO_ON_TEXT_AXIS.has(context.theme.id)} />;
    case "giftsCta": return <GiftsAction {...sectionProps} label={blockText(block, "label", context.blockTexts)} variant={str(settings["style"])} />;
    case "rsvpCta": return <RsvpAction {...sectionProps} label={blockText(block, "label", context.blockTexts)} variant={str(settings["style"])} />;
    case "story": case "schedule": case "venues": case "gallery": case "faq": case "recommendations": {
      const Body = SECTIONS[block.type];
      return <div className="cdesign-section-body" data-display={str(settings["display"])}><Body {...sectionProps} /></div>;
    }
    case "dressCode": return <div className="cdesign-section-body"><SECTIONS.dressCode {...sectionProps} /></div>;
    case "illustration": {
      const id = str(settings["illustrationId"]) ?? "";
      const drawing = drawingById(id);
      return drawing ? <InvitationArt drawing={drawing} className="cdesign-art" animate={draw} /> : <OrnamentArt id={id} animate={draw} />;
    }
    case "ornament": return str(settings["ornament"]) === "rule" ? <span className="celebration-rule" aria-hidden="true" /> : <Flourish />;
    case "monogram": {
      const text = str(settings["initials"]) ?? initialsOf(content.hosts.map((host) => host.name));
      return text ? <p className="cdesign-monogram" aria-hidden="true">{text}</p> : null;
    }
    case "countdown": return <Countdown view={view} t={t} now={props.now} />;
    case "heading": {
      const level = Math.min(3, Math.max(2, Number(settings["level"]) || 2));
      const Tag = `h${level}` as "h2" | "h3";
      return <Tag className="cdesign-heading">{blockText(block, "text", context.blockTexts)}</Tag>;
    }
    case "text": return <p className="cdesign-text">{blockText(block, "text", context.blockTexts)}</p>;
    case "quote": return <blockquote className="cdesign-quote"><p>{blockText(block, "text", context.blockTexts)}</p></blockquote>;
    case "spacer": return <span className="cdesign-spacer" aria-hidden="true" />;
    case "button": {
      const href = hrefOf(element.link, context);
      const label = blockText(block, "label", context.blockTexts);
      return href && label ? <a className="celebration-cta" href={href} data-variant={str(settings["style"])} {...linkAttributes(element.link)}><span>{label}</span></a> : null;
    }
    case "image": {
      const file = context.media.find((item) => item.id === settings["mediaId"]);
      return file ? <MediaImage media={asMedia(file)} alt={str(settings["alt"]) ?? ""} fit={settings["fit"] === "contain" ? "contain" : "cover"} sizes="(min-width: 56.25rem) 50vw, 100vw" className="cdesign-image" /> : null;
    }
    // F6 (P17): nothing of the provider loads until the guest taps. An id or link off the allowlist draws nothing.
    // 1.8.0: the host's own cover photo for the video (a file of the celebration). Without one, or with one the celebration does not have, nothing of the provider is shown before the tap.
    case "video": {
      const poster = context.media.find((item) => item.id === settings["posterMediaId"] && hasImage(asMedia(item)));
      return <EmbedFacade embed={embedFromConfig("video", settings)} title={content.title} t={t} {...(poster ? { poster: asMedia(poster) } : {})} />;
    }
    case "music": {
      if (settings["source"] === "media") {
        const file = isMusicHidden(view) ? undefined : context.media.find((item) => item.id === settings["ref"]);
        return file?.variants.audio ? <AudioPlayer media={{ ...asMedia(file), durationMs: file.durationMs ?? null }} title={content.title} t={t} /> : null;
      }
      return <EmbedFacade embed={embedFromConfig("music", settings)} title={content.title} t={t} />;
    }
    case "map": {
      // The block points at a venue of the list by position; without one it shows the main venue. Always the host's own point on OpenStreetMap, never a search elsewhere.
      const chosen = content.venues[Number(settings["venueIndex"])];
      const shown = shownVenues(content);
      const venue = (chosen && shown.find((item) => item.key === chosen.key)) || shown[0];
      return venue?.name ? <div className="cdesign-map"><LocationView name={venue.name} lines={venueLines(venue)} location={venue.location} labels={locationLabels(t, venue.name)} mapConfigUrl={props.mapConfigUrl} /></div> : null;
    }
    // Blocks the renderer does not draw yet (wedding party, free HTML) are left out, never half-drawn.
    default: return null;
  }
}

function linkAttributes(link: DesignLink | undefined): Readonly<Record<string, string>> {
  if (link?.kind === "url") return { target: "_blank", rel: "noopener noreferrer nofollow", "data-link-kind": "external" };
  if (link?.kind === "listing") return { rel: "sponsored nofollow", "data-link-kind": "partner" };
  return { "data-link-kind": "internal" };
}

/** A fluid size: the document's pixels on a wide screen, scaled down with the viewport so a long name never leaves the phone. */
function fontSize(size: number): string {
  return size >= BIG_TEXT ? `clamp(${Math.round(size / 2)}px, ${(size / FLUID_DIVISOR).toFixed(2)}vw, ${size}px)` : `${size}px`;
}

/**
 * The typography an element carries on one canvas, as custom properties (`--tm-*` for the phone canvas, `--td-*` for the desktop one).
 * They are variables, not inline declarations, because an inline value always beats a media query: the stylesheet picks the desktop value
 * from 900 px and falls back to the phone value for anything the desktop canvas leaves out (PLA-02: what is missing on desktop is inherited).
 */
function typographyVariables(prefix: "tm" | "td", typography: DesignElement["typography"]): Record<string, string | number> {
  if (!typography) return {};
  const out: Record<string, string | number> = {};
  if (typography.size !== undefined) out[`--${prefix}-size`] = fontSize(typography.size);
  if (typography.weight !== undefined) out[`--${prefix}-weight`] = typography.weight;
  if (typography.align !== undefined) out[`--${prefix}-align`] = typography.align;
  if (typography.lineHeight !== undefined) out[`--${prefix}-lh`] = typography.lineHeight;
  if (typography.letterSpacing !== undefined) out[`--${prefix}-ls`] = `${typography.letterSpacing}em`;
  if (typography.transform !== undefined) out[`--${prefix}-tt`] = typography.transform;
  return out;
}

function elementStyle(element: DesignElement, mobile: DesignElement | undefined, desktop: DesignElement | undefined, desktopTypography: DesignElement["typography"], decorate: boolean): CSSProperties {
  const style: Record<string, string | number | undefined> = {};
  const set = (prefix: string, item: DesignElement | undefined): void => {
    if (!item) return;
    style[`--${prefix}x`] = item.x + 1; style[`--${prefix}y`] = item.y + 1; style[`--${prefix}w`] = item.w; style[`--${prefix}h`] = item.h;
  };
  set("m", mobile);
  set("d", desktop);
  const box = (value: DesignElement["padding"]): string | undefined => (value ? `${value.top}px ${value.right}px ${value.bottom}px ${value.left}px` : undefined);
  const { typography, border } = element;
  return {
    ...style,
    ...typographyVariables("tm", typography),
    ...typographyVariables("td", desktopTypography),
    ...(typography?.colour ? { "--cd-ink": role(typography.colour) } : {}),
    zIndex: element.z,
    margin: box(element.margin),
    padding: box(element.padding),
    borderRadius: element.radius,
    border: border ? `${border.width}px ${border.style} ${role(border.colour)}` : undefined,
    opacity: element.opacity,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
    ...backgroundStyle(element.background),
    ...(typography ? { fontFamily: typography.role ? FONT_VAR[typography.role] : undefined, color: role(typography.colour) } : {}),
    // A named animation (1.8.0) takes its duration from the motion tokens in the stylesheet; only its delay comes from the document.
    ...(element.animation ? { "--cdesign-delay": `${element.animation.delayMs ?? 0}ms`, ...(element.animation.name ? {} : { "--cdesign-duration": `${element.animation.durationMs ?? 700}ms` }) } : {}),
    ...(decorate && element.frame && Object.hasOwn(ROLE_VAR, element.frame.colour) ? { "--cd-frame": role(element.frame.colour) } : {})
  } as CSSProperties;
}

/** A music block that plays the host's own MP3 whose file is hidden by moderation or is not in the public gallery any more. External embeds (YouTube, Spotify) are not files of the media service: they are never judged here. */
function ownMusicGone(block: DesignBlock, context: Context): boolean {
  if (block.type !== "music") return false;
  const settings = config(block);
  if (settings["source"] !== "media") return false;
  return isMusicHidden(context.view) || !context.media.some((item) => item.id === settings["ref"] && item.variants.audio);
}

/**
 * How an element enters. A named animation (1.8.0) replaces the entrance: `aparecer` is the entrance `rise` (the stylesheet's own token), `mecerse` and `revelar-telon` are
 * animations of their own. The gifts and reply buttons never play one (P22).
 */
function animationOf(animation: DesignAnimation | undefined, protectedBlock: boolean): { readonly entrance: string | undefined; readonly named: string | undefined } {
  if (!animation || protectedBlock) return { entrance: undefined, named: undefined };
  if (animation.name === "aparecer") return { entrance: "rise", named: undefined };
  if (animation.name === "mecerse" || animation.name === "revelar-telon") return { entrance: undefined, named: animation.name };
  return { entrance: animation.entrance !== "none" ? animation.entrance : undefined, named: undefined };
}

/** The two panels of a page that opens (`abrir-puertas`) or draws a curtain (`revelar-telon`): decoration only, above the content and below the protected blocks (z-index in the stylesheet), never able to take a click. */
function Doors({ kind }: { readonly kind: "abrir-puertas" | "revelar-telon" }): ReactNode {
  return <span className="cdesign-doors" data-kind={kind} aria-hidden="true"><span className="cdesign-door" data-side="l" />{kind === "abrir-puertas" ? <span className="cdesign-door" data-side="r" /> : null}</span>;
}

/** The reply page carries the one actions block (decision 8): the document's own gifts and reply buttons are replaced by it, so they never appear twice or apart. */
const isActionsBlock = (page: DesignPage): boolean => page.kind === "section" && page.section === "rsvp";
const isButton = (type: string | undefined): boolean => type === "giftsCta" || type === "rsvpCta";

/** The gifts page keeps whatever is its own (its illustration, texts, background): its two action buttons, gifts or reply, are the block's (PL-139-01, PL-139-R2-04). */
function hasOwnContent(page: DesignPage, design: DesignDocumentV2): boolean {
  const types = new Map(design.blocks.map((block) => [block.id, block.type]));
  const elements = [...page.canvases.mobile.elements, ...(page.canvases.desktop?.elements ?? [])];
  return Boolean(page.background) || elements.some((item) => item.visible && !isButton(types.get(item.block)));
}

/** Blocks whose box is the height the document gives them (a photo, an empty space, a player, a map): their rows are the design. */
const AREA_SIZED_BLOCKS: readonly string[] = ["image", "spacer", "video", "music", "map"];

/**
 * V6 · The rows of the phone cover, when it flows. A flow canvas grows with its content, but every row also has a minimum
 * (`rowHeight`), so an element spanning `h` rows takes at least `h × rowHeight` even when its drawing is shorter. Under the cover's
 * last element nothing uses that remainder: a thin ornament of 8 rows (64 px) drawn 20 px tall left a 44 px empty band between it
 * and the section tabs, on the guest's phone and in the editor alike. From the row where the last element starts, the rows have no
 * minimum and take only what their content needs; the rows above keep theirs, so the spacing the document sets between elements
 * stays. When a photo, a spacer, a player or a map reaches those rows their height is the design, and nothing changes.
 */
export function coverTailRows(elements: readonly DesignElement[], blocks: ReadonlyMap<string, { readonly type: string }>, rowHeight: number): string | undefined {
  if (elements.length === 0) return undefined;
  const end = Math.max(...elements.map((item) => item.y + item.h));
  const lastStart = Math.max(...elements.map((item) => item.y));
  if (elements.some((item) => item.y + item.h > lastStart && AREA_SIZED_BLOCKS.includes(blocks.get(item.block)?.type ?? ""))) return undefined;
  const tail = `repeat(${end - lastStart}, minmax(0, auto))`;
  return lastStart > 0 ? `repeat(${lastStart}, minmax(${rowHeight}px, auto)) ${tail}` : tail;
}

function Canvas({ page, context }: { readonly page: DesignPage; readonly context: Context }): ReactNode {
  const { mobile, desktop } = page.canvases;
  const byId = (canvas: DesignCanvas | undefined): Map<string, DesignElement> => new Map((canvas?.elements ?? []).filter((item) => item.visible).map((item) => [item.id, item]));
  const blocks = new Map(context.design.blocks.map((block) => [block.id, block]));
  // The block has both buttons: the reply page loses its own, and so does the gifts page when the block is on the page. On the gifts section's own page there is no block, so its buttons stay.
  const dropped = isActionsBlock(page) || (context.merged && page.section === "gifts") ? isButton : undefined;
  const without = (map: Map<string, DesignElement>): Map<string, DesignElement> => (dropped ? new Map([...map].filter(([, item]) => !dropped(blocks.get(item.block)?.type))) : map);
  const phone = without(byId(mobile));
  const wide = without(byId(desktop));
  const ids = [...new Set([...phone.keys(), ...wide.keys()])];
  // A canvas whose only element was a button that moved into the block has nothing left to draw: no empty box (PL-139-07).
  if (dropped && ids.length === 0) return null;
  const rows = page.kind === "cover" && mobile.mode === "flow" ? coverTailRows([...phone.values()], blocks, mobile.rowHeight) : undefined;
  const vars = { "--cd-cols-m": mobile.columns, "--cd-row-m": `${mobile.rowHeight}px`, "--cd-cols-d": desktop?.columns ?? mobile.columns, "--cd-row-d": `${(desktop ?? mobile).rowHeight}px`, ...(rows ? { "--cd-rows-m": rows } : {}) } as CSSProperties;
  return (
    <div className="cdesign-canvas" data-mode={mobile.mode} data-desktop={desktop ? "" : undefined} style={vars}>
      {page.animation?.name === "abrir-puertas" || page.animation?.name === "revelar-telon" ? <Doors kind={page.animation.name} /> : null}
      {ids.map((id) => {
        const element = (phone.get(id) ?? wide.get(id)) as DesignElement;
        const block = blocks.get(element.block);
        if (!block) return null;
        // Only a desktop canvas of its own can carry desktop typography; without one the phone values apply at every width.
        const desktopTypography = desktop ? wide.get(id)?.typography : undefined;
        // F7: an own MP3 that moderation hid, or that the media service no longer lists, leaves no empty box in the grid (the rest of the page and the buttons stay).
        if (ownMusicGone(block, context)) return null;
        const protectedBlock = block.type === "giftsCta" || block.type === "rsvpCta";
        // The block's content goes in the author container; the gifts and reply buttons do not: they are the grid item itself, a sibling layer the stylesheet cannot reach.
        const content = <BlockBody block={block} element={element} context={context} />;
        const body = protectedBlock ? content : <div className="cdesign-author">{content}</div>;
        const href = block.type === "button" || block.type === "giftsCta" || block.type === "rsvpCta" ? undefined : hrefOf(element.link, context);
        const { entrance, named } = animationOf(element.animation, protectedBlock);
        // Contract 1.8.0 (P22): a mask, a frame or a named animation never reaches the gifts or reply buttons, whatever the document says; a mask only cuts blocks without text.
        const decorated = protectedBlock ? {} : {
          "data-mask": element.mask && MASKABLE_BLOCKS.includes(block.type) ? element.mask : undefined,
          "data-frame": element.frame && Object.hasOwn(ROLE_VAR, element.frame.colour) ? element.frame.style : undefined,
          "data-anim": named
        };
        return (
          <div key={id} className={block.type === "giftsCta" || block.type === "rsvpCta" ? "cdesign-el rsvp-protected" : "cdesign-el"} data-block={block.type} data-m={phone.has(id) ? "" : undefined} data-d={wide.has(id) || (!desktop && phone.has(id)) ? "" : undefined}
            data-entrance={entrance} data-sized={element.typography?.size !== undefined ? "" : undefined} data-sized-d={(desktopTypography?.size ?? element.typography?.size) !== undefined ? "" : undefined} data-round={element.radius ? "" : undefined} data-bg-media={element.background?.kind === "media" ? "" : undefined} data-text={TEXT_BLOCKS.has(block.type) ? "" : undefined} {...decorated}
            style={elementStyle(element, phone.get(id), wide.get(id) ?? (desktop ? undefined : phone.get(id)), desktopTypography, !protectedBlock)}>
            <BackgroundMedia background={element.background} context={context} textZone={TEXT_BLOCKS.has(block.type)} />
            {href ? <a href={href} className="cdesign-el-link" {...linkAttributes(element.link)}>{body}</a> : body}
          </div>
        );
      })}
    </div>
  );
}

const NOT_COLOUR = new Set(["--celebration-radius", "--celebration-gap", "--celebration-max-width", "--celebration-heading-scale"]);
const isColourVariable = (name: string): boolean => name.startsWith("--celebration-") && !name.endsWith("-font") && !NOT_COLOUR.has(name);

/**
 * The colours of both schemes as rules, not inline (an inline value always wins over a media query, so the dark palette could never
 * apply): light as the base and the document's own dark palette under `prefers-color-scheme: dark`, both scoped to the article that
 * follows the system. Values come from `readDesign`, which accepts only `#RRGGBB`, and from art colour mixes computed from them.
 */
function SystemColours({ theme }: { readonly theme: CelebrationTheme }): ReactNode {
  const rule = (scheme: "light" | "dark"): string => Object.entries(themeVariables(theme, scheme)).filter(([name]) => isColourVariable(name)).map(([name, value]) => `${name}:${value}`).join(";");
  const scope = '.celebration-design[data-scheme-source="system"]';
  return <style>{`${scope}{${rule("light")};color-scheme:light}@media (prefers-color-scheme:dark){${scope}{${rule("dark")};color-scheme:dark}}`}</style>;
}

/** The scope of the author's stylesheet: the container that holds ONLY the content of the blocks (`.cdesign-author`). Every rule is rebuilt as `.cdesign-author <selector>`, so no author selector can match the root, `main`, a page, the canvas, a grid item or the protected blocks, which are not inside any `.cdesign-author`. */
const CUSTOM_SCOPE = ".cdesign-author";

/**
 * The advanced CSS of the document (F5, P12). It is not trusted: it is parsed and rebuilt from the typed allowlist of F5 (`custom/css.ts`, a copy of the
 * one in the editor, FE #122): every selector under the root class and away from the gifts and reply buttons (`.rsvp-protected`), no escapes, no
 * `@import`, `image-set()`, `attr()`, `expression()`, and `url()` only toward the media store. The result goes in as the TEXT of a `<style>`
 * (React sets `textContent`; never `innerHTML`), and "<" cannot occur in it. What the allowlist drops is simply not painted.
 */
export function CustomCss({ design }: { readonly design: DesignDocumentV2 }): ReactNode {
  const source = typeof design.custom?.css === "string" ? design.custom.css : "";
  if (!source.trim()) return null;
  const { css } = scopeCss(source, { scope: CUSTOM_SCOPE });
  return css ? <style data-celebration-custom="">{css}</style> : null;
}

function PageBlock({ page, context, only }: { readonly page: DesignPage; readonly context: Context; readonly only?: SectionId }): ReactNode {
  const { t } = context;
  const section = page.section as SectionId | undefined;
  const inner = <><BackgroundArt background={page.background} /><BackgroundMedia background={page.background} context={context} priority={page.kind === "cover"} /><Canvas page={page} context={context} /></>;
  const veil = pageVeil(page, context);
  // `aparecer` on a page is the entrance of its canvas; the doors and the curtain are drawn inside the canvas.
  const pageAnimation = page.animation?.name;
  const shared = { "data-style": page.style, "data-bg-media": page.background?.kind === "media" ? "" : undefined, "data-veil": veil.attr, "data-page-anim": pageAnimation } as const;
  if (page.kind === "cover") {
    return <header className="cdesign-page" data-page-kind="cover" data-page={page.id} {...shared} style={{ ...backgroundStyle(page.background), ...veil.style }}>{inner}</header>;
  }
  if (!section) return null;
  const headingId = `section-${section}`;
  return (
    <section id={section} className="cdesign-page" data-page-kind="section" data-section={section} data-page={page.id} {...shared} aria-labelledby={headingId} style={{ ...backgroundStyle(page.background), ...veil.style }}>
      <h2 id={headingId} className={only ? "celebration-visually-hidden" : "cdesign-page-title"}>{t(section === "rsvp" ? "celebration.actions.title" : sectionTitleKey(section))}</h2>
      {section === "gifts" ? <div className="cdesign-intro"><p>{t("celebration.gifts.intro")}</p></div> : null}
      {section === "rsvp" ? <div className="cdesign-intro"><p>{t("celebration.rsvp.body")}</p>{context.giftsApart ? null : <p>{t("celebration.gifts.intro")}</p>}</div> : null}
      {inner}
      {section === "rsvp" ? <div className="cdesign-actions"><ActionsBlock t={t} giftsHref={context.giftsHref} giftsStatus={context.props.giftsStatus} rsvpHref={context.props.rsvpHref} rsvpHelpHref={context.props.rsvpHelpHref} rsvpAdaptive={context.props.rsvpAdaptive} /></div> : null}
    </section>
  );
}

export function DesignRenderer(props: DesignRendererProps): ReactNode {
  const { theme, view, design, t } = props;
  const media = props.gallery ?? [];
  const gallery = media.filter(isPhotoImage);
  const content = readContent(view);
  const layout = layoutOf(theme);
  const scheme = props.colorScheme;
  const palette = designPalette(design, scheme ?? "light");
  const cover = gallery.find((image) => image.isCover);
  const veil = { light: requiredScrim(designPalette(design, "light")), dark: requiredScrim(designPalette(design, "dark")) };
  const available = theme.sections.filter((section) => hasSectionContent(section, content, gallery));
  const monogram = design.tokens.typography.monogram;
  // Following the system, the colours live in `SystemColours` rules; a forced scheme sets them inline.
  const style = {
    ...Object.fromEntries(Object.entries(themeVariables(theme, scheme ?? "light")).filter(([name]) => scheme !== undefined || !isColourVariable(name))),
    "--celebration-monogram-font": monogram ? fontStack(monogram) : "var(--celebration-heading-font)",
    "--celebration-space": "clamp(1rem, 4vw, 2rem)",
    "--cd-tv-l": `${Math.round(gradedVeil(designPalette(design, "light")).text * 100)}%`,
    "--cd-tv-d": `${Math.round(gradedVeil(designPalette(design, "dark")).text * 100)}%`,
    ...(scheme ? artVariables(artPalette(palette)) : {})
  } as CSSProperties;
  const placed = design.pages.filter((page) => page.kind === "cover" || (page.section && available.includes(page.section as SectionId)));
  // Decision 8: the button of the gifts page lives in the reply page's one block. The page itself stays when it has anything of its own (PL-139-01); without it, there is nothing to keep and it folds into the block.
  const merged = !props.only && placed.some((page) => isActionsBlock(page));
  const giftsPage = placed.find((page) => page.kind === "section" && page.section === "gifts");
  const giftsApart = merged && giftsPage !== undefined && hasOwnContent(giftsPage, design);
  const context: Context = { props, design, theme, view, content, gallery, media, veil, ...(cover ? { cover } : {}), t, giftsHref: giftsPath(view.slug), merged, giftsApart, blockTexts: blockTranslations(view.content) };
  const pages = props.only ? placed.filter((page) => page.kind === "section" && page.section === props.only) : placed.filter((page) => !(merged && page === giftsPage && !giftsApart));
  return (
    <article className="celebration celebration-design" data-design="2" data-layout={theme.layout} data-color-scheme={scheme ?? "light"} data-scheme-source={scheme ? "prop" : "system"}
      data-section-style={theme.sectionStyle} data-divider={layout.divider} data-images={layout.imageTreatment} data-heading-face={SCRIPT_TITLE_FACTS_IN_BODY.has(theme.id) && familyById(design.tokens.typography.heading.family)?.category === "script" ? "script" : undefined} lang={view.locale} style={style}>
      {scheme ? null : <SystemColours theme={theme} />}
      <CustomCss design={design} />
      <Dock t={t} giftsHref={context.giftsHref} giftsStatus={props.giftsStatus} rsvpHref={props.rsvpHref} rsvpHelpHref={props.rsvpHelpHref} rsvpAdaptive={props.rsvpAdaptive} />
      {props.only ? <header className="celebration-hero" data-hero="compact"><p className="celebration-eyebrow">{content.title}</p><h1>{t(`celebration.sections.${props.only}`)}</h1></header> : null}
      {props.only ? <SectionNav props={props} sections={available} /> : null}
      <main className="cdesign-pages">
        {pages.map((page, index) => (
          <Fragment key={page.id}>
            <PageBlock page={page} context={context} {...(props.only ? { only: props.only } : {})} />
            {/* The section links sit under the cover, so the first screen says who and when before it lists sections. */}
            {!props.only && index === 0 ? <SectionNav props={props} sections={available} /> : null}
          </Fragment>
        ))}
      </main>
    </article>
  );
}
