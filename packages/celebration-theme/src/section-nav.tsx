import type { ReactNode } from "react";
import { SECTION_PATHS } from "./content.js";
import { NavScroll } from "./section-nav-scroll.js";
import type { SectionId, Translate } from "./types.js";

export interface SectionNavProps {
  readonly basePath?: string;
  readonly only?: SectionId;
  /** Address of «Proveedores para mi evento», already built by the host app (it decides whether the tab exists: flag on and catalogue with providers). Absent, no tab. */
  readonly providersHref?: string;
  /** The page being shown is the providers tab itself: it is the current page, not «Inicio». */
  readonly providersCurrent?: boolean;
  readonly t: Translate;
}

/** The section links under the cover. Shared by the v1 renderer and the design renderer; absent without a base path. */
export function SectionNav({ props, sections }: { readonly props: SectionNavProps; readonly sections: readonly SectionId[] }): ReactNode {
  const linked = sections.filter((section) => SECTION_PATHS[section]);
  if (!props.basePath || (!linked.length && !props.providersHref)) return null;
  return (
    <NavScroll className="celebration-nav" ariaLabel={props.t("celebration.nav.label")}>
      <a href={props.basePath} aria-current={props.only || props.providersCurrent ? undefined : "page"} data-link-kind="internal">{props.t("celebration.nav.home")}</a>
      {linked.map((section) => (
        <a key={section} href={`${props.basePath}/${SECTION_PATHS[section]}`} aria-current={props.only === section ? "page" : undefined} data-link-kind="internal">
          {props.t(`celebration.sections.${section}`)}
        </a>
      ))}
      {props.providersHref ? (
        <a href={props.providersHref} aria-current={props.providersCurrent ? "page" : undefined} data-link-kind="internal" data-testid="nav-providers">{props.t("celebration.nav.providers")}</a>
      ) : null}
    </NavScroll>
  );
}
