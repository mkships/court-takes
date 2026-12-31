import type { BoardMatch, Outcome, Side } from "./types.ts";

export const chanceOf = (match: Pick<BoardMatch, "chanceA">, side: Side) =>
  side === "a" ? match.chanceA : 100 - match.chanceA;

export const otherSide = (side: Side): Side => (side === "a" ? "b" : "a");

/** A correct pick earns 50 divided by the model's chance: 63 points at 80%, 250 at 20%. */
export const pointsFor = (chance: number) => Math.round(5000 / chance);

/** The side the model picks. An exact 50-50 goes to `a`, so the model always has a pick. */
export const modelPick = (match: Pick<BoardMatch, "chanceA">): Side => (match.chanceA >= 50 ? "a" : "b");

/** A pick against the favourite. A 50-50 match has none. */
export const isHotTake = (match: Pick<BoardMatch, "chanceA">, pick: Side) => chanceOf(match, pick) < 50;

/** A match counts when it was finished, or when at least one set was. Walkovers are void. */
export const counts = (outcome: Outcome) =>
  outcome.kind === "completed" || (outcome.kind === "retired" && outcome.setsCompleted >= 1);

export type PickResult = "right" | "wrong" | "void" | "pending";

export function settle(match: BoardMatch, pick: Side): { result: PickResult; points: number } {
  if (!match.outcome) return { result: "pending", points: 0 };
  if (!counts(match.outcome)) return { result: "void", points: 0 };
  return match.outcome.winner === pick
    ? { result: "right", points: pointsFor(chanceOf(match, pick)) }
    : { result: "wrong", points: 0 };
}

export interface Tally {
  right: number;
  /** Picks that count: right plus wrong. */
  of: number;
  points: number;
}

/** Adds up picks across matches. `pickFor` returns undefined where there is no pick. */
export function tally(matches: BoardMatch[], pickFor: (match: BoardMatch) => Side | undefined): Tally {
  const total: Tally = { right: 0, of: 0, points: 0 };
  for (const match of matches) {
    const pick = pickFor(match);
    if (!pick) continue;
    const { result, points } = settle(match, pick);
    if (result === "right") total.right++;
    if (result === "right" || result === "wrong") total.of++;
    total.points += points;
  }
  return total;
}
