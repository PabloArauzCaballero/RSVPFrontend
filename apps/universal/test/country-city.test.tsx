import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COUNTRY_CITIES, PLACE_COUNTRIES, placeChoice } from "@rsvp/auth";
import { createTranslator } from "@rsvp/i18n";
import type { Me } from "@rsvp/query-hooks";
import { ProfileDetailsScreen, profilePatch } from "../src/host/profile/account-screens";
import { OTHER_CITY, placeCity, placeDraft } from "../src/platform/country-city-field";
import { fakeClient, renderApp } from "./support";

/** E10 · País y ciudad en el perfil: elegidos de una lista que viene con la app, con «Otra ciudad» para lo demás. */
const es = createTranslator("es-BO");
const en = createTranslator("en-US");
const ME: Me = {
  id: "u-host", email: "ana@example.test", roles: ["HOST"], emailVerified: true,
  profile: { givenName: "Ana", familyName: "Rojas", phone: "+59171234567", country: "BO", city: null, locale: "es-BO", timeZone: "America/La_Paz", marketingOptIn: false },
  createdAt: "2026-10-01T12:00:00Z", updatedAt: "2026-11-01T12:00:00Z"
};
const click = (testId: string): void => { fireEvent.click(screen.getByTestId(testId)); };
const patches = (calls: readonly { method: string; body?: unknown }[]): unknown[] => calls.filter((call) => call.method === "PATCH").map((call) => call.body);
const open = (me: Me = ME) => {
  const made = fakeClient({ "GET /identity/users/me": () => me, "PATCH /identity/users/me": (call) => ({ ...me, profile: { ...me.profile, ...(call.body as object) } }) });
  renderApp(<ProfileDetailsScreen onNavigate={vi.fn()} />, made.client);
  return made;
};
afterEach(() => vi.restoreAllMocks());

describe("E10 · el catálogo de lugares (sin red)", () => {
  it("Bolivia va primero, con sus nueve capitales y sus ciudades principales; cada país tiene nombre en es-BO y en-US", () => {
    expect(PLACE_COUNTRIES[0]).toBe("BO");
    for (const capital of ["La Paz", "Sucre", "Santa Cruz de la Sierra", "Cochabamba", "Oruro", "Potosí", "Tarija", "Trinidad", "Cobija", "El Alto"]) expect(COUNTRY_CITIES.BO).toContain(capital);
    for (const code of PLACE_COUNTRIES) {
      expect(COUNTRY_CITIES[code].length).toBeGreaterThanOrEqual(6);
      expect(new Set(COUNTRY_CITIES[code]).size).toBe(COUNTRY_CITIES[code].length);
      expect(es(`places.countries.${code}`)).not.toContain("places.");
      expect(en(`places.countries.${code}`)).not.toContain("places.");
    }
  });
  it("una ciudad guardada a mano se reconoce sin importar mayúsculas ni tildes; lo que no está queda como «Otra»", () => {
    expect(placeChoice("BO", " potosi ")).toEqual({ kind: "listed", city: "Potosí" });
    expect(placeChoice("BO", "Vallegrande")).toEqual({ kind: "other", city: "Vallegrande" });
    expect(placeChoice("BO", "")).toEqual({ kind: "none" });
    expect(placeDraft("BO", "Vallegrande")).toEqual({ country: "BO", choice: OTHER_CITY, otherCity: "Vallegrande" });
    expect(placeCity(placeDraft("bo", "la paz"))).toBe("La Paz");
  });
  it("el parche manda el país solo si cambió (y en mayúsculas)", () => {
    expect(profilePatch(ME, { givenName: "Ana", familyName: "Rojas", phone: "+59171234567", city: "", country: "BO" })).toEqual({});
    expect(profilePatch(ME, { givenName: "Ana", familyName: "Rojas", phone: "+59171234567", city: "Lima", country: "pe" })).toEqual({ city: "Lima", country: "PE" });
  });
});

describe("E10 · Datos personales: país y ciudad", () => {
  it("Bolivia ya está marcada; la ciudad se busca dentro de la hoja, que sigue abierta mientras se escribe", async () => {
    const made = open();
    await screen.findByTestId("details-email");
    expect(screen.getByTestId("details-country").getAttribute("aria-label")).toBe(`${es("places.country")}: Bolivia`);
    click("details-city");
    const search = await screen.findByTestId("details-city-search");
    fireEvent.change(search, { target: { value: "c" } });
    fireEvent.change(search, { target: { value: "coch" } });
    // Still open after typing: the panel and the search are there and only the matching city (and «Otra», pinned) is listed.
    expect(screen.getByTestId("details-city-panel")).toBeTruthy();
    expect(screen.getByTestId("details-city-title").textContent).toBe(es("places.city"));
    expect(screen.getByTestId("details-city-option-Cochabamba")).toBeTruthy();
    expect(screen.queryByTestId("details-city-option-La Paz")).toBeNull();
    expect(screen.getByTestId(`details-city-option-${OTHER_CITY}`)).toBeTruthy();
    click("details-city-option-Cochabamba");
    click("details-save");
    await screen.findByText(es("host.profile.details.saved"));
    expect(patches(made.calls)).toEqual([{ city: "Cochabamba" }]);
  });

  it("«Otra ciudad» abre un campo de texto y guarda lo escrito", async () => {
    const made = open();
    await screen.findByTestId("details-email");
    click("details-city");
    click(`details-city-option-${OTHER_CITY}`);
    fireEvent.change(screen.getByTestId("details-city-other"), { target: { value: "Vallegrande" } });
    click("details-save");
    await screen.findByText(es("host.profile.details.saved"));
    expect(patches(made.calls)).toEqual([{ city: "Vallegrande" }]);
  });

  it("«Intro» en «Otra ciudad» guarda, como antes en el campo de ciudad", async () => {
    const made = open();
    await screen.findByTestId("details-email");
    click("details-city");
    click(`details-city-option-${OTHER_CITY}`);
    const other = screen.getByTestId("details-city-other");
    fireEvent.change(other, { target: { value: "Samaipata del Sur" } });
    fireEvent.keyDown(other, { key: "Enter" });
    fireEvent.submit(other);
    await screen.findByText(es("host.profile.details.saved"));
    expect(patches(made.calls)).toEqual([{ city: "Samaipata del Sur" }]);
  });

  it("cambiar de país vacía la ciudad y ofrece las de ese país; se guardan los dos", async () => {
    const made = open({ ...ME, profile: { ...ME.profile, city: "La Paz" } });
    await screen.findByTestId("details-email");
    click("details-country");
    fireEvent.change(await screen.findByTestId("details-country-search"), { target: { value: "peru" } });
    expect(screen.getByTestId("details-country-title").textContent).toBe(es("places.country"));
    click("details-country-option-PE");
    expect(screen.getByTestId("details-city").getAttribute("aria-label")).toBe(`${es("places.city")}: ${es("places.cityNone")}`);
    click("details-city");
    click("details-city-option-Arequipa");
    click("details-save");
    await screen.findByText(es("host.profile.details.saved"));
    expect(patches(made.calls)).toEqual([{ city: "Arequipa", country: "PE" }]);
  });

  it("una ciudad ya guardada que no está en la lista aparece en «Otra ciudad» sin perderse", async () => {
    open({ ...ME, profile: { ...ME.profile, city: "Vallegrande" } });
    await screen.findByTestId("details-email");
    expect(screen.getByTestId("details-city").getAttribute("aria-label")).toBe(`${es("places.city")}: ${es("places.cityOther")}`);
    expect((screen.getByTestId("details-city-other") as HTMLInputElement).value).toBe("Vallegrande");
  });
});
