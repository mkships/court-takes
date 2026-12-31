import type { BestOf, Surface, Tour } from "./types.ts";

/**
 * The ratings model. Every win chance on the site comes from `winChance`, so the
 * board, the previews and the simulator can never disagree.
 *
 * The method is the one in OpenTennisData (docs/elo.md), after Jeff Sackmann and
 * FiveThirtyEight: an overall rating and one per surface, everyone starting at
 * 1500, faster changes for new players, and a forecast that blends the overall
 * and surface gaps half and half. ATP and WTA are separate scales: never compare
 * a rating from one with a rating from the other.
 */
export const START = 1500;

export interface Rating {
  elo: number;
  matches: number;
}

export interface PlayerRatings {
  overall: Rating;
  hard: Rating;
  clay: Rating;
  grass: Rating;
}

export const newRatings = (): PlayerRatings => ({
  overall: { elo: START, matches: 0 },
  hard: { elo: START, matches: 0 },
  clay: { elo: START, matches: 0 },
  grass: { elo: START, matches: 0 },
});

const logistic = (gap: number) => 1 / (1 + 10 ** (-gap / 400));
const kFactor = (matches: number) => 250 / (matches + 5) ** 0.4;

/** Moves both ratings after a match. Changes them in place. */
export function rateMatch(winner: Rating, loser: Rating, grandSlam: boolean) {
  const surprise = 1 - logistic(winner.elo - loser.elo);
  const weight = grandSlam ? 1.1 : 1;
  winner.elo += kFactor(winner.matches++) * weight * surprise;
  loser.elo -= kFactor(loser.matches++) * weight * surprise;
}

/**
 * Raw ratings are too sure of the favourite in best of 3. These factors shrink the gap
 * to match what happened. The best-of-3 ones are fitted on our own ratings for tour
 * matches from 2015 to 2024 and checked on 2025 and 2026: the favourite won 62.8% there
 * for ATP and 65.2% for WTA, and the model expects 63.2% and 64.9%. The best-of-5 one is
 * from OpenTennisData, because a new fit was no clear improvement.
 */
const CALIBRATION = { ATP: { 3: 0.685, 5: 1.05 }, WTA: { 3: 0.75 } } as const;

/** Turns a best-of-3 chance into best of 5 through the chance of winning one set. */
export function bestOfFiveFrom(bestOfThree: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 40; i++) {
    const set = (low + high) / 2;
    if (set * set * (3 - 2 * set) < bestOfThree) low = set;
    else high = set;
  }
  const set = (low + high) / 2;
  return set ** 3 * (10 - 15 * set + 6 * set * set);
}

export const blendedGap = (a: PlayerRatings, b: PlayerRatings, surface: Surface) =>
  (a.overall.elo - b.overall.elo + a[surface].elo - b[surface].elo) / 2;

/** The chance, from 0 to 1, that `a` beats `b`. */
export function winChance(a: PlayerRatings, b: PlayerRatings, { tour, surface, bestOf }: { tour: Tour; surface: Surface; bestOf: BestOf }) {
  const gap = blendedGap(a, b, surface);
  if (tour === "ATP") return logistic(gap * CALIBRATION.ATP[bestOf]);
  const three = logistic(gap * CALIBRATION.WTA[3]);
  return bestOf === 5 ? bestOfFiveFrom(three) : three;
}

/** As the site shows it: a whole per cent, never 0 or 100. */
export const asPercent = (chance: number) => Math.min(99, Math.max(1, Math.round(chance * 100)));
