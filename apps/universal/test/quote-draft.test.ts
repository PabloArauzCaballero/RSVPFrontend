import { describe, expect, it } from "vitest";
import { shouldKeepQuoteDraft } from "../src/host/providers/quote-draft";

describe("P2 · PF-1, the quote draft is kept only for a signed-in person", () => {
  const typed = { fields: { message: "Hola" }, selected: [] };
  const picked = { fields: {}, selected: ["l-1"] };
  it("keeps what a signed-in person typed or picked", () => {
    expect(shouldKeepQuoteDraft("u-host", typed)).toBe(true);
    expect(shouldKeepQuoteDraft("u-host", picked)).toBe(true);
  });
  it("never keeps a draft without a session (no anonymous copy of the contact)", () => {
    for (const userId of [null, undefined, ""]) {
      expect(shouldKeepQuoteDraft(userId, typed)).toBe(false);
      expect(shouldKeepQuoteDraft(userId, picked)).toBe(false);
    }
  });
  it("keeps nothing while nothing was typed or picked", () => {
    expect(shouldKeepQuoteDraft("u-host", { fields: {}, selected: [] })).toBe(false);
  });
});
