import { describe, expect, it } from "vitest";
import { ApiError, RequestTimeoutError } from "@rsvp/api-client";
import { isTransientPreviewProblem, whatsappPreviewProblem } from "../src/guest/whatsapp-invitations.js";

const problem = (status: number, code?: string) => new ApiError(status, "c-1", { title: "x", status, ...(code ? { code } : {}) });

/** Build 38: every failure of `…/whatsapp/preview` said «Revisa tu conexión», a 503 of the server or a refused text included. */
describe("whatsappPreviewProblem · what the picker says when the text cannot be confirmed", () => {
  it.each([
    ["no answer (network)", new TypeError("Network request failed"), "connection"],
    ["no answer (timeout)", new RequestTimeoutError("/guests/…/preview", 15000), "connection"],
    ["503 with WHATSAPP_INVITATIONS_DISABLED", problem(503, "WHATSAPP_INVITATIONS_DISABLED"), "disabled"],
    ["503 DependencyUnavailable", problem(503, "DependencyUnavailable"), "unavailable"],
    ["500", problem(500, "Internal"), "unavailable"],
    ["429", problem(429), "unavailable"],
    ["409 CELEBRATION_NOT_PUBLISHED", problem(409, "CELEBRATION_NOT_PUBLISHED"), "notPublished"],
    ["422 UNKNOWN_TEMPLATE", problem(422, "UNKNOWN_TEMPLATE"), "template"],
    ["422 UNKNOWN_TEMPLATE_VARIABLE", problem(422, "UNKNOWN_TEMPLATE_VARIABLE"), "text"],
    ["422 without code", problem(422), "text"],
    ["404", problem(404, "NotFound"), "missing"],
    ["403", problem(403, "Forbidden"), "forbidden"],
    ["401", problem(401, "Unauthorized"), "session"]
  ] as const)("%s → %s", (_name, error, expected) => {
    expect(whatsappPreviewProblem(error)).toBe(expected);
  });

  it("only a missing answer or a passing server error offers «Confirmar de nuevo»", () => {
    expect(["connection", "unavailable"].every((p) => isTransientPreviewProblem(p as never))).toBe(true);
    expect(["disabled", "notPublished", "template", "text", "missing", "forbidden", "session"].some((p) => isTransientPreviewProblem(p as never))).toBe(false);
  });
});
