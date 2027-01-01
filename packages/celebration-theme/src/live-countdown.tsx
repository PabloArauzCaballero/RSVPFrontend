"use client";

import type { ReactNode } from "react";
import { useEventClock } from "./event-clock.js";
import { eventPhaseAt, type EventInstants } from "./event-timing.js";

export function LiveCountdown({ instants, initialNow, live, labels }: {
  readonly instants: EventInstants;
  readonly initialNow: number;
  readonly live: boolean;
  readonly labels: Readonly<{ upcoming: string; inProgress: string; finished: string }>;
}): ReactNode {
  const [now] = useEventClock([instants.startsAt, instants.endsAt], initialNow, live);
  const phase = eventPhaseAt(instants, now);
  if (phase === "UNSCHEDULED") return null;
  const label = phase === "FINISHED" ? labels.finished : phase === "IN_PROGRESS" ? labels.inProgress : labels.upcoming;
  return <p className="celebration-countdown" aria-live={live ? "polite" : undefined}>{label}</p>;
}
