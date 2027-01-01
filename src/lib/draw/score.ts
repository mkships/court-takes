import { firstOf, isBye, nextOf, roundsOf, sidesOf, whereIs, type Calls } from "./bracket.ts";
import type { Slot } from "../titles/chances.ts";

/**
 * Points for a whole draw. Every round is worth the same in all, so a right call is worth twice as much as in the round
 * before. A right Hot Take is worth half as much again: it pays only for a fan who gives that player more than 40%.
 */
const FIRST = 10;
const HOT = 1.5;

/** A Hot Take in a draw: CourtTake's own draw has somebody else winning that match. */
export const isHot = (model: Calls, match: number, place: number | null) => place !== null && model[match] !== place;

export const pointsAt = (places: number, match: number, hot = false) => FIRST * 2 ** whereIs(places, match).round * (hot ? HOT : 1);

export interface DrawScore {
  points: number;
  right: number;
  played: number;
  /** The most this draw can still end with. */
  most: number;
}

/** `results` has the winner of every match played so far. Whoever goes through counts, also by a walkover or a retirement. */
export function scoreDraw(slots: Slot[], calls: Calls, model: Calls, results: Calls): DrawScore {
  const places = slots.length;
  const out = losersIn(places, results);
  const score: DrawScore = { points: 0, right: 0, played: 0, most: 0 };
  calls.forEach((place, m) => {
    if (isBye(slots, m)) return;
    const worth = place === null ? 0 : pointsAt(places, m, isHot(model, m, place));
    if (results[m] === null) {
      if (place !== null && !out.has(place)) score.most += worth;
      return;
    }
    score.played++;
    if (results[m] !== place) return;
    score.right++;
    score.points += worth;
  });
  score.most += score.points;
  return score;
}

export function losersIn(places: number, results: Calls): Set<number> {
  const out = new Set<number>();
  results.forEach((winner, m) => {
    if (winner === null) return;
    for (const side of sidesOf(places, results, m)) if (side !== null && side !== winner) out.add(side);
  });
  return out;
}

/** The results once a number of rounds are over. */
export const after = (results: Calls, rounds: number): Calls => results.map((w, m) => (m < firstOf(results.length + 1, rounds) ? w : null));

/** The last round this place is called to win, and that match. */
export function runOf(calls: Calls, place: number) {
  const places = calls.length + 1;
  let m: number | null = place >> 1;
  let last: number | null = null;
  while (m !== null && calls[m] === place) {
    last = m;
    m = nextOf(places, m);
  }
  return last === null ? null : { match: last, round: whereIs(places, last).round, champion: whereIs(places, last).round === roundsOf(places) - 1 };
}
