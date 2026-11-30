import type { ReactNode } from "react";
import { daysUntil, type PublicCelebrationView } from "./content.js";
import { eventCalendarDay, eventInstantsOf } from "./event-timing.js";
import { LiveCountdown } from "./live-countdown.js";
import type { Translate } from "./types.js";

export function Countdown({ view, t, now }: {
  readonly view: PublicCelebrationView;
  readonly t: Translate;
  readonly now?: Date | undefined;
}): ReactNode {
  const instants = eventInstantsOf(view);
  if (instants.startsAt === null || instants.endsAt === null) return null;
  const initial = now ?? new Date();
  const days = daysUntil(new Date(instants.startsAt).toISOString(), initial);
  const today = eventCalendarDay(view.timeZone, instants.startsAt) === eventCalendarDay(view.timeZone, initial.getTime());
  return <LiveCountdown instants={instants} initialNow={initial.getTime()} live={now === undefined} labels={{
    upcoming: today || !days ? t("celebration.hero.today", { count: 0 }) : t("celebration.hero.countdown", { count: days }),
    inProgress: t("celebration.hero.inProgress"),
    finished: t("celebration.hero.finished")
  }} />;
}
