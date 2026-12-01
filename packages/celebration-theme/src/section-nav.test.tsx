import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionNav } from "./section-nav.js";
import type { Translate } from "./types.js";

const t: Translate = (key) => key;
const nav = (props: Partial<Parameters<typeof SectionNav>[0]["props"]> = {}, sections: Parameters<typeof SectionNav>[0]["sections"] = ["story", "faq"]) =>
  new DOMParser().parseFromString(renderToStaticMarkup(<SectionNav props={{ basePath: "/c/ana", t, ...props }} sections={sections} />), "text/html");

describe("SectionNav · only the invitation's own sections (providers are for the host)", () => {
  // A caller that still hands the old `providersHref` (a stale build, an untyped caller) gets no tab: the bar has no such slot any more.
  const stale = { providersHref: "/c/ana/proveedores?lang=es-BO", providersCurrent: true } as unknown as Partial<Parameters<typeof SectionNav>[0]["props"]>;
  it("never links to a providers page, not even when a caller still passes the old address", () => {
    for (const doc of [nav(), nav(stale), nav(stale, ["story", "schedule", "venues", "gallery", "gifts", "faq", "recommendations"])]) {
      expect(doc.querySelector('[data-testid="nav-providers"]')).toBeNull();
      expect([...doc.querySelectorAll("nav.celebration-nav a")].map((link) => link.getAttribute("href")).filter((href) => href?.includes("proveedores"))).toEqual([]);
    }
  });
  it("«Inicio» stays the current page on the cover, and the links are «Inicio» plus one per section", () => {
    const links = [...nav(stale).querySelectorAll("nav.celebration-nav a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/c/ana", "/c/ana/historia", "/c/ana/faq"]);
    expect(nav(stale).querySelectorAll('a[aria-current="page"]')[0]?.getAttribute("href")).toBe("/c/ana");
  });
  it("renders nothing without a base path, and nothing without sections", () => {
    expect(renderToStaticMarkup(<SectionNav props={{ t, ...stale }} sections={["story"]} />)).toBe("");
    expect(nav(stale, []).querySelector("nav")).toBeNull();
  });
});
