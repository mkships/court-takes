import { chooseEight, type Candidate } from "@/lib/daily-eight";
import type { Tour } from "@/lib/types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** A day's eight opens this long before its first match, so fans everywhere get a waking hour to pick. */
export const OPENS_BEFORE = 12 * HOUR;
/** A match about to start is no use to a fan who has not seen it yet. */
const MIN_NOTICE = 30 * MINUTE;
/** The next hourly run would be too late for a match that starts within this. */
const LAST_CALL = MIN_NOTICE + 65 * MINUTE;

export interface DayCandidate {
  id: string;
  tour: Tour;
  chanceA: number;
  startsAt: Date;
}

/**
 * The matches to add to one day's eight now. A place that belongs to a tour whose start times
 * are still to come is kept free for it, and only filled from the other tour at the last moment.
 */
export function additions(input: {
  now: Date;
  candidates: Candidate<DayCandidate>[];
  /** Matches of the day's eight that are still on, by tour. */
  held: Record<Tour, number>;
  /** Tours with matches that have no start time yet. */
  waiting: Record<Tour, boolean>;
}): DayCandidate[] {
  const { held, waiting } = input;
  const untilStart = (m: DayCandidate) => m.startsAt.getTime() - input.now.getTime();
  const candidates = input.candidates.filter((c) => untilStart(c.match) >= MIN_NOTICE);
  const open = held.ATP + held.WTA > 0 || candidates.some((c) => untilStart(c.match) <= OPENS_BEFORE);
  if (!open) return [];
  const other = { ATP: "WTA", WTA: "ATP" } as const;
  return chooseEight(candidates, { held, mayFill: (m) => !waiting[other[m.tour]] || untilStart(m) <= LAST_CALL });
}

interface Shown {
  day: string;
  matches: { startsAt?: string; outcome?: unknown; inPlay?: boolean }[];
}

/**
 * The day the Today page shows, from days in order: today while it still takes picks, then the
 * next eight once it is out. Undefined when there is nothing real to show.
 */
export function dayToShow<D extends Shown>(days: D[], now: Date): D | undefined {
  const today = now.toISOString().slice(0, 10);
  const starts = (m: Shown["matches"][number]) => (m.startsAt ? Date.parse(m.startsAt) : Infinity);
  const current = days.find((d) => d.day === today);
  if (current?.matches.some((m) => !m.outcome && !m.inPlay && starts(m) > now.getTime())) return current;
  const newest = days.at(-1);
  if (!newest || newest.day >= today) return newest;
  // Yesterday's eight stays up overnight, until its last match is half a day old.
  return newest.matches.some((m) => m.startsAt && starts(m) > now.getTime() - 12 * HOUR) ? newest : undefined;
}
