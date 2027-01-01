import { screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ActiveCelebrationProvider } from "../src/host/active-celebration";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { SettingsScreen } from "../src/host/settings-screen";
import { SummaryScreen } from "../src/host/guests/summary-screen";
import { baseHandlers, CELEBRATION, fakeClient, renderApp, type Handler } from "./support";

/** AN-13 · what a screen needs is asked at once when «Mis celebraciones» already says which celebration it is, instead of one answer after another. */
const never: Handler = () => new Promise(() => undefined);
const FRESH = { updatedAt: "2026-12-25T10:00:00Z", lastEventAt: null, pendingEvents: 0, oldestPendingAt: null, stale: false, consistencyWindowSeconds: 5 };
const summary = { celebrationId: "c-1", total: 3, confirmed: 1, declined: 0, pending: 2, companions: 0, openCompanionRequests: 0, freshness: FRESH };
/** Inside the host's frame, which reads «Mis celebraciones» by itself. */
const open = (screenOf: ReactNode, handlers: Readonly<Record<string, Handler>>) => { const fake = fakeClient({ ...baseHandlers(), "GET /celebrations": () => ({ items: [CELEBRATION] }), "GET /celebrations/c-1": never, ...handlers }); renderApp(<ActiveCelebrationProvider>{screenOf}</ActiveCelebrationProvider>, fake.client); return fake.calls; };
const paths = (calls: readonly { readonly path: string }[]): string[] => calls.map((call) => call.path);

describe("AN-13 · opening a screen asks in fewer steps", () => {
  it("Invitados: the list, its groups and the state of the e-mails go out together, without waiting for the celebration's own answer", async () => {
    const calls = open(<GuestListScreen celebrationId="c-1" onNavigate={vi.fn()} />, { "GET /guests/celebrations/c-1/guest-list": never, "GET /guests/celebrations/c-1/groups": never });
    await waitFor(() => expect(paths(calls)).toEqual(expect.arrayContaining(["/guests/celebrations/c-1/guest-list", "/guests/celebrations/c-1/groups"])));
  });

  it("Inicio: the providers wait for the answers of the guests, and then categories and «Destacados» go out together", async () => {
    let answer: (value: unknown) => void = () => undefined;
    const calls = open(<SummaryScreen celebrationId="c-1" onNavigate={vi.fn()} />, { "GET /guests/celebrations/c-1/guest-summary": () => new Promise((resolve) => { answer = resolve; }), "GET /providers/categories": never, "GET /providers": never });
    await waitFor(() => expect(paths(calls)).toContain("/guests/celebrations/c-1/guest-summary"));
    expect(await screen.findByTestId("home-providers-loading")).toBeTruthy();
    expect(paths(calls).filter((path) => path.startsWith("/providers"))).toEqual([]);
    answer(summary);
    await waitFor(() => expect(paths(calls).filter((path) => path.startsWith("/providers")).sort()).toEqual(["/providers", "/providers/categories"]));
  });

  it("a form never starts from the list: it waits for the celebration's own answer, which has the latest version", async () => {
    open(<SettingsScreen celebrationId="c-1" onNavigate={vi.fn()} />, {});
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(screen.queryByTestId("save-settings")).toBeNull();
  });
});
