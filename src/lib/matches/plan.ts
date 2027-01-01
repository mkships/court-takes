import type { Tour } from "@/lib/types";
import { isDone, type FetchedMatch } from "./types";

/*
 * Decides which requests to make on each hourly run, so a day fits in the free
 * plan's 50 requests. A quiet hour costs nothing.
 */
export type Call =
  | { kind: "schedule"; from: string }
  | { kind: "live" }
  /** One match, which has its score hours before the results list does. */
  | { kind: "match"; id: string; bestOf: 3 | 5 }
  | { kind: "results"; tour: Tour; from: string; to: string };

const HOUR = 3_600_000;
const SCHEDULE_EVERY = 8 * HOUR;
/** The results list is hours late, so asking more often than this only spends requests. */
const RESULTS_EVERY = 3 * HOUR;
/** The shortest a real match takes. No point asking for a result before this. */
const MIN_MATCH = 50 * 60_000;
/** Most matches are over by this, so one request is usually enough for each. */
export const LIKELY_OVER = { 3: 95 * 60_000, 5: 150 * 60_000 };
/** Retirements and suspended matches never get a full score here, so after this they wait for the results list. */
const LOOK_UNTIL = 6 * HOUR;
/** Past this, a match that never showed as in play is over or was put off. */
const LIVE_UNTIL = 5 * HOUR;
/** After this a missing result is not coming from a normal day's play. */
const GIVE_UP = 48 * HOUR;
/** Kept back so tomorrow's schedule can always be fetched. */
export const RESERVE = 4;

export const utcDay = (t: number) => new Date(t).toISOString().slice(0, 10);

export function planCalls(input: {
  now: Date;
  matches: Pick<FetchedMatch, "id" | "tour" | "startsAt" | "status" | "bestOf" | "eight">[];
  lastScheduleAt: Date | null;
  lastResultsAt: Date | null;
  /** Requests left today. */
  remaining: number;
}): Call[] {
  const now = input.now.getTime();
  const calls: Call[] = [];
  let left = input.remaining;

  if (left > 0 && (!input.lastScheduleAt || now - input.lastScheduleAt.getTime() >= SCHEDULE_EVERY)) {
    calls.push({ kind: "schedule", from: utcDay(now) });
    left -= 1;
  }

  const started = input.matches.filter((m) => {
    if (isDone(m) || !m.startsAt) return false;
    const age = now - Date.parse(m.startsAt);
    return age >= 0 && age <= GIVE_UP;
  });

  const age = (m: (typeof started)[number]) => now - Date.parse(m.startsAt!);

  // The Daily Eight come first: fans have picks on them. Asking match by match is too dear for the rest.
  const looking = (m: (typeof started)[number]) => Boolean(m.eight) && age(m) <= LOOK_UNTIL;
  for (const m of started) {
    if (!looking(m) || age(m) < LIKELY_OVER[m.bestOf] || left <= RESERVE) continue;
    calls.push({ kind: "match", id: m.id, bestOf: m.bestOf });
    left -= 1;
  }

  const resultsDue = !input.lastResultsAt || now - input.lastResultsAt.getTime() >= RESULTS_EVERY;
  for (const tour of ["ATP", "WTA"] as const) {
    const due = started.filter((m) => m.tour === tour && !looking(m) && age(m) >= MIN_MATCH).map((m) => Date.parse(m.startsAt!));
    if (!resultsDue || due.length === 0 || left <= RESERVE) continue;
    calls.push({ kind: "results", tour, from: utcDay(Math.min(...due)), to: utcDay(now) });
    left -= 1;
  }

  // "In progress" is nice to have; results are not. It goes first when requests run low.
  if (started.some((m) => m.status !== "in_progress" && age(m) <= LIVE_UNTIL) && left > RESERVE + 6) calls.push({ kind: "live" });
  return calls;
}
