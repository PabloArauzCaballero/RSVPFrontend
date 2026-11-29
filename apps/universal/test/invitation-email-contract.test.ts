import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createApiClient } from "@rsvp/api-client";
import { emailInvitationsApi, EMAIL_INVITATION_PREFIX, readAllEmailStatus } from "@rsvp/query-hooks";
import { createContractMock, MOCK_HOST_JWT } from "@rsvp/testing/contract-mock";
import { extractInvitationEmailSpec, invitationEmailSpec, operation, violations } from "@rsvp/testing/openapi-check";

/**
 * The client AND the contract mock are held to the PUBLISHED operations (guest-rsvp 1.14.0, vendored in packages/testing/src/fixtures),
 * not to each other: a wrong prefix, path, method, body field or answer shape fails here instead of in the browser.
 */
const NOW = new Date("2026-12-04T12:00:00Z");
const SPEC_PREFIX = "/celebrations/{celebrationId}/invitations/email";

function world() {
  const mock = createContractMock({ now: () => NOW });
  for (let n = 1; n <= 3; n += 1) mock.addGuest({ name: `Invitado ${n}` });
  mock.addGuest({ name: "Sin Correo", email: null, phone: "+59171234567" });
  const client = createApiClient({ baseUrl: "http://gw.test", fetchFn: mock.fetch, tokenStore: { getAccessToken: async () => MOCK_HOST_JWT, getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined }, refreshSession: { refresh: async () => { throw new Error("no refresh"); } } });
  return { mock, client, id: mock.celebrationId, api: emailInvitationsApi(client) };
}
const specPath = (url: string, id: string): string => url.split("?")[0]!.replace(EMAIL_INVITATION_PREFIX, "").replace(id, "{celebrationId}");

describe("client routes are the published routes", () => {
  it("goes through Kong's /guests prefix, like every host call of guest-rsvp", () => {
    expect(EMAIL_INVITATION_PREFIX).toBe("/guests");
    expect(invitationEmailSpec.info.version).toBe("1.15.0");
  });

  it("preview, send and status hit operations that exist with that method, and their bodies validate against the request schemas", async () => {
    const { mock, api, id } = world();
    await api.preview(id, { audience: "SELECTED", guestIds: [mock.listGuests()[0]!.id] });
    await api.send(id, { audience: "ALL" }, "0123456789abcdef");
    await api.status(id, { limit: 1000, offset: 0 });
    const calls = mock.state.log.filter((call) => call.path.includes("/invitations/email/"));
    expect(calls.map((call) => `${call.method} ${call.path.split("?")[0]!.replace(id, "ID")}`)).toEqual(["POST /guests/celebrations/ID/invitations/email/preview", "POST /guests/celebrations/ID/invitations/email/send", "GET /guests/celebrations/ID/invitations/email/status"]);
    for (const call of calls) {
      const op = operation(specPath(call.path, id), call.method.toLowerCase() as "get" | "post");
      if (call.method === "POST") expect(violations(op.request!, call.body), call.path).toEqual([]);
    }
    expect(violations(operation(`${SPEC_PREFIX}/status`, "get").response(200)!, [])).toEqual([]);
    const statusQuery = new URL(calls[2]!.path, "http://x").searchParams;
    expect([statusQuery.get("limit"), statusQuery.get("offset")]).toEqual(["1000", "0"]);
  });

  it("a request the contract forbids is caught by the checker (guards the checker itself)", () => {
    const { request } = operation(`${SPEC_PREFIX}/send`, "post");
    expect(violations(request!, { audience: "ALL" }).join()).toContain("idempotencyKey: required");
    expect(violations(request!, { audience: "SELECTED", idempotencyKey: "0123456789", extra: 1 }).join()).toContain("not allowed");
    expect(violations(request!, { audience: "NOBODY", idempotencyKey: "short" }).join()).toContain("not in enum");
  });
});

describe("the contract mock answers with the published shapes", () => {
  it("preview 200, send 202 and every status page validate against their response schemas", async () => {
    const { api, id } = world();
    const preview = await api.preview(id, { audience: "ALL" });
    expect(violations(operation(`${SPEC_PREFIX}/preview`, "post").response(200)!, preview)).toEqual([]);
    const sent = await api.send(id, { audience: "ALL" }, "0123456789abcdef");
    expect(violations(operation(`${SPEC_PREFIX}/send`, "post").response(202)!, sent)).toEqual([]);
    const page = await api.status(id, { limit: 1000, offset: 0 });
    expect(violations(operation(`${SPEC_PREFIX}/status`, "get").response(200)!, page)).toEqual([]);
    expect(page).toHaveLength(4); // one row per live guest, NONE included
    expect(page.map((row) => row.status).sort()).toEqual(["NONE", "QUEUED", "QUEUED", "QUEUED"]);
  });

  it("answers the problem codes the contract lists for send, and only for send", async () => {
    const { mock, api, id } = world();
    const op = operation(`${SPEC_PREFIX}/send`, "post");
    mock.state.email.verified = false;
    await expect(api.preview(id, { audience: "ALL" })).resolves.toBeTruthy(); // preview is not gated
    await expect(api.send(id, { audience: "ALL" }, "0123456789abcdef")).rejects.toMatchObject({ status: 403, problem: { code: "EMAIL_VERIFICATION_REQUIRED" } });
    mock.state.email.verified = true; mock.state.email.published = false;
    await expect(api.send(id, { audience: "ALL" }, "0123456789abcdef")).rejects.toMatchObject({ status: 409, problem: { code: "CELEBRATION_NOT_PUBLISHED" } });
    mock.state.email.published = true; mock.state.email.perDayRemaining = 0;
    await expect(api.send(id, { audience: "ALL" }, "0123456789abcdef")).rejects.toMatchObject({ status: 429, problem: { code: "INVITATION_LIMIT_REACHED" } });
    mock.state.email.perDayRemaining = 100;
    expect(op.statuses).toEqual(expect.arrayContaining([403, 409, 429]));
    await api.send(id, { audience: "PENDING" }, "abcdef0123456789");
    await expect(api.send(id, { audience: "ALL" }, "abcdef0123456789")).rejects.toMatchObject({ status: 409 }); // same key, another request
  });

  it("status pages: ordered by guestId, honours limit and offset, refuses out-of-range values", async () => {
    const { api, id, client } = world();
    const all = await api.status(id, { limit: 1000, offset: 0 });
    expect(all.map((row) => row.guestId)).toEqual([...all.map((row) => row.guestId)].sort());
    expect((await api.status(id, { limit: 2, offset: 1 })).map((row) => row.guestId)).toEqual(all.slice(1, 3).map((row) => row.guestId));
    await expect(api.status(id, { limit: 5001, offset: 0 })).rejects.toMatchObject({ status: 422 });
    expect((await readAllEmailStatus(client, id)).complete).toBe(true);
  });
});

describe("the vendored fixture is the published spec, not an old copy", () => {
  const source = (invitationEmailSpec.info as unknown as Record<string, string>)["x-source"] ?? "";
  const repo = resolve(process.env["RSVP_BACKEND_REPO"] ?? "../../../RSVPBackend");
  const ref = process.env["RSVP_BACKEND_REF"] ?? "origin/feat/invitaciones-por-correo";
  const published = (): { openapi: string; info: { version: string }; paths: Record<string, unknown>; components: Record<string, Record<string, unknown>> } | null => {
    if (!existsSync(repo)) return null;
    try { return JSON.parse(execFileSync("git", ["-C", repo, "show", `${ref}:packages/contracts-openapi/specs/guest-rsvp.openapi.json`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] })); } catch { return null; }
  };

  it("names the backend commit it was cut from and carries the 403 code the backend emits", () => {
    expect(source).toMatch(/@ [0-9a-f]{40}/);
    const forbidden = JSON.stringify(invitationEmailSpec.paths[`${SPEC_PREFIX}/send`]?.["post"]?.responses["403"]);
    expect(forbidden).toContain("EMAIL_VERIFICATION_REQUIRED");
    expect(forbidden).not.toContain("EMAIL_NOT_VERIFIED");
  });

  // Needs a backend clone (RSVP_BACKEND_REPO, default ../../../RSVPBackend); CI has none, so it runs where the clone exists. Refresh with
  // `RSVP_BACKEND_REPO=../RSVPBackend node packages/testing/scripts/sync-invitation-fixture.mjs`.
  it.runIf(published() !== null)("equals the operations of the published guest-rsvp spec (fails when the backend moved on)", () => {
    const full = published()!;
    const expected = extractInvitationEmailSpec(full, source) as { info: { version: string } };
    expect(JSON.stringify(expected)).toEqual(JSON.stringify(JSON.parse(JSON.stringify(invitationEmailSpec))));
    expect(invitationEmailSpec.info.version).toBe(full.info.version);
  });
});
