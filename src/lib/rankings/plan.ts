import type { Tour } from "../types.ts";

const HOUR = 3_600_000;
/** Matches, results and draws come first. */
const KEEP = 12;
/** After a try, whether it failed or brought last week's list. */
const WAIT = 20 * HOUR;

/** The Monday whose list should be out by now. Lists are published on Mondays, so this moves on each Tuesday at 06:00 UTC. */
export function dueList(now: Date): string {
  const t = new Date(now.getTime() - 30 * HOUR);
  return new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 24 * HOUR).toISOString().slice(0, 10);
}

/**
 * The tours whose list to ask for on this run. Normally one request a tour each week. During a two-week event
 * no new list comes out in the middle, so after three tries it waits for the next Monday.
 */
export function planRankings(held: Record<Tour, string | null>, tries: Date[], now: Date, remaining: number): Tour[] {
  const due = dueList(now);
  const recent = tries.filter((at) => at.getTime() >= Date.parse(due));
  if (recent.length >= 6 || recent.some((at) => now.getTime() - at.getTime() < WAIT)) return [];
  const tours = (["ATP", "WTA"] as const).filter((tour) => (held[tour] ?? "") < due);
  return remaining - tours.length < KEEP ? [] : tours;
}
