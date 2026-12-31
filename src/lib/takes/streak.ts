/**
 * A streak counts days in a row with at least one pick, right or wrong.
 *
 * `matchDays` are the days that had matches, so a day off cannot break a streak. `openDays`
 * are the ones that still take picks: not having picked there yet does not break it either.
 * Days are `YYYY-MM-DD`, in any order.
 */
export function streaks(matchDays: string[], pickedDays: Set<string>, openDays: Set<string>) {
  let run = 0;
  let best = 0;
  for (const day of [...matchDays].sort()) {
    if (pickedDays.has(day)) run++;
    else if (!openDays.has(day)) run = 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}
