import type { BoardMatch } from "./types";

/**
 * The order for two cards side by side: one tour on the left and the other on the right, each in its own order. The tour
 * with more matches goes first, so an empty place is always the last one. What one tour has left over follows.
 */
export function pairTours<T extends Pick<BoardMatch, "tour">>(matches: T[]): T[] {
  const [atp, wta] = (["ATP", "WTA"] as const).map((tour) => matches.filter((m) => m.tour === tour));
  const [left, right] = atp.length > wta.length || (atp.length === wta.length && matches[0]?.tour === "ATP") ? [atp, wta] : [wta, atp];
  return left.flatMap((m, i) => (right[i] ? [m, right[i]] : [m]));
}
