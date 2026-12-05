import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createContractMock, seedDemo } from "@rsvp/testing/contract-mock";
import { AUTHED_SCREENS, VISUAL_API, VISUAL_CONTEXT } from "../e2e/screens";
import { withVisualFixtures } from "../scripts/visual-fixtures";

// V44 (issue FE #288, plan visual 04-12): the approved reference of the portal's «Métricas» was the error screen «Esta parte no se pudo mostrar»,
// the references came out in English, Inicio showed the raw key `host.providers.home.count` and `/admin/productos` was not in the gate.
// Each answer below is checked against the published contract (`packages/contracts/specs`), so a fixture cannot drift from it again.

/** Tests run from apps/universal. */
const REPO = resolve(process.cwd(), "../..");
type Schema = { readonly required?: readonly string[]; readonly properties?: Readonly<Record<string, unknown>> };
const schemas = (JSON.parse(readFileSync(resolve(REPO, "packages/contracts/specs/provider-catalog.openapi.json"), "utf8")) as { components: { schemas: Record<string, Schema> } }).components.schemas;
/** Every required field is there and nothing outside the schema (`additionalProperties: false` in these schemas). */
const conforms = (value: Record<string, unknown>, name: string): void => {
  const schema = schemas[name]!;
  for (const field of schema.required ?? []) expect(value, `${name}.${field}`).toHaveProperty(field);
  for (const field of Object.keys(value)) expect(Object.keys(schema.properties ?? {}), `${name} has no ${field}`).toContain(field);
};

describe("V44 · the visual mock answers what the screens of the gate ask, in the contract's shape", () => {
  const mock = withVisualFixtures(createContractMock({ now: () => new Date("2026-11-04T15:00:00.000Z") }));
  seedDemo(mock);
  const get = (path: string) => mock.handle({ method: "GET", path, headers: {}, body: undefined }) as { status: number; body: Record<string, unknown> };

  it("GET /providers/{id}/leads/report is the monthly report (LeadReport), not the list of leads", () => {
    const reply = get("/providers/p-1/leads/report?month=2026-11&locale=es-BO");
    expect(reply.status).toBe(200);
    conforms(reply.body, "LeadReport");
    for (const row of reply.body["rows"] as Record<string, unknown>[]) conforms(row, "LeadReportRow");
    for (const provider of reply.body["providers"] as Record<string, unknown>[]) conforms(provider, "LeadReportProvider");
    // The screen shows the totals of its own provider only: the row must be there.
    expect((reply.body["providers"] as { providerId: string }[]).map((row) => row.providerId)).toContain("p-1");
    // The list keeps its own shape.
    expect(get("/providers/p-1/leads?limit=20").body).toHaveProperty("items");
  });

  it("GET /providers/categories?view=host gives each category its order and count (required there)", () => {
    const items = get("/providers/categories?view=host&eventType=WEDDING&locale=es-BO").body["items"] as { order?: number; count?: number; name: string }[];
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(Number.isInteger(item.order) && item.order! >= 1).toBe(true);
      expect(Number.isInteger(item.count) && item.count! >= 1).toBe(true);
    }
    // Without a view the editor's category pickers keep the plain list.
    expect((get("/providers/categories?type=PRODUCT").body["items"] as Record<string, unknown>[]).every((item) => !("count" in item))).toBe(true);
  });

  it("GET /providers?view=host has a provider with a paid plan and a cover, so «Destacados» is in the picture", () => {
    const items = get("/providers?view=host&groupBy=provider&page=1&pageSize=12").body["items"] as { sponsored?: boolean; imageUrl?: string }[];
    expect(items.some((card) => card.sponsored === true && Boolean(card.imageUrl))).toBe(true);
  });

  it("GET /providers/admin/moderation/listings is the product inbox (ModerationInbox), with a currency on every product", () => {
    for (const view of ["RECENT", "HIDDEN"]) {
      const reply = get(`/providers/admin/moderation/listings?view=${view}&days=7&limit=50`);
      conforms(reply.body, "ModerationInbox");
      expect(reply.body["view"]).toBe(view);
      for (const item of reply.body["items"] as Record<string, unknown>[]) {
        conforms(item, "ModerationListing");
        expect(item["currency"]).toBe("BOB");
      }
    }
  });
});

describe("V44 · the gate looks at what a host sees", () => {
  it("runs in Bolivian Spanish and in La Paz in every spec, whatever the machine", () => {
    expect(VISUAL_CONTEXT).toEqual({ locale: "es-BO", timezoneId: "America/La_Paz" });
    for (const spec of ["authed.visual.spec.ts", "anon.visual.spec.ts", "authed.dark.visual.spec.ts", "anon.dark.visual.spec.ts"]) {
      expect(readFileSync(resolve(process.cwd(), "e2e", spec), "utf8"), spec).toMatch(/^test\.use\(VISUAL_CONTEXT\);$/m);
    }
  });

  it("walks /admin/productos and the providers of Inicio, below the first view", () => {
    expect(AUTHED_SCREENS.find((screen) => screen.path === "/admin/productos")).toBeTruthy();
    expect(AUTHED_SCREENS.find((screen) => screen.name === "host-resumen")?.below).toEqual({ name: "proveedores", testID: "home-providers" });
  });
});

describe("V96 · the gate waits for the screen, not for 500 ms without network", () => {
  const SPECS = ["authed.visual.spec.ts", "anon.visual.spec.ts", "authed.dark.visual.spec.ts", "anon.dark.visual.spec.ts"];
  const read = (file: string): string => readFileSync(resolve(process.cwd(), file), "utf8");

  it("opens every screen with openScreen (API answered, no aria-busy, no spinner) and never with networkidle or a fixed pause", () => {
    for (const spec of SPECS) {
      const source = read(`e2e/${spec}`);
      expect(source, spec).not.toMatch(/networkidle|waitForTimeout/);
      expect(source, spec).toMatch(/await openScreen\(page, screen\.path, VISUAL_API\);/);
    }
    // The evidence script of this package waits the same way, so a capture is never taken on a skeleton.
    expect(read("scripts/evidence/v-ola2-p1-capturas.mjs")).not.toMatch(/networkidle|waitForTimeout/);
  });

  it("waits for the API the Expo servers were built against", () => {
    const config = read("playwright.config.ts");
    expect(config).toMatch(/EXPO_PUBLIC_API_URL: `http:\/\/localhost:\$\{MOCK_PORT\}`/);
    expect(VISUAL_API).toBe(`http://localhost:${process.env["MOCK_PORT"] ?? 28300}`);
  });

  it("builds the cold bundle before the first test, so no screen pays for it", () => {
    expect(read("playwright.config.ts")).toMatch(/globalSetup: "\.\/e2e\/warm-up\.ts"/);
    expect(read("e2e/warm-up.ts")).toMatch(/LANDMARK/);
  });
});

describe("V98 and V100 · the mock answers the normal case, the way the app can draw it", () => {
  const mock = withVisualFixtures(createContractMock({ now: () => new Date("2026-11-04T15:00:00.000Z") }));
  seedDemo(mock);
  const get = (path: string) => mock.handle({ method: "GET", path, headers: {}, body: undefined }) as { status: number; body: Record<string, unknown> };
  const identity = (JSON.parse(readFileSync(resolve(REPO, "packages/contracts/specs/identity.openapi.json"), "utf8")) as { components: { schemas: Record<string, Schema & { properties: Record<string, { items?: Schema; format?: string }> }> } }).components.schemas;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  it("V98 · GET /identity/admin/organizations: the owner is a member with an address, plus another member, as AdminOrganization says", () => {
    const schema = identity["AdminOrganization"]!;
    const items = get("/identity/admin/organizations").body["items"] as { id: string; ownerUserId: string; members: Record<string, string>[] }[];
    expect(items.length).toBeGreaterThan(0);
    for (const organization of items) {
      for (const field of schema.required ?? []) expect(organization).toHaveProperty(field);
      expect(organization.id).toMatch(UUID);
      expect(organization.ownerUserId).toMatch(UUID);
      for (const member of organization.members) for (const field of schema.properties["members"]!.items!.required ?? []) expect(member).toHaveProperty(field);
      const owner = organization.members.find((member) => member.userId === organization.ownerUserId);
      expect(owner?.email).toMatch(/^[^@\s]+@[^@\s]+$/);
      expect(organization.members.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("V100 · the featured cover is a picture the web app draws: an SVG in base64, never re-encoded and never fetched from the internet", () => {
    const items = get("/providers?view=host&groupBy=provider&page=1&pageSize=12").body["items"] as { sponsored?: boolean; imageUrl?: string }[];
    const cover = items.find((card) => card.sponsored === true)?.imageUrl ?? "";
    // react-native-web encodes what follows `data:image/svg+xml;utf8,` again: an SVG already encoded there broke and the card drew «F».
    expect(cover.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(Buffer.from(cover.slice("data:image/svg+xml;base64,".length), "base64").toString("utf8")).toMatch(/^<svg [^>]*>.*<\/svg>$/);
  });
});
