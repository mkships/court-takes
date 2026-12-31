import type { Tour } from "@/lib/types";
import { isDone, type FetchedMatch } from "./types";

/*
 * Decides which requests to make on each hourly run, so a day fits in the free
 * plan's 50 requests. A quiet hour costs nothing.
 */
export type Call =
  | { kind: "schedule"; from: string }
  | { kind: "live" }
  | { kind: "results"; tour: Tour; from: string; to: string };

const HOUR = 3_600_000;
const SCHEDULE_EVERY = 8 * HOUR;
/** The shortest a real match takes. No point asking for a result before this. */
const MIN_MATCH = 50 * 60_000;
/** After this a missing result is not coming from a normal day's play. */
const GIVE_UP = 48 * HOUR;
/** Kept back so tomorrow's schedule can always be fetched. */
const RESERVE = 4;

export const utcDay = (t: number) => new Date(t).toISOString().slice(0, 10);

export function planCalls(input: {
  now: Date;
  matches: Pick<FetchedMatch, "tour" | "startsAt" | "status">[];
  lastScheduleAt: Date | null;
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

  for (const tour of ["ATP", "WTA"] as const) {
    const due = started
      .filter((m) => m.tour === tour && now - Date.parse(m.startsAt!) >= MIN_MATCH)
      .map((m) => Date.parse(m.startsAt!));
    if (due.length === 0 || left <= RESERVE) continue;
    calls.push({ kind: "results", tour, from: utcDay(Math.min(...due)), to: utcDay(now) });
    left -= 1;
  }

  // "In progress" is nice to have; results are not. It goes first when requests run low.
  if (started.length > 0 && left > RESERVE + 6) calls.push({ kind: "live" });
  return calls;
}
