import { describe, expect, it } from "vitest";
import { createTranslator } from "@rsvp/i18n/server";
import { kindChoices } from "../src/host/event-profile";

const es = createTranslator("es-BO");
const en = createTranslator("en-US");
const values = (choices: readonly { value: string }[]): string[] => choices.map((choice) => choice.value);

describe("kinds of place and recommendation by event type", () => {
  it("a wedding keeps the three places and the three recommendations", () => {
    expect(values(kindChoices(es, "WEDDING", "venues", []))).toEqual(["ceremony", "reception", "other"]);
    expect(values(kindChoices(es, "WEDDING", "recommendations", []))).toEqual(["lodging", "transport", "other"]);
  });
  it("a birthday has no ceremony and no lodging, and calls the reception «Fiesta»", () => {
    expect(kindChoices(es, "BIRTHDAY", "venues", [])).toEqual([{ value: "reception", label: "Fiesta" }, { value: "other", label: "Otro lugar" }]);
    expect(values(kindChoices(es, "BIRTHDAY", "recommendations", []))).toEqual(["transport", "other"]);
  });
  it("a corporate event offers a main session, in both languages", () => {
    expect(kindChoices(es, "CORPORATE", "venues", [])[0]).toEqual({ value: "ceremony", label: "Sesión principal" });
    expect(kindChoices(en, "CORPORATE", "venues", [])[0]).toEqual({ value: "ceremony", label: "Main session" });
  });
  it("a kind the invitation already stored never disappears", () => {
    expect(values(kindChoices(es, "BIRTHDAY", "venues", ["ceremony"]))).toEqual(["ceremony", "reception", "other"]);
    expect(values(kindChoices(es, "BABY_SHOWER", "recommendations", ["lodging"]))).toEqual(["lodging", "transport", "other"]);
  });
  it("an unknown or missing type offers every kind with the neutral words", () => {
    expect(kindChoices(es, "WHATEVER", "venues", []).map((choice) => choice.label)).toEqual(["Ceremonia", "Recepción", "Otro"]);
    expect(values(kindChoices(es, undefined, "recommendations", []))).toEqual(["lodging", "transport", "other"]);
  });
});
