import { describe, expect, it } from "vitest";
import { androidAssetLinks, APP_LINK_PATHS, appleAssociation, MissingPublicOriginError, PERSONAL_LINK_PATHS, publicSiteOrigin, magicLinkUrl, nativeMagicLink, parseMagicLink, parsePersonalLink, personalLinkOrigin, personalLinkUrl, verificationConfigFromEnvironment } from "../src/index.js";

describe("deep links", () => {
  it("REQ-F15-01 · the canonical personal link is ${origin}/c/{slug}/rsvp/{token} and round trips slug and token", () => {
    const link = personalLinkUrl("https://rsvp.example/", "ana-y-luis", "abc/123");
    expect(link.url).toBe("https://rsvp.example/c/ana-y-luis/rsvp/abc%2F123");
    expect(parsePersonalLink(link.url)).toEqual({ slug: "ana-y-luis", token: "abc/123" });
    expect(parseMagicLink(link.url)).toBe("abc/123");
  });
  it("the origin is configurable by environment and never guessed in production variables", () => {
    expect(personalLinkOrigin({ RSVP_PUBLIC_ORIGIN: "https://done.bo/" })).toBe("https://done.bo");
    expect(personalLinkOrigin({ NEXT_PUBLIC_SITE_URL: "https://site.test" })).toBe("https://site.test");
    expect(personalLinkOrigin({ EXPO_PUBLIC_SITE_URL: "https://expo.test" })).toBe("https://expo.test");
    expect(personalLinkOrigin({})).toBe("http://localhost:3000");
  });
  it("L11 · only development and test builds fall back to localhost; any other build fails closed without an origin", () => {
    expect(personalLinkOrigin({}, "development")).toBe("http://localhost:3000");
    expect(personalLinkOrigin({}, "test")).toBe("http://localhost:3000");
    expect(() => personalLinkOrigin({}, "production")).toThrow(MissingPublicOriginError);
    expect(() => personalLinkOrigin({}, "staging")).toThrow(MissingPublicOriginError);
    expect(() => personalLinkOrigin({ RSVP_PUBLIC_ORIGIN: "  ", EXPO_PUBLIC_SITE_URL: "" }, "production")).toThrow(/EXPO_PUBLIC_RSVP_ORIGIN/);
    expect(personalLinkOrigin({ RSVP_PUBLIC_ORIGIN: "https://done.bo/" }, "production")).toBe("https://done.bo");
    expect(personalLinkOrigin({ RSVP_PUBLIC_ORIGIN: "", EXPO_PUBLIC_SITE_URL: "https://expo.test" }, "production")).toBe("https://expo.test");
  });
  it("keeps parsing the legacy token-only links already sent", () => {
    const legacy = magicLinkUrl("https://rsvp.example", "abc/123");
    expect(legacy.url).toBe("https://rsvp.example/rsvp/abc%2F123");
    expect(parsePersonalLink(legacy.url)).toEqual({ slug: null, token: "abc/123" });
    expect(parseMagicLink(legacy.url)).toBe("abc/123");
  });
  it("parses the native fallback scheme, with and without slug, and round trips it", () => {
    expect(parseMagicLink("rsvp://rsvp/abc%2F123")).toBe("abc/123");
    expect(parseMagicLink(nativeMagicLink("a b/c"))).toBe("a b/c");
    expect(parsePersonalLink(nativeMagicLink("tok", "ana-y-luis"))).toEqual({ slug: "ana-y-luis", token: "tok" });
  });
  it("rejects other paths, foreign schemes and malformed input instead of throwing", () => {
    for (const url of ["https://rsvp.example/c/boda", "https://rsvp.example/c/boda/rsvp", "https://rsvp.example/c/rsvp/tok", "https://rsvp.example/rsvp", "ftp://x/rsvp/abc", "not a url", "", "https://rsvp.example/rsvp/%E0%A4%A", "https://rsvp.example/c/a/rsvp/%E0%A4%A"]) expect(parseMagicLink(url)).toBeNull();
  });
  it("REQ-F21-02 · emits platform verification documents for the canonical and the legacy path", () => {
    expect(JSON.parse(appleAssociation({ appleAppId: "TEAM.app", androidPackageName: "app", androidSha256CertFingerprints: [] })).applinks.details[0].paths).toEqual(["/c/*/rsvp/*", "/rsvp/*"]);
    expect([...APP_LINK_PATHS]).toEqual([...PERSONAL_LINK_PATHS, "/c/*/proveedores", "/p/*", "/proveedores", "/proveedores/*"]);
    expect([...APP_LINK_PATHS]).not.toContain("/r/*");
    expect(androidAssetLinks({ appleAppId: "TEAM.app", androidPackageName: "app", androidSha256CertFingerprints: ["AA"] })).toContain("AA");
  });
  it("does not invent production verification identifiers", () => {
    expect(verificationConfigFromEnvironment({})).toBeUndefined();
    expect(verificationConfigFromEnvironment({ RSVP_APPLE_APP_ID: "TEAM.app", RSVP_ANDROID_PACKAGE: "com.rsvp.app", RSVP_ANDROID_SHA256_FINGERPRINTS: "AA, BB" })).toMatchObject({ androidSha256CertFingerprints: ["AA", "BB"] });
  });
});

describe("one origin variable is enough: the same order on every surface", () => {
  const PROD = "production";
  it("personal links: the RSVP origin wins, then the site variables; either one alone works in production", () => {
    expect(personalLinkOrigin({ EXPO_PUBLIC_RSVP_ORIGIN: "https://rsvp.test/" }, PROD)).toBe("https://rsvp.test");
    expect(personalLinkOrigin({ EXPO_PUBLIC_SITE_URL: "https://site.test/" }, PROD)).toBe("https://site.test");
    expect(personalLinkOrigin({ NEXT_PUBLIC_SITE_URL: "https://next.test" }, PROD)).toBe("https://next.test");
    expect(personalLinkOrigin({ EXPO_PUBLIC_RSVP_ORIGIN: "https://rsvp.test", EXPO_PUBLIC_SITE_URL: "https://site.test" }, PROD)).toBe("https://rsvp.test");
    expect(personalLinkOrigin({ RSVP_PUBLIC_ORIGIN: "https://a.test", EXPO_PUBLIC_RSVP_ORIGIN: "https://b.test" }, PROD)).toBe("https://a.test");
  });
  it("public site: the site variables win, then the RSVP origin (and the reverse order never changes the answer for one variable)", () => {
    expect(publicSiteOrigin({ EXPO_PUBLIC_SITE_URL: "https://site.test/" }, PROD)).toBe("https://site.test");
    expect(publicSiteOrigin({ EXPO_PUBLIC_RSVP_ORIGIN: "https://rsvp.test/" }, PROD)).toBe("https://rsvp.test");
    expect(publicSiteOrigin({ RSVP_PUBLIC_ORIGIN: "https://rsvp.test" }, PROD)).toBe("https://rsvp.test");
    expect(publicSiteOrigin({ EXPO_PUBLIC_RSVP_ORIGIN: "https://rsvp.test", EXPO_PUBLIC_SITE_URL: "https://site.test" }, PROD)).toBe("https://site.test");
    expect(publicSiteOrigin({ NEXT_PUBLIC_SITE_URL: "https://next.test", EXPO_PUBLIC_SITE_URL: "https://expo.test" }, PROD)).toBe("https://next.test");
    // Same site variable, same answer for both helpers when it is the only one set.
    expect(publicSiteOrigin({ EXPO_PUBLIC_SITE_URL: "https://one.test" }, PROD)).toBe(personalLinkOrigin({ EXPO_PUBLIC_SITE_URL: "https://one.test" }, PROD));
  });
  it("blank values count as absent; trailing slashes are trimmed", () => {
    expect(publicSiteOrigin({ EXPO_PUBLIC_SITE_URL: "  ", EXPO_PUBLIC_RSVP_ORIGIN: "https://rsvp.test///" }, PROD)).toBe("https://rsvp.test");
  });
  it("negative: production without any variable fails closed with the named error; development and test use the local site", () => {
    expect(() => publicSiteOrigin({}, PROD)).toThrow(MissingPublicOriginError);
    expect(() => publicSiteOrigin({ EXPO_PUBLIC_SITE_URL: "", EXPO_PUBLIC_RSVP_ORIGIN: " " }, PROD)).toThrow(MissingPublicOriginError);
    expect(() => publicSiteOrigin({}, "staging")).toThrow(MissingPublicOriginError);
    expect(publicSiteOrigin({}, "development")).toBe("http://localhost:3000");
    expect(publicSiteOrigin({}, "test")).toBe("http://localhost:3000");
  });
});
