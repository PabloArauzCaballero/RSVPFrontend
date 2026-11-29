import { afterEach, describe, expect, it, vi } from "vitest";
import { MissingPublicOriginError } from "@rsvp/auth";
import { partnerRedirectUrl } from "../src/platform/partner-link";
import { publicSiteOrigin, siteOrigin } from "../src/platform/site-origin";
import { publicUrl } from "../src/host/device-preview";

const LISTING = "5b383c88-f312-40e2-8b7b-f6d18defef1a";
afterEach(() => { vi.unstubAllEnvs(); });

describe("two origins: personal links vs the public site that serves /r", () => {
  it("with two domains (TEST: app at dev.done…, public site at rsvp-web…), partner links go to the public site, never the app domain", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://dev.done.arauzsoftware.com");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://rsvp-web.161.97.85.216.sslip.io/");
    const url = new URL(partnerRedirectUrl(LISTING, { destination: "WHATSAPP", surface: "APP" }));
    expect(url.origin).toBe("https://rsvp-web.161.97.85.216.sslip.io");
    expect(url.pathname).toBe(`/r/${LISTING}`);
    expect(url.searchParams.get("destination")).toBe("WHATSAPP");
    expect(url.searchParams.get("surface")).toBe("APP");
    // The guests' personal links keep the RSVP origin.
    expect(siteOrigin()).toBe("https://dev.done.arauzsoftware.com");
    expect(publicUrl("ana-y-luis")).toBe("https://rsvp-web.161.97.85.216.sslip.io/c/ana-y-luis");
  });

  it("without EXPO_PUBLIC_SITE_URL (one domain serves both) the RSVP origin is the public site", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.bo");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    expect(publicSiteOrigin()).toBe("https://done.bo");
    expect(partnerRedirectUrl(LISTING, { surface: "GIFT_LIST" })).toBe(`https://done.bo/r/${LISTING}?surface=GIFT_LIST`);
  });

  it("negative: a partner URL is never accepted, only a listing id", () => {
    expect(() => partnerRedirectUrl("https://wa.me/591", { surface: "APP" })).toThrow();
  });
});

describe("one variable is enough (the other is its fallback)", () => {
  it("only EXPO_PUBLIC_SITE_URL: personal links and the public site share it", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://publico.test/");
    expect(siteOrigin()).toBe("https://publico.test");
    expect(publicSiteOrigin()).toBe("https://publico.test");
  });
  it("only EXPO_PUBLIC_RSVP_ORIGIN: the public site (and /r) use it", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://publico.test");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    expect(siteOrigin()).toBe("https://publico.test");
    expect(partnerRedirectUrl(LISTING, { surface: "APP" })).toBe(`https://publico.test/r/${LISTING}?surface=APP`);
  });
  it("negative: a production build with neither variable fails with MissingPublicOriginError", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    expect(() => siteOrigin()).toThrow(MissingPublicOriginError);
    expect(() => publicSiteOrigin()).toThrow(MissingPublicOriginError);
  });
  it("the preview link encodes the slug", () => {
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://publico.test");
    expect(publicUrl("a b/c")).toBe("https://publico.test/c/a%20b%2Fc");
  });
});

describe("R6a: lead context (ctx) of a celebration member", () => {
  it("adds ctx unchanged (encoded) to the redirector link and supports the PREVIEW surface", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.bo");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    const ctx = "lead context+/=de prueba";
    const url = new URL(partnerRedirectUrl(LISTING, { destination: "PRODUCT_PAGE", surface: "GIFT_LIST", celebrationId: "c1", ctx }));
    expect(url.searchParams.get("ctx")).toBe(ctx);
    expect(url.searchParams.get("celebrationId")).toBe("c1");
    expect(partnerRedirectUrl(LISTING, { surface: "PREVIEW" })).toBe(`https://done.bo/r/${LISTING}?surface=PREVIEW`);
  });

  it("without a context (guest, public read, older server) the link has no ctx", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.bo");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    expect(partnerRedirectUrl(LISTING, { surface: "GIFT_LIST", celebrationId: "c1", ctx: null })).toBe(`https://done.bo/r/${LISTING}?surface=GIFT_LIST&celebrationId=c1`);
    expect(partnerRedirectUrl(LISTING, { surface: "GIFT_LIST", celebrationId: "c1", ctx: "" })).not.toContain("ctx");
  });
});

describe("R5 · the redirector link carries the context of the WhatsApp message, never the guest", () => {
  const options = { destination: "WHATSAPP", surface: "GIFT_LIST", celebrationId: "c1", celebrationSlug: "ana-y-luis", giftItemId: "g1", variant: "v1", quantity: 2, locale: "es-BO", city: "santa-cruz" } as const;

  it("adds celebrationSlug, giftItemId, variant, quantity, locale and city next to celebrationId", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.bo");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    expect(Object.fromEntries(new URL(partnerRedirectUrl(LISTING, options)).searchParams)).toEqual({ destination: "WHATSAPP", surface: "GIFT_LIST", celebrationId: "c1", celebrationSlug: "ana-y-luis", giftItemId: "g1", variant: "v1", quantity: "2", city: "santa-cruz", locale: "es-BO" });
  });

  it("adds the eventType code of the celebration and drops one the redirector would refuse", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.bo");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    expect(new URL(partnerRedirectUrl(LISTING, { ...options, eventType: "BABY_SHOWER" })).searchParams.get("eventType")).toBe("BABY_SHOWER");
    for (const eventType of ["baby shower", "", "A", "1WEDDING"]) expect(new URL(partnerRedirectUrl(LISTING, { ...options, eventType })).searchParams.has("eventType")).toBe(false);
    expect(new URL(partnerRedirectUrl(LISTING, { surface: "GIFT_LIST" })).searchParams.has("eventType")).toBe(false);
  });

  it("leaves out what is empty, a null version and a quantity that is not a positive integer", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.bo");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    for (const quantity of [0, -1, 1.5, Number.NaN]) expect(new URL(partnerRedirectUrl(LISTING, { ...options, variant: null, quantity })).searchParams.has("quantity")).toBe(false);
    expect(new URL(partnerRedirectUrl(LISTING, { ...options, variant: null })).searchParams.has("variant")).toBe(false);
  });

  it("without a celebration there is no gift context at all (it is only valid next to its celebration)", () => {
    vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.bo");
    vi.stubEnv("EXPO_PUBLIC_SITE_URL", "");
    expect(partnerRedirectUrl(LISTING, { surface: "GIFT_LIST", locale: "en-US" })).toBe(`https://done.bo/r/${LISTING}?surface=GIFT_LIST&locale=en-US`);
  });
});

