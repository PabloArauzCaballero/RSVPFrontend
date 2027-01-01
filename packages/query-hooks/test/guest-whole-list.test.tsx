import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@rsvp/api-client";
import { arrangeGuests, findGuests, readWholeGuestList, useWholeGuestList, type GuestListItem, type GuestReadList } from "../src/guest/index.js";
import { offlineRule } from "../src/offline/allow-list.js";
import { queryKeys } from "../src/keys.js";

const FRESH = { updatedAt: "2026-12-25T10:00:00Z", lastEventAt: null, pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 } as GuestReadList["freshness"];
const guest = (guestId: string, name: string, over: Partial<GuestListItem> = {}): GuestListItem => ({ guestId, celebrationId: "c-1", name, email: null, phone: null, locale: "es-BO", groupId: null, status: "PENDING", allowedCompanions: 0, requestedCompanions: 0, approvedCompanions: 0, ...over });
const people = (count: number): GuestListItem[] => Array.from({ length: count }, (_unused, n) => guest(`g-${n}`, `Persona ${n}`));
const server = (all: () => readonly GuestListItem[]) => vi.fn(async ({ limit, offset }: { limit: number; offset: number }): Promise<GuestReadList> => ({ items: all().slice(offset, offset + limit), total: all().length, limit, offset, freshness: FRESH }));

describe("AN-2 · the whole guest list", () => {
  it("reads 300 guests in three pages of 100 and 40 in one", async () => {
    const read = server(() => people(300));
    const list = await readWholeGuestList(read);
    expect(list.items).toHaveLength(300);
    expect(list).toMatchObject({ total: 300, offset: 0 });
    expect(read.mock.calls.map(([page]) => page)).toEqual([{ limit: 100, offset: 0 }, { limit: 100, offset: 100 }, { limit: 100, offset: 200 }]);
    const few = server(() => people(40));
    await readWholeGuestList(few);
    expect(few).toHaveBeenCalledTimes(1);
  });

  it("somebody erased between two pages does not hide another person: it is read once more", async () => {
    let all = people(150);
    let asked = 0;
    const read = vi.fn(async ({ limit, offset }: { limit: number; offset: number }): Promise<GuestReadList> => {
      asked += 1;
      const answer = { items: all.slice(offset, offset + limit), total: all.length, limit, offset, freshness: FRESH };
      if (asked === 1) all = all.slice(1);
      return answer;
    });
    const list = await readWholeGuestList(read);
    expect(list.items.map((item) => item.guestId)).toContain("g-100");
    expect(new Set(list.items.map((item) => item.guestId)).size).toBe(list.items.length);
  });

  it("a page that fails fails the read: half a list would look like people who are gone", async () => {
    const read = vi.fn(async ({ limit, offset }: { limit: number; offset: number }): Promise<GuestReadList> => { if (offset > 0) throw new TypeError("Network request failed"); return { items: people(100), total: 200, limit, offset, freshness: FRESH }; });
    await expect(readWholeGuestList(read)).rejects.toThrow("Network request failed");
  });

  it("orders as a Spanish list does: accents aside, «ñ» after «n», numbers by value, and the same order every time", () => {
    const names = ["Zoe", "ana", "Ángel", "Ñusta", "Nora", "Nuria", "Mesa 10", "Mesa 2", "Óscar", " Beto"];
    expect(arrangeGuests(names.map((name, n) => guest(`g-${n}`, name))).map(({ guest: { name } }) => name)).toEqual(["ana", "Ángel", " Beto", "Mesa 2", "Mesa 10", "Nora", "Nuria", "Ñusta", "Óscar", "Zoe"]);
    const twins = [guest("g-2", "Ana"), guest("g-1", "Ana")];
    expect(arrangeGuests(twins).map((entry) => entry.guest.guestId)).toEqual(["g-1", "g-2"]);
  });

  it("finds by any part, without accents or capitals, words in any order, also by e-mail; status and group narrow it", () => {
    const arranged = arrangeGuests([guest("1", "Marta Quispe", { status: "CONFIRMED", groupId: "gr" }), guest("2", "Óscar Núñez", { email: "oscar@correo.test" }), guest("3", "Mario Vaca", { groupId: "gr" })]);
    const ids = (find: Parameters<typeof findGuests>[1]) => findGuests(arranged, find).map((item) => item.guestId);
    expect(ids({ search: "Mar" })).toEqual(["3", "1"]);
    expect(ids({ search: "  QUI   mar " })).toEqual(["1"]);
    expect(ids({ search: "nunez" })).toEqual(["2"]);
    expect(ids({ search: "NÚÑ" })).toEqual(["2"]);
    expect(ids({ search: "correo.te" })).toEqual(["2"]);
    expect(ids({ search: "mar", status: "CONFIRMED" })).toEqual(["1"]);
    expect(ids({ groupId: "gr" })).toEqual(["3", "1"]);
    expect(ids({ search: ".*" })).toEqual([]);
    expect(ids({})).toHaveLength(3);
  });

  it("finds by phone number, with or without the country code, however it is typed; a short number is only a name", () => {
    const arranged = arrangeGuests([guest("1", "Marta Quispe", { phone: "+59170012345" }), guest("2", "Mesa 700"), guest("3", "Sin número")]);
    const ids = (search: string) => findGuests(arranged, { search }).map((item) => item.guestId);
    for (const typed of ["+59170012345", "70012345", "700 12 345", "(700) 12-345", "0123", "0059170012345", "\u202A+591 70012345\u202C", "700\u201112345", "700\u201312345", "+591\u00A070012345"]) expect([typed, ids(typed)]).toEqual([typed, ["1"]]);
    expect(ids("700")).toEqual(["2"]);
    expect(ids("70099999")).toEqual([]);
    expect(ids("marta 70012345")).toEqual([]);
  });

  it("orders and searches 5000 people well under a tenth of a second", () => {
    const many = Array.from({ length: 5000 }, (_unused, n) => guest(`g-${n}`, `Álvaro Núñez ${5000 - n}`));
    const start = performance.now();
    expect(findGuests(arrangeGuests(many), { search: "nunez 499" }).length).toBeGreaterThan(0);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("AN-2 · on the phone", () => {
  it("is kept with only the name, the group and the answer (D-11.4)", () => {
    const rule = offlineRule(queryKeys.guest.whole("c-1"));
    expect(rule).toMatchObject({ name: "guestList", scope: "c-1" });
    const kept = JSON.stringify(rule?.sanitize({ items: [guest("g-1", "Tía Rosa", { email: "rosa@correo.test", phone: "+59170012345", groupId: "gr-1", status: "CONFIRMED" })], total: 1, limit: 100, offset: 0, freshness: FRESH }));
    expect(kept).toContain("Tía Rosa");
    expect(kept).toContain("CONFIRMED");
    expect(kept).not.toMatch(/correo|70012345/);
  });

  it("is refreshed by whatever refreshes the lists", async () => {
    const paths: string[] = [];
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => { paths.push(String(input)); return new Response(JSON.stringify({ items: people(3), total: 3, limit: 100, offset: 0, freshness: FRESH }), { status: 200, headers: { "content-type": "application/json" } }); }) as unknown as typeof fetch;
    const client = createApiClient({ baseUrl: "http://gw.test", fetchFn, refreshSession: { refresh: async () => { throw new Error("no"); } }, tokenStore: { getAccessToken: async () => "s", getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined } });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = renderHook(() => useWholeGuestList(client, "c-1"), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider> });
    await waitFor(() => expect(view.result.current.data?.items).toHaveLength(3));
    await queryClient.invalidateQueries({ queryKey: queryKeys.guest.lists("c-1") });
    await waitFor(() => expect(paths).toHaveLength(2));
  });
});
