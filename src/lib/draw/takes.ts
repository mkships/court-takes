import { roundName } from "../titles/chances.ts";
import { isBye, nextOf, roundsOf, whereIs, type Calls } from "./bracket.ts";
import { isHot, pointsAt } from "./score.ts";
import { inRound } from "../titles/view.ts";
import type { Slot } from "../titles/chances.ts";

/** A fan's boldest calls: for each player CourtTake has out earlier, the last match the fan has them winning. */
export interface BoldCall {
  place: number;
  match: number;
  /** CourtTake's chance of that player winning that match, from 0 to 1. */
  chance: number;
  points: number;
}

/** The furthest from CourtTake's first: what a call is worth, weighed against how unlikely it is. */
export function boldCalls(slots: Slot[], calls: Calls, model: Calls, reach: number[][]): BoldCall[] {
  const places = slots.length;
  const last = new Map<number, number>();
  calls.forEach((place, m) => {
    if (place !== null && !isBye(slots, m) && isHot(model, m, place)) last.set(place, m);
  });
  return [...last]
    .map(([place, match]) => ({ place, match, chance: reach[place]?.[whereIs(places, match).round] ?? 0, points: pointsAt(places, match, true) }))
    .sort((x, y) => y.points * (1 - y.chance) ** 2 - x.points * (1 - x.chance) ** 2 || x.chance - y.chance);
}

/** What winning a match means: "in round 2", "in the semifinals", "champion". */
export function reaches(places: number, match: number): string {
  const next = nextOf(places, match);
  if (next === null) return "champion";
  return `in ${roundWords(places, whereIs(places, next).round)}`;
}

/** "round 2" or "the quarterfinals", inside a sentence. */
export const roundWords = (places: number, round: number) => inRound(roundName(round, roundsOf(places)));
