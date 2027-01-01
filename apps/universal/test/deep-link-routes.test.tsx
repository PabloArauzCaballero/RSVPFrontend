import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { APP_LINK_PATHS } from "@rsvp/auth";
import { resolveDeepLink } from "../src/deep-links/router";
import { redirectSystemPath } from "../app/+native-intent";
import { groupOfPath } from "../src/auth/routes";
import { invitationUrl } from "../src/guest/invitation-web-model";
import { PartnerRedirectScreen } from "../src/partner/partner-redirect-screen";
import { fakeClient, renderApp } from "./support";
import { ANDROID_LINK_DATA, resolveLinkDomain } from "../app.config";

const LISTING = "5b383c88-f312-40e2-8b7b-f6d18defef1a";
const APP_DIR = resolve(__dirname, "../app/(guest)");

/** Whether expo-router has a file for an in-app path: a static file wins over `[param]` ones, `index` closes a folder. */
function routeExists(path: string): boolean {
  const segments = path.split("?")[0]!.split("/").filter(Boolean);
  const walk = (dir: string, rest: readonly string[]): boolean => {
    if (rest.length === 0) return existsSync(resolve(dir, "index.tsx"));
    const [head, ...tail] = rest;
    if (tail.length === 0 && (existsSync(resolve(dir, `${head}.tsx`)) || existsSync(resolve(dir, head!, "index.tsx")))) return true;
    if (existsSync(resolve(dir, head!)) && walk(resolve(dir, head!), tail)) return true;
    const dynamic = ["[slug]", "[token]", "[categoria]", "[ciudad]", "[listingId]", "[section]", "[ref]", "[sku]"];
    return dynamic.some((name) => (tail.length === 0 && existsSync(resolve(dir, `${name}.tsx`))) || (existsSync(resolve(dir, name)) && walk(resolve(dir, name), tail)));
  };
  return walk(APP_DIR, segments);
}

describe("public pages open the same screen in the app (no NotFound)", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["https://done.test/c/ana-y-luis/proveedores", "/c/ana-y-luis/proveedores"],
    ["https://done.test/r/" + LISTING, "/r/" + LISTING],
    ["https://done.test/r/" + LISTING + "?surface=GIFT_LIST", "/r/" + LISTING + "?surface=GIFT_LIST"],
    ["https://done.test/p/multicenter", "/p/multicenter"],
    ["https://done.test/p/multicenter/catalogo/sku-1", "/p/multicenter/catalogo/sku-1"],
    ["https://done.test/proveedores", "/proveedores"],
    ["https://done.test/proveedores/catering/la-paz", "/proveedores/catering/la-paz"],
    ["https://done.test/proveedores/catering/", "/proveedores/catering"],
    ["rsvp://r/" + LISTING, "/r/" + LISTING],
    ["rsvp://proveedores/catering", "/proveedores/catering"]
  ];
  it.each(cases)("%s -> %s, which is a route of the app", (url, route) => {
    expect(resolveDeepLink(url)).toBe(route);
    expect(routeExists(route)).toBe(true);
    expect(groupOfPath(route)).toBe("guest");
  });
  it("the native-intent hook turns a full public URL into the in-app path", () => {
    expect(redirectSystemPath({ path: "https://done.test/c/ana-y-luis/proveedores", initial: true })).toBe("/c/ana-y-luis/proveedores");
    expect(redirectSystemPath({ path: "/r/" + LISTING, initial: false })).toBe("/r/" + LISTING);
  });
  it("negative: other pages, other hosts' schemes and too-deep paths are not ours", () => {
    for (const url of ["https://done.test/regalos", "https://done.test/c/ana/otra/cosa", "https://done.test/r", "https://done.test/r/a/b", "https://done.test/proveedores/a/b/c", "ftp://done.test/proveedores", "nope"]) expect(resolveDeepLink(url)).toBeNull();
  });
  it("/r is a public (guest) route, /rsvp/reporte stays the host's", () => {
    expect(groupOfPath("/r/" + LISTING)).toBe("guest");
    expect(groupOfPath("/rsvp/reporte")).toBe("host");
    expect(groupOfPath("/regalos/proveedores")).toBe("host");
  });
});

describe("the invitation's web view loads the site's own pages", () => {
  it("builds the canonical URL on the single origin, with the slug encoded and the language (the cover or a section, never a providers tab)", () => {
    expect(invitationUrl("https://publico.test", "ana y luis", null, "es-BO")).toBe("https://publico.test/c/ana%20y%20luis?lang=es-BO");
    expect(invitationUrl("https://publico.test", "ana", "story", "en-US")).toBe("https://publico.test/c/ana/historia?lang=en-US");
  });
});

describe("/r/{listingId} in the app", () => {
  it("opens the redirector of the public site once and offers a retry", () => {
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://publico.test");
    const open = vi.fn();
    renderApp(<PartnerRedirectScreen listingId={LISTING} onOpen={open} currentOrigin={() => null} />, fakeClient({}).client);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(`https://publico.test/r/${LISTING}?surface=APP`);
    screen.getByTestId("partner-redirect-open").click();
    expect(open).toHaveBeenCalledTimes(2);
    vi.unstubAllEnvs();
  });
  it("negative (loop guard): on the web, when the site is this very origin it opens nothing and shows the error state", () => {
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://publico.test");
    const open = vi.fn();
    renderApp(<PartnerRedirectScreen listingId={LISTING} onOpen={open} currentOrigin={() => "https://publico.test"} />, fakeClient({}).client);
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByTestId("partner-redirect-error").getAttribute("role")).toBe("alert");
    screen.getByTestId("partner-redirect-retry").click();
    expect(open).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
  it("negative: a refused Linking.openURL ends in the error state, and retry tries again", async () => {
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://publico.test");
    const open = vi.fn().mockRejectedValueOnce(new Error("refused")).mockResolvedValue(undefined);
    renderApp(<PartnerRedirectScreen listingId={LISTING} onOpen={open} currentOrigin={() => null} />, fakeClient({}).client);
    await waitFor(() => expect(screen.getByTestId("partner-redirect-error")).toBeTruthy());
    screen.getByTestId("partner-redirect-retry").click();
    await waitFor(() => expect(screen.getByTestId("partner-redirect-opening")).toBeTruthy());
    expect(open).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("partner-redirect-opening").getAttribute("role")).toBe("status");
    vi.unstubAllEnvs();
  });
  it("negative: an id that is not a listing UUID opens nothing and shows the not-available state", () => {
    const open = vi.fn();
    renderApp(<PartnerRedirectScreen listingId="https://wa.me/591" onOpen={open} />, fakeClient({}).client);
    expect(open).not.toHaveBeenCalled();
    expect(screen.queryByTestId("partner-redirect-open")).toBeNull();
  });
});

describe("app.config: link domain and intent filters", () => {
  type Built = { ios?: { associatedDomains?: string[] }; android?: { intentFilters?: { data: { host: string }[] }[] } };
  it("EXPO_PUBLIC_LINK_DOMAIN wins; otherwise the host of the RSVP origin, then of the site URL", () => {
    expect(resolveLinkDomain({ EXPO_PUBLIC_LINK_DOMAIN: " links.test ", EXPO_PUBLIC_RSVP_ORIGIN: "https://otro.test" })).toBe("links.test");
    expect(resolveLinkDomain({ EXPO_PUBLIC_RSVP_ORIGIN: "https://rsvp.test:8443/x", EXPO_PUBLIC_SITE_URL: "https://site.test" })).toBe("rsvp.test");
    expect(resolveLinkDomain({ EXPO_PUBLIC_RSVP_ORIGIN: " ", EXPO_PUBLIC_SITE_URL: "https://site.test/" })).toBe("site.test");
  });
  it("negative: nothing configured, or an origin that is not a URL, claims no domain", () => {
    expect(resolveLinkDomain({})).toBeUndefined();
    expect(resolveLinkDomain({ EXPO_PUBLIC_RSVP_ORIGIN: "no es una url" })).toBeUndefined();
  });
  it("generates associatedDomains and intent filters from the origin variable alone, and none without it", () => {
    vi.stubEnv("EXPO_PUBLIC_LINK_DOMAIN", "");
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://rsvp.test");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    vi.resetModules();
    return import("../app.config").then((module) => {
      const config = module.default({ config: {} as never }) as Built;
      expect(config.ios?.associatedDomains).toEqual(["applinks:rsvp.test"]);
      expect(config.android?.intentFilters?.[0]?.data.every((entry) => entry.host === "rsvp.test")).toBe(true);
      vi.unstubAllEnvs();
      vi.stubEnv("EXPO_PUBLIC_LINK_DOMAIN", "");
      vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "");
      vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
      vi.resetModules();
      return import("../app.config");
    }).then((module) => {
      const config = module.default({ config: {} as never }) as Built;
      expect(config.ios?.associatedDomains).toBeUndefined();
      expect(config.android?.intentFilters).toBeUndefined();
      vi.unstubAllEnvs();
    });
  });
  it("the Android intent filter has exactly the expected data entries, each a host plus ONE of pathPattern / pathPrefix", () => {
    expect(ANDROID_LINK_DATA).toHaveLength(5);
    for (const entry of ANDROID_LINK_DATA) expect(Object.keys(entry).sort()).toEqual([entry.pathPattern !== undefined ? "pathPattern" : "pathPrefix"]);
    vi.stubEnv("EXPO_PUBLIC_LINK_DOMAIN", "links.test");
    vi.resetModules();
    return import("../app.config").then((module) => {
      const config = module.default({ config: {} as never }) as Built;
      const filter = config.android?.intentFilters?.[0] as unknown as { action: string; autoVerify: boolean; category: string[]; data: Record<string, string>[] };
      expect(filter.data).toHaveLength(5);
      expect(filter.data.map(({ scheme, host, ...path }) => ({ scheme, host, keys: Object.keys(path) }))).toEqual(ANDROID_LINK_DATA.map((entry) => ({ scheme: "https", host: "links.test", keys: Object.keys(entry) })));
      expect(filter).toMatchObject({ action: "VIEW", autoVerify: true, category: ["BROWSABLE", "DEFAULT"] });
      vi.unstubAllEnvs();
    });
  });
  it("the Android filters cover the same pages as the AASA list (a prefix or glob per pattern, never /r)", () => {
    const covers = (pattern: string): boolean => ANDROID_LINK_DATA.some((entry) => {
      const sample = pattern.replace(/\*/g, "x");
      if (entry.pathPattern) return new RegExp(`^${entry.pathPattern}$`).test(sample);
      return entry.pathPrefix !== undefined && sample.startsWith(entry.pathPrefix);
    });
    for (const pattern of APP_LINK_PATHS) expect(covers(pattern), pattern).toBe(true);
    expect(ANDROID_LINK_DATA.some((entry) => entry.pathPrefix === "/r" || entry.pathPrefix === "/r/")).toBe(false);
    expect(covers("/r/x")).toBe(false);
  });
});

describe("V6 · the exact rsvp:// links of the iPhone reach their screen", () => {
  it.each([
    ["rsvp://c/ana-y-luis/proveedores", "/c/ana-y-luis/proveedores"],
    ["rsvp://c/ana-y-luis/proveedores/", "/c/ana-y-luis/proveedores"],
    ["rsvp://diseno?c=abc-123", "/diseno?c=abc-123"],
    ["rsvp://p/estudio-luna/cotizar", "/p/estudio-luna/cotizar"],
    ["rsvp://proveedores/fotografia/la-paz", "/proveedores/fotografia/la-paz"],
    ["rsvp://r/" + LISTING, "/r/" + LISTING]
  ])("%s", (url, route) => {
    expect(resolveDeepLink(url)).toBe(route);
    expect(redirectSystemPath({ path: url, initial: true })).toBe(route);
  });
  it("resolves without URL.hostname/pathname, which Hermes does not implement", () => {
    const original = globalThis.URL;
    class HermesUrl { constructor(url: string) { if (!/^[a-z]+:/i.test(url)) throw new TypeError("Invalid URL"); } get hostname(): string { throw new Error("not implemented"); } get pathname(): string { throw new Error("not implemented"); } get protocol(): string { return "rsvp:"; } }
    globalThis.URL = HermesUrl as unknown as typeof URL;
    try {
      expect(resolveDeepLink("rsvp://c/ana/proveedores")).toBe("/c/ana/proveedores");
      expect(resolveDeepLink("rsvp://diseno?c=x")).toBe("/diseno?c=x");
    } finally { globalThis.URL = original; }
  });
  it("negative: an unknown host or an https link to the editor is not opened", () => {
    for (const url of ["rsvp://regalos", "rsvp://diseno/otra", "https://done.test/diseno?c=abc", "rsvp://", "javascript:alert(1)"]) expect(resolveDeepLink(url)).toBeNull();
  });
});
