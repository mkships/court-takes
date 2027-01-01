import type { BoardMatch } from "@/lib/types";

/**
 * The order the fan goes through the day: the match of the day first, then the others as they start, as MK agreed
 * after the UX review. A match's own place in the day stays what it was, because share links count by it. A day
 * with a match that has no time, such as the practice day, keeps the order it came in.
 */
export function inOrder<T extends Pick<BoardMatch, "startsAt">>(eight: T[]): T[] {
  if (eight.some((m) => !m.startsAt)) return eight;
  const [lead, ...rest] = eight;
  // Sorting keeps two matches with the same time in the order they came in.
  return lead ? [lead, ...rest.sort((x, y) => x.startsAt!.localeCompare(y.startsAt!))] : eight;
}
