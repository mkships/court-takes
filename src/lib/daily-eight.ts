import type { BoardMatch, Tour } from "./types.ts";

/** What the choice needs to know about a match. */
type Choosable = Pick<BoardMatch, "id" | "tour" | "chanceA">;

export interface Candidate<M extends Choosable = BoardMatch> {
  match: M;
  /** Ranking of each player, or undefined when unranked. */
  ranks: [number | undefined, number | undefined];
}

const standing = (rank = 500) => 1 / (1 + rank / 15);

/** Close matches between well-known players score highest. Rankings, unlike ratings, compare across tours. */
export function appeal({ match, ranks }: Candidate<Choosable>) {
  const closeness = 1 - Math.abs(match.chanceA - 50) / 50;
  return ((standing(ranks[0]) + standing(ranks[1])) / 2) * (0.4 + 0.6 * closeness);
}

const EIGHT = 8;
const EACH = EIGHT / 2;

interface Started<M> {
  /** How many of the day's eight each tour already has. Those are never swapped out, because fans have picked them. */
  held?: Record<Tour, number>;
  /** Whether a match may take a place that belongs to the other tour. */
  mayFill?: (match: M) => boolean;
}

/**
 * The Daily Eight: four from each tour. The best of them comes first, as match of the day,
 * and then the tours take turns. When one tour is short of matches, the other fills the gap.
 * For a day that already has some of its eight, this returns only the matches to add.
 */
export function chooseEight<M extends Choosable>(candidates: Candidate<M>[], { held = { ATP: 0, WTA: 0 }, mayFill = () => true }: Started<M> = {}): M[] {
  const room = Math.max(0, EIGHT - held.ATP - held.WTA);
  const ranked = candidates.map((c) => ({ ...c, appeal: appeal(c) })).sort((x, y) => y.appeal - x.appeal || x.match.id.localeCompare(y.match.id));
  const own = (["ATP", "WTA"] as const).flatMap((tour) => ranked.filter((c) => c.match.tour === tour).slice(0, Math.max(0, EACH - held[tour])));
  const best = own.sort((x, y) => y.appeal - x.appeal).slice(0, room);
  const fill = ranked.filter((c) => !best.includes(c) && mayFill(c.match)).slice(0, room - best.length);
  const left = [...best, ...fill].sort((x, y) => y.appeal - x.appeal).map((c) => c.match);
  const eight = left.splice(0, 1);
  while (left.length) {
    const other = left.findIndex((m) => m.tour !== eight.at(-1)!.tour);
    eight.push(...left.splice(Math.max(other, 0), 1));
  }
  return eight;
}
