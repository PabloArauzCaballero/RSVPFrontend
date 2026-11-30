import { design } from "@rsvp/celebration-theme";
import type { CSSProperties, ReactNode } from "react";
import { applyPalettes, setFontFamily, type DocumentOp } from "../model/ops.js";
import { matchingPalette, suggestedPalettes } from "../model/palettes.js";
import { useEditor } from "./editor-context.js";
import { CheckIcon } from "./icons.js";

/** The words of the host's own invitation the thumbnails show: their names and their date, never a sample couple. */
export interface InvitationIdentity { readonly title: string; readonly subtitle?: string }

const key = (name: string): string => `designEditor.looks.${name}`;

const stack = (familyId: string): string => {
  const family = design.familyById(familyId);
  return family ? `'${family.family}', ${family.fallback}` : "inherit";
};

/**
 * A small cover of the invitation in a given look: its palette, its fonts and the host's own words. It is a sketch to choose by
 * (the real invitation is on the stage and changes as soon as a card is chosen), so it is hidden from assistive technology; the
 * card's name says what it is.
 */
export function MiniInvitation({ document, identity, fallbackTitle }: { readonly document: design.DesignDocumentV2; readonly identity: InvitationIdentity | undefined; readonly fallbackTitle: string }): ReactNode {
  const palette = document.tokens.palettes.light;
  const style = { "--mi-canvas": palette.canvas, "--mi-text": palette.text, "--mi-muted": palette.muted, "--mi-accent": palette.accent, "--mi-fill": palette.accentFill, "--mi-on": palette.onAccent, "--mi-line": palette.line, "--mi-heading": stack(document.tokens.typography.heading.family), "--mi-body": stack(document.tokens.typography.body.family) } as CSSProperties;
  return (
    <span className="de-mini" style={style} aria-hidden="true">
      <span className="de-mini-rule" />
      <span className="de-mini-title">{identity?.title || fallbackTitle}</span>
      {identity?.subtitle ? <span className="de-mini-sub">{identity.subtitle}</span> : null}
      <span className="de-mini-button" />
    </span>
  );
}

/** True when the document wears this template's look (palette and fonts): the card says «En uso». */
const wears = (document: design.DesignDocumentV2, candidate: design.DesignDocumentV2): boolean =>
  document.tokens.typography.heading.family === candidate.tokens.typography.heading.family
  && document.tokens.typography.body.family === candidate.tokens.typography.body.family
  && (Object.keys(candidate.tokens.palettes.light) as design.PaletteRole[]).every((role) => document.tokens.palettes.light[role] === candidate.tokens.palettes.light[role]);

/** Templates as cards that show the host's own invitation in each look. One tap applies it (one undo step). */
export function TemplateCards({ items, identity, onPick }: { readonly items: readonly { readonly id: string; readonly name: string; readonly document: design.DesignDocumentV2 }[]; readonly identity: InvitationIdentity | undefined; readonly onPick: (id: string) => void }): ReactNode {
  const { document, t } = useEditor();
  return (
    <ul className="de-cards" aria-label={t("designEditor.basic.template.label")}>
      {items.map((item) => {
        const inUse = wears(document, item.document);
        return (
          <li key={item.id}>
            <button type="button" className="de-card" aria-current={inUse ? "true" : undefined} aria-label={inUse ? t(key("templateInUse"), { name: item.name }) : t(key("templateUse"), { name: item.name })} data-template={item.id} onClick={() => onPick(item.id)}>
              <MiniInvitation document={item.document} identity={identity} fallbackTitle={t(key("sampleTitle"))} />
              <span className="de-card-name">{item.name}{inUse ? <span className="de-card-tag"><CheckIcon size={14} />{t(key("inUse"))}</span> : null}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const SWATCH_ROLES: readonly design.PaletteRole[] = ["canvas", "accent", "text", "muted", "surface"];

/** Palettes made for this kind of celebration: one tap sets the light and dark colours together (one undo step). */
export function PaletteCards({ tags }: { readonly tags: readonly string[] | undefined }): ReactNode {
  const { document, dispatch, t, now, announce } = useEditor();
  const options = suggestedPalettes(tags);
  const current = matchingPalette(document, options);
  return (
    <div className="de-suggest">
      <h3>{t(key("palettes"))}</h3>
      <ul className="de-palettes">
        {options.map((option) => {
          const name = t(key(`palette.${option.id}`));
          const chosen = current === option.id;
          return (
            <li key={option.id}>
              <button type="button" className="de-palette" aria-current={chosen ? "true" : undefined} aria-label={chosen ? t(key("paletteInUse"), { name }) : t(key("paletteUse"), { name })} data-palette={option.id}
                onClick={() => { dispatch({ type: "edit", op: applyPalettes(option.palettes), at: now() }); announce(t(key("paletteApplied"), { name })); }}>
                <span className="de-palette-swatches" aria-hidden="true">{SWATCH_ROLES.map((role) => <span key={role} style={{ background: option.palettes.light[role] }} />)}</span>
                <span className="de-palette-name">{name}</span>
                {chosen ? <CheckIcon size={16} /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="de-hint">{t(key("palettesHint"))}</p>
    </div>
  );
}

/** Font pairs that work together, from the curated catalogue (heading, body). A test proves every id exists. */
export const FONT_PAIRS: readonly { readonly id: string; readonly heading: string; readonly body: string }[] = [
  { id: "classic", heading: "cormorant-garamond", body: "source-sans-3" },
  { id: "romantic", heading: "great-vibes", body: "lora" },
  { id: "editorial", heading: "playfair-display", body: "work-sans" },
  { id: "modern", heading: "fraunces", body: "dm-sans" },
  { id: "festive", heading: "dancing-script", body: "nunito" },
  { id: "sober", heading: "marcellus", body: "figtree" }
];

const pairOp = (heading: string, body: string): DocumentOp => (doc) => setFontFamily("body", body)(setFontFamily("heading", heading)(doc));

/** One tap sets the heading and body fonts together (one undo step); the selects below stay for a single change. */
export function FontPairs(): ReactNode {
  const { document, dispatch, t, now, announce } = useEditor();
  const { heading, body } = document.tokens.typography;
  return (
    <div className="de-suggest">
      <h3>{t(key("fontPairs"))}</h3>
      <ul className="de-pairs">
        {FONT_PAIRS.map((pair) => {
          const name = t(key(`pair.${pair.id}`));
          const chosen = heading.family === pair.heading && body.family === pair.body;
          const families = `${design.familyById(pair.heading)?.family ?? pair.heading} · ${design.familyById(pair.body)?.family ?? pair.body}`;
          return (
            <li key={pair.id}>
              <button type="button" className="de-pair" aria-current={chosen ? "true" : undefined} aria-label={`${chosen ? t(key("pairInUse"), { name }) : t(key("pairUse"), { name })} (${families})`} data-pair={pair.id}
                onClick={() => { dispatch({ type: "edit", op: pairOp(pair.heading, pair.body), at: now() }); announce(t(key("pairApplied"), { name })); }}>
                <span className="de-pair-sample" aria-hidden="true" style={{ fontFamily: stack(pair.heading) }}>Aa</span>
                <span className="de-pair-text"><span className="de-pair-name">{name}</span><small aria-hidden="true">{families}</small></span>
                {chosen ? <CheckIcon size={16} /> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
