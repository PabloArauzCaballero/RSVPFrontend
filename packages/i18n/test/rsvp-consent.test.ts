import { describe, expect, it } from "vitest";
import { createTranslator } from "../src/index.js";

/** The guest's consent may get shorter, never smaller: what is kept, that the hosts may write, and the policy (legal text). */
describe("guest consent", () => {
  it.each([
    ["es-BO", [/nombre/, /correo/, /contacten/, /política de privacidad/]],
    ["en-US", [/name/, /email/, /contact me/, /privacy policy/]]
  ] as const)("%s keeps every part", (locale, parts) => {
    const text = createTranslator(locale)("rsvp.invite.open.consent");
    for (const part of parts) expect(text).toMatch(part);
  });
});
