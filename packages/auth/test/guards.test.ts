import { describe, expect, it } from "vitest";
import { ROUTE_GROUPS, ROLES, canAccessRoute, decideRoute, homeGroupFor, isOrganizer, mayBecomeOrganizerProvider, safeReturnTo, type Role, type RouteGroup } from "../src/index.js";

/** REQ-F05-03: every role against every route group. */
const expected: Record<Role, Record<RouteGroup, boolean>> = {
  HOST: { auth: true, host: true, provider: false, admin: false, guest: true, account: true },
  PLANNER: { auth: true, host: true, provider: false, admin: false, guest: true, account: true },
  PROVIDER: { auth: true, host: false, provider: true, admin: false, guest: true, account: true },
  ADMIN: { auth: true, host: true, provider: false, admin: true, guest: true, account: true },
  GUEST: { auth: true, host: false, provider: false, admin: false, guest: true, account: true }
};

describe("route guards", () => {
  for (const role of ROLES) for (const group of ROUTE_GROUPS) {
    it(`${role} ${expected[role][group] ? "enters" : "is kept out of"} (${group})`, () => {
      expect(canAccessRoute([role], group)).toBe(expected[role][group]);
      expect(decideRoute([role], group).type).toBe(expected[role][group] ? "allow" : "forbidden");
    });
  }
  it("a PROVIDER cannot open (admin) and is sent to its own home", () => {
    expect(decideRoute(["PROVIDER"], "admin")).toEqual({ type: "forbidden", home: "provider" });
  });
  it("anonymous visitors are sent to login for private groups and pass through public ones", () => {
    expect(decideRoute(null, "host")).toEqual({ type: "login" });
    expect(decideRoute(null, "admin")).toEqual({ type: "login" });
    expect(decideRoute(null, "provider")).toEqual({ type: "login" });
    expect(decideRoute(null, "auth")).toEqual({ type: "allow" });
    expect(decideRoute(null, "guest")).toEqual({ type: "allow" });
    expect(decideRoute(null, "account")).toEqual({ type: "login" });
  });
  it("(account) only asks for a session: an account without roles, or without PROVIDER, enters (DPA-10)", () => {
    expect(decideRoute([], "account")).toEqual({ type: "allow" });
    expect(decideRoute(["HOST"], "account")).toEqual({ type: "allow" });
    expect(homeGroupFor([])).toBeNull();
  });
  it("a signed-in account without roles is forbidden everywhere private, with no home", () => {
    expect(decideRoute([], "host")).toEqual({ type: "forbidden", home: null });
  });
  it("picks the home group by priority", () => {
    expect(homeGroupFor(["HOST", "ADMIN"])).toBe("admin");
    expect(homeGroupFor(["PLANNER"])).toBe("host");
    expect(homeGroupFor(["PROVIDER"])).toBe("provider");
    expect(homeGroupFor(["GUEST"])).toBeNull();
  });
  it("P1: an organizer (PLANNER + PROVIDER) lands in the provider portal and keeps the host screens; an ADMIN still lands in the back office", () => {
    expect(isOrganizer(["PLANNER", "PROVIDER"])).toBe(true);
    expect(homeGroupFor(["PLANNER", "PROVIDER"])).toBe("provider");
    expect(homeGroupFor(["PROVIDER", "PLANNER"])).toBe("provider");
    expect(decideRoute(["PLANNER", "PROVIDER"], "host")).toEqual({ type: "allow" });
    expect(decideRoute(["PLANNER", "PROVIDER"], "provider")).toEqual({ type: "allow" });
    expect(decideRoute(["PLANNER", "PROVIDER"], "admin")).toEqual({ type: "forbidden", home: "provider" });
    expect(homeGroupFor(["ADMIN", "PLANNER", "PROVIDER"])).toBe("admin");
    // Everybody else is unchanged: a host with PROVIDER (an admin grant) keeps the host home, a planner of an older Identity too.
    expect(homeGroupFor(["HOST", "PROVIDER"])).toBe("host");
    expect(isOrganizer(["PLANNER"])).toBe(false);
    expect(isOrganizer(["HOST", "PROVIDER"])).toBe(false);
  });
  it("P1: only a planner without PROVIDER is offered to become an organizer provider", () => {
    expect(mayBecomeOrganizerProvider(["PLANNER"])).toBe(true);
    for (const roles of [["PLANNER", "PROVIDER"], ["HOST"], ["PROVIDER"], ["ADMIN"], []] as Role[][]) expect(mayBecomeOrganizerProvider(roles)).toBe(false);
  });
});

describe("safeReturnTo", () => {
  it("keeps app-relative paths", () => { expect(safeReturnTo("/celebraciones?c=abc")).toBe("/celebraciones?c=abc"); });
  it("rejects anything that could leave the app", () => {
    for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null, undefined, "relative"]) expect(safeReturnTo(value)).toBeNull();
  });
});
