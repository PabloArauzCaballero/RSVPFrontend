import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionNav } from "./section-nav.js";
import type { Translate } from "./types.js";

const t: Translate = (key) => key;
const nav = (props: Partial<Parameters<typeof SectionNav>[0]["props"]> = {}, sections: Parameters<typeof SectionNav>[0]["sections"] = ["story", "faq"]) =>
  new DOMParser().parseFromString(renderToStaticMarkup(<SectionNav props={{ basePath: "/c/ana", t, ...props }} sections={sections} />), "text/html");

describe("SectionNav · providers tab", () => {
  it("has no providers tab without providersHref", () => {
    expect(nav().querySelector('[data-testid="nav-providers"]')).toBeNull();
  });
  it("adds the tab last, with the address it was given, only when providersHref is given", () => {
    const links = [...nav({ providersHref: "/c/ana/proveedores?lang=es-BO" }).querySelectorAll("nav.celebration-nav a")];
    expect(links.at(-1)?.getAttribute("href")).toBe("/c/ana/proveedores?lang=es-BO");
    expect(links.at(-1)?.textContent).toBe("celebration.nav.providers");
    expect(links.at(-1)?.hasAttribute("aria-current")).toBe(false);
  });
  it("marks the tab (and not Inicio) as the current page when it is the page shown", () => {
    const current = nav({ providersHref: "/c/ana/proveedores", providersCurrent: true }, []).querySelectorAll('a[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]?.getAttribute("href")).toBe("/c/ana/proveedores");
  });
  it("renders nothing without a base path, and nothing without sections or tab", () => {
    expect(renderToStaticMarkup(<SectionNav props={{ t, providersHref: "/x" }} sections={["story"]} />)).toBe("");
    expect(nav({}, []).querySelector("nav")).toBeNull();
  });
});
