import { describe, expect, it } from "vitest";
import { resources } from "../src";

// The RSVP consent line sits next to a checkbox on a 360 px phone: it must stay one short sentence.
describe("RSVP consent copy", () => {
  it.each(["es-BO", "en-US"] as const)("%s keeps the consent line short", (locale) => {
    const text = (resources[locale] as unknown as { rsvp: { invite: { open: { consent: string } } } }).rsvp.invite.open.consent;
    expect(text.length).toBeLessThanOrEqual(75);
    expect(text).not.toMatch(/privacidad|privacy policy/i);
  });
});
