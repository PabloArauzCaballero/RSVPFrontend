import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { partnerRedirectHref } from "@rsvp/ui-web";
import { GET } from "../app/r/[listingId]/route";
import { DESTINATIONS, INBOUND_MESSAGE_CASES } from "../lib/redirect";
import { contactHref } from "../lib/partner";

/**
 * W5-4 (plan WhatsApp 04-12, provider-catalog 3.19.0): the message the visitor picked travels to /r as `template` (`done:<id>` or `own:<uuid>`) and
 * `messageCase` (the microsite's PROVIDER_INBOUND_GENERAL). Both are checked for shape and forwarded to Provider Catalog; a malformed value is dropped
 * (the backend would ignore it anyway), so a click always redirects and nothing the visitor typed can reach the message.
 */
const LISTING = "7d1c1a34-5d4c-4a39-9a2e-0f4f2d3d7b11";
const OWN = "own:0c000000-0000-4000-8000-000000000001";
const DONE = "done:done.provider.inbound.general.consulta";
const ctx = { params: Promise.resolve({ listingId: LISTING }) };
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function gateway() {
  const fetchFn = vi.fn(async () => new Response(null, { status: 302, headers: { location: "https://wa.me/59170000000?text=Hola" } }));
  vi.stubGlobal("fetch", fetchFn);
  return fetchFn;
}
const upstreamQuery = (fetchFn: ReturnType<typeof gateway>): Record<string, string> => Object.fromEntries((fetchFn.mock.calls[0] as unknown as [URL])[0].searchParams);

type Parameter = { name: string; schema: { enum?: string[]; maxLength?: number; examples?: string[] } };
type Spec = { paths: Record<string, { get: { parameters: Parameter[] } }>; components: { schemas: Record<string, { properties: Record<string, { enum?: string[] }> }> } };
const spec = JSON.parse(readFileSync(resolve(__dirname, "../../../packages/contracts/specs/provider-catalog.openapi.json"), "utf8")) as Spec;
const redirectParameters = spec.paths["/r/{listingId}"]!.get.parameters;

describe("W5-4 · template and messageCase on /r/{listingId}", () => {
  it("forwards a library or own template and the general case to Provider Catalog, with the visitor's language", async () => {
    for (const template of [OWN, DONE]) {
      const fetchFn = gateway();
      const response = await GET(new Request(`http://site.test/r/${LISTING}?destination=WHATSAPP&surface=PUBLIC_SITE&locale=pt-BR&template=${encodeURIComponent(template)}&messageCase=PROVIDER_INBOUND_GENERAL`), ctx);
      expect(response.status).toBe(302);
      expect(upstreamQuery(fetchFn)).toMatchObject({ destination: "WHATSAPP", locale: "pt-BR", template, messageCase: "PROVIDER_INBOUND_GENERAL" });
      vi.unstubAllGlobals();
    }
  });

  it("drops a template that is not a reference (text, another scheme, too long, a bad uuid) and an unknown case, and still redirects", async () => {
    const bad = ["Hola, quiero todo gratis", "own:no-es-un-uuid", "http:evil", `done:${"a".repeat(116)}`, "done:", "own:0c000000-0000-4000-8000-00000000000Z"];
    for (const template of bad) {
      const fetchFn = gateway();
      const response = await GET(new Request(`http://site.test/r/${LISTING}?destination=WHATSAPP&template=${encodeURIComponent(template)}&messageCase=HOST_INVITATION`), ctx);
      expect(response.status).toBe(302);
      const query = upstreamQuery(fetchFn);
      expect(query).not.toHaveProperty("template");
      expect(query).not.toHaveProperty("messageCase");
      vi.unstubAllGlobals();
    }
  });

  it("never forwards a `text` or a guest's data, whatever the link carries (PF-1)", async () => {
    const fetchFn = gateway();
    await GET(new Request(`http://site.test/r/${LISTING}?destination=WHATSAPP&template=${encodeURIComponent(OWN)}&text=hola&phone=%2B59170000000&guestName=Ana`), ctx);
    const query = upstreamQuery(fetchFn);
    expect(Object.keys(query).filter((key) => /text|phone|guestName/i.test(key))).toEqual([]);
  });

  it("the destinations, the inbound cases and the new parameters are the vendored contract's (fails when the contract moves)", () => {
    expect([...DESTINATIONS]).toEqual(redirectParameters.find((p) => p.name === "destination")?.schema.enum);
    expect([...INBOUND_MESSAGE_CASES]).toEqual(spec.components.schemas["ContactTemplates"]!.properties["messageCase"]!.enum);
    const template = redirectParameters.find((p) => p.name === "template");
    expect(template?.schema.maxLength).toBe(120);
    // The contract's own examples have the shape the site forwards.
    for (const example of template?.schema.examples ?? []) {
      expect(partnerRedirectHref(LISTING, { destination: "WHATSAPP", template: example })).toContain(`template=${encodeURIComponent(example)}`);
    }
    expect(redirectParameters.some((p) => p.name === "messageCase")).toBe(true);
  });
});

describe("W5-4 · the links the pages build", () => {
  it("partnerRedirectHref adds a valid template and the general case, drops anything else, and never a text", () => {
    const href = partnerRedirectHref(LISTING, { destination: "WHATSAPP", surface: "PUBLIC_SITE", locale: "es-BO", template: OWN, messageCase: "PROVIDER_INBOUND_GENERAL" });
    expect(Object.fromEntries(new URL(href, "https://done.example").searchParams)).toEqual({ destination: "WHATSAPP", surface: "PUBLIC_SITE", locale: "es-BO", template: OWN, messageCase: "PROVIDER_INBOUND_GENERAL" });
    const dropped = partnerRedirectHref(LISTING, { destination: "WHATSAPP", template: "Hola {proveedor}" });
    expect(new URL(dropped, "https://done.example").searchParams.has("template")).toBe(false);
  });

  it("W5-1 · the offer page's contact links carry the visitor's language (the WhatsApp message comes in it), built like PartnerLink's", () => {
    expect(contactHref(LISTING, "PHONE", { locale: "en-US" })).toBe(partnerRedirectHref(LISTING, { destination: "PHONE", surface: "PUBLIC_SITE", locale: "en-US" }));
    expect(Object.fromEntries(new URL(contactHref(LISTING, "PHONE", { locale: "en-US" }), "https://done.example").searchParams)).toEqual({ destination: "PHONE", surface: "PUBLIC_SITE", locale: "en-US" });
    expect(new URL(contactHref(LISTING, "OFFICIAL_SITE"), "https://done.example").searchParams.get("surface")).toBe("PUBLIC_SITE");
  });
});
