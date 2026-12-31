import type { BoardMatch, MatchState } from "@/lib/types";

/** The place of the next open match without a pick, counting on from `from` and round to the start. With none left it is the place after the last match. */
export function nextToPick<T extends Pick<BoardMatch, "id">>(eight: T[], picks: Record<string, unknown>, state: (match: T) => MatchState, from: number): number {
  for (let i = 0; i < eight.length; i++) {
    const place = (from + i) % eight.length;
    if (!picks[eight[place].id] && state(eight[place]) === "open") return place;
  }
  return eight.length;
}
