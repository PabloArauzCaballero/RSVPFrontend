import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicCelebrationView } from "./content.js";
import { Countdown } from "./countdown.js";
import { eventInstantsOf, eventPhaseAt } from "./event-timing.js";

const timeZone = "America/La_Paz";
const startsAt = "2026-12-03T23:30:00.125Z";
const endsAt = "2026-12-06T00:35:00.500Z";
const start = Date.parse(startsAt);
const end = Date.parse(endsAt);
const content = { eventDate: startsAt, eventEndsAt: endsAt };
const eventTiming = { startsAt, endsAt, phase: "UPCOMING" } as const;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the celebration cut", () => {
  it("uses the response instants even after its phase goes stale", () => {
    const instants = eventInstantsOf({ timeZone, content: { eventDate: "2025-01-01T01:00:00Z" }, eventTiming });
    expect(eventPhaseAt(instants, start - 1)).toBe("UPCOMING");
    expect(eventPhaseAt(instants, start)).toBe("IN_PROGRESS");
    expect(eventPhaseAt(instants, end - 1)).toBe("IN_PROGRESS");
    expect(eventPhaseAt(instants, end)).toBe("FINISHED");
  });

  it("reads an older response in the celebration zone and uses the start for a missing or invalid end", () => {
    const wall = { eventDate: "2026-12-03T19:30", eventEndsAt: "2026-12-05T20:35" };
    expect(eventInstantsOf({ timeZone, content: wall })).toEqual({ startsAt: start - 125, endsAt: end - 500 });
    for (const legacyEnd of [undefined, "2026-02-30T00:00:00Z", "2026-12-02T23:30:00.000Z"]) {
      const single = eventInstantsOf({ timeZone, content: { eventDate: startsAt, eventEndsAt: legacyEnd } });
      expect(eventPhaseAt(single, start - 1)).toBe("UPCOMING");
      expect(eventPhaseAt(single, start)).toBe("FINISHED");
    }
    expect(eventPhaseAt(eventInstantsOf({ timeZone, content: { eventEndsAt: endsAt } }), end)).toBe("UNSCHEDULED");
    expect(eventPhaseAt(eventInstantsOf({ timeZone, content, eventTiming: { startsAt: null, endsAt: null, phase: "UNSCHEDULED" } }), end)).toBe("UNSCHEDULED");
  });

  it("updates a mounted countdown at the exact instants and on returning to the page", () => {
    vi.useFakeTimers({ now: start - 1 });
    const view: PublicCelebrationView = {
      celebrationId: "c", slug: "c", locale: "es-BO", availableLocales: ["es-BO"],
      eventType: { code: "WEDDING", name: "Boda", hostRoles: [] }, enabledSections: [],
      timeZone, currency: "BOB", templateId: null, content, localTimes: {}, eventTiming,
      rsvpDeadline: "2026-12-01T01:00:00Z", publishedAt: null, version: 1
    };
    render(<Countdown view={view} t={(key) => key} />);
    expect(screen.getByText("celebration.hero.today")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText("celebration.hero.inProgress")).toBeTruthy();
    act(() => vi.advanceTimersByTime(end - start - 1));
    expect(screen.getByText("celebration.hero.inProgress")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText("celebration.hero.finished")).toBeTruthy();
    vi.setSystemTime(start);
    fireEvent(window, new Event("pageshow"));
    expect(screen.getByText("celebration.hero.inProgress")).toBeTruthy();
  });
});
