import { describe, expect, it } from "vitest";
import { createTranslator, legalReleaseProblems, supportedLocales, type LegalReleaseChannel } from "../src/server.js";

/**
 * L5 · Release gate of the legal texts. RSVP_RELEASE_CHANNEL=production (production image or EAS "production" profile) fails while a
 * company detail is still a placeholder; any channel fails when legal.version is not a dated release. Unset means TEST.
 */
const raw = process.env["RSVP_RELEASE_CHANNEL"] ?? "test";

describe(`legal texts · release channel "${raw}"`, () => {
  it("is a known channel", () => {
    expect(["test", "production"]).toContain(raw);
  });

  it.each(supportedLocales)("%s can be released on this channel", (locale) => {
    expect(legalReleaseProblems(createTranslator(locale), raw as LegalReleaseChannel)).toEqual([]);
  });
});
