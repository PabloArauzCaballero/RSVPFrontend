import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "@rsvp/api-client";
import { useGuestList, useGuestSummary } from "../src/guest/index.js";
import { useHostNotifications } from "../src/notification/index.js";
import { ScreenActivityProvider } from "../src/screen-activity.js";

/** A projection that stays behind (pendingEvents > 0): the guest list asks every 2 s and the summary too, as long as someone watches. */
function setup() {
  const calls: string[] = [];
  const client = createApiClient({
    baseUrl: "http://gateway.test",
    tokenStore: { getAccessToken: async () => "host", getRefreshToken: async () => null, setTokens: async () => undefined, clear: async () => undefined },
    refreshSession: { refresh: async () => { throw new Error("Unexpected refresh"); } },
    fetchFn: async (url) => {
      const path = new URL(String(url)).pathname;
      calls.push(path);
      const body = path.endsWith("/notifications") ? { items: [] } : { items: [], total: 0, freshness: { pendingEvents: 2 } };
      return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
    }
  });
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  let active = true;
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queries}><ScreenActivityProvider active={active}>{children}</ScreenActivityProvider></QueryClientProvider>;
  const hook = () => ({ list: useGuestList(client, "c-1"), summary: useGuestSummary(client, "c-1"), inbox: useHostNotifications(client, "c-1") });
  return { calls, wrapper, hook, setActive: (next: boolean) => { active = next; } };
}

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("screens out of view stop polling (M1)", () => {
  it("polls while its screen is on display, stops while another screen covers it, and refreshes once when it comes back", async () => {
    vi.useFakeTimers();
    const h = setup();
    const view = renderHook(h.hook, { wrapper: h.wrapper });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(h.calls).toHaveLength(3);
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    const whileVisible = h.calls.length;
    expect(whileVisible).toBeGreaterThan(8); // list and summary every 2 s for 10 s

    h.setActive(false);
    view.rerender();
    const atBlur = h.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(h.calls).toHaveLength(atBlur); // a minute behind another screen: not one request
    expect(view.result.current.list.data?.items).toEqual([]); // and it keeps its last data to show when it comes back

    h.setActive(true);
    view.rerender();
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(h.calls.length).toBeGreaterThan(atBlur); // stale after a minute: refreshed on return
    expect(new Set(h.calls.slice(atBlur))).toEqual(new Set(["/guests/celebrations/c-1/guest-list", "/guests/celebrations/c-1/guest-summary", "/notifications/celebrations/c-1/notifications"]));
  });

  it("counts every screen as on display without a provider (tests, a screen rendered alone)", async () => {
    vi.useFakeTimers();
    const h = setup();
    const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderHook(h.hook, { wrapper: ({ children }) => <QueryClientProvider client={queries}>{children}</QueryClientProvider> });
    await act(async () => { await vi.advanceTimersByTimeAsync(4_010); });
    expect(h.calls.length).toBeGreaterThan(3);
  });
});
