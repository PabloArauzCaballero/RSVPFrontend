import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createContractMock, seedDemo } from "@rsvp/testing/contract-mock";
import { AUTHED_SCREENS, VISUAL_CONTEXT } from "../e2e/screens";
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
