import { describe, expect, it } from "vitest";
import { translationList } from "../src/server.js";

/** V44 review of FE #303 · one typed reader for the lists of the resources, used by the portal's agenda and public profile. */
describe("translationList", () => {
  it("reads the short weekdays, Sunday first, in each app language", () => {
    expect(translationList("es-BO", "portal.agenda.weekday")).toEqual(["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]);
    expect(translationList("en-US", "portal.agenda.weekday")).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
  });

  it("gives the es-BO list where pt-BR carries the host namespaces in es-BO (L7)", () => {
    expect(translationList("pt-BR", "portal.agenda.weekday")).toEqual(translationList("es-BO", "portal.agenda.weekday"));
  });

  it("rejects at compile time a key that is not a list, and gives an empty list at runtime", () => {
    // @ts-expect-error `portal.agenda.title` is a string, not a list.
    expect(translationList("es-BO", "portal.agenda.title")).toEqual([]);
  });
});
