import type { BoardMatch } from "./types.ts";

export interface Candidate {
  match: BoardMatch;
  /** Ranking of each player, or undefined when unranked. */
  ranks: [number | undefined, number | undefined];
}

const standing = (rank = 500) => 1 / (1 + rank / 15);

/** Close matches between well-known players score highest. Rankings, unlike ratings, compare across tours. */
export function appeal({ match, ranks }: Candidate) {
  const closeness = 1 - Math.abs(match.chanceA - 50) / 50;
  return ((standing(ranks[0]) + standing(ranks[1])) / 2) * (0.4 + 0.6 * closeness);
}

/**
 * The Daily Eight: four from each tour. The best of them comes first, as match of the day,
 * and then the tours take turns. When one tour is short of matches, the other fills the gap.
 */
export function chooseEight(candidates: Candidate[]): BoardMatch[] {
  const ranked = candidates.map((c) => ({ ...c, appeal: appeal(c) })).sort((x, y) => y.appeal - x.appeal || x.match.id.localeCompare(y.match.id));
  const best = (["ATP", "WTA"] as const).flatMap((tour) => ranked.filter((c) => c.match.tour === tour).slice(0, 4));
  const fill = ranked.filter((c) => !best.includes(c)).slice(0, 8 - best.length);
  const left = [...best, ...fill].sort((x, y) => y.appeal - x.appeal).map((c) => c.match);
  const eight = left.splice(0, 1);
  while (left.length) {
    const other = left.findIndex((m) => m.tour !== eight.at(-1)!.tour);
    eight.push(...left.splice(Math.max(other, 0), 1));
  }
  return eight;
}
