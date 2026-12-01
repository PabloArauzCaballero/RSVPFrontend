import type { Metadata } from "next";
import { LEGAL_ANCHOR_ALIASES, LEGAL_DOCUMENTS, isDraftLegalVersion, legalBlocks, legalSegments, legalVersionLine, type LegalDocument, type Translate } from "@rsvp/i18n/server";
import { routeMetadata } from "../lib/seo";
import { isSupported } from "../lib/locale-negotiation";
import type { AppLocale } from "@rsvp/i18n/server";

/** B6 · A draft (version ending in "-borrador") is published so it can be linked and reviewed, but not indexed until legal review (P6). */
export function legalMetadata(document: LegalDocument, t: Translate, locale: AppLocale): Metadata {
  const base = routeMetadata({ path: LEGAL_DOCUMENTS[document].path, locale: isSupported(locale) ? locale : "es-BO", title: t(`legal.${document}.title`), description: t(`legal.${document}.description`) });
  return isDraftLegalVersion(t("legal.version")) ? { ...base, robots: { index: false, follow: true } } : base;
}

/** A text with its missing legal details ("[RAZÓN SOCIAL]") drawn as visible marks, so the controller finds every one. */
function Rich({ text }: Readonly<{ text: string }>) {
  return <>{legalSegments(text).map((segment, index) => segment.placeholder ? <mark key={index} className="legal-placeholder">{segment.text}</mark> : segment.text)}</>;
}

/**
 * L5 · The privacy policy or the terms: draft notice, version and effective date, a numbered index whose entries jump to each section,
 * and each section with its subheadings, paragraphs and lists. Same copy, order and anchors as the app's LegalScreen.
 */
export function LegalDocumentPage({ document, t }: Readonly<{ document: LegalDocument; t: Translate }>) {
  const { sections } = LEGAL_DOCUMENTS[document];
  const version = t("legal.version");
  const other: LegalDocument = document === "privacy" ? "terms" : "privacy";
  const aliases = Object.entries(LEGAL_ANCHOR_ALIASES[document] ?? {});
  return (
    <main className="legal-page">
      <article className="legal-doc" aria-labelledby="legal-title">
        <header className="legal-header">
          {isDraftLegalVersion(version) ? <p className="legal-draft" role="note">{t("legal.draftBanner")}</p> : null}
          <h1 id="legal-title">{t(`legal.${document}.title`)}</h1>
          <p className="legal-version">{legalVersionLine(t)}</p>
          <p className="legal-lead">{t(`legal.${document}.lead`)}</p>
        </header>
        <nav id="indice" className="legal-toc" aria-labelledby="legal-toc-title">
          <h2 id="legal-toc-title" className="legal-toc-title">{t("legal.contents")}</h2>
          <ol>{sections.map((section) => <li key={section}><a href={`#${section}`}>{t(`legal.${document}.sections.${section}.heading`)}</a></li>)}</ol>
        </nav>
        {sections.map((section, index) => (
          <section key={section} id={section} className="legal-section" aria-labelledby={`${section}-heading`}>
            {aliases.filter(([, target]) => target === section).map(([alias]) => <span key={alias} id={alias} className="legal-alias" />)}
            <h2 id={`${section}-heading`}><span className="legal-num" aria-hidden="true">{index + 1}.</span> {t(`legal.${document}.sections.${section}.heading`)}</h2>
            {legalBlocks(t(`legal.${document}.sections.${section}.body`)).map((block, blockIndex) => block.kind === "heading"
              ? <h3 key={blockIndex}>{block.text}</h3>
              : block.kind === "paragraph"
                ? <p key={blockIndex}><Rich text={block.text} /></p>
                : <ul key={blockIndex}>{block.items.map((item) => <li key={item}><Rich text={item} /></li>)}</ul>)}
          </section>
        ))}
        <footer className="legal-footer">
          <a href="#indice">{t("legal.backToTop")}</a>
          <a href={LEGAL_DOCUMENTS[other].path}>{t(`legal.links.${other}`)}</a>
        </footer>
      </article>
    </main>
  );
}
