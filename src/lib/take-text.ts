import { chanceOf, isHotTake, otherSide, pointsFor, settle } from "./scoring";
import type { BoardMatch, Side } from "./types";

const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

const worth = (match: BoardMatch, side: Side) => pointsFor(chanceOf(match, side));

/** What a pick says about the match: with the model, or a Hot Take. */
export function takeNote(match: BoardMatch, pick: Side) {
  const stake = `${points(worth(match, pick))} if right.`;
  if (match.chanceA === 50) return `A coin flip. ${stake}`;
  return isHotTake(match, pick) ? `Hot Take. ${stake}` : `With the model. ${stake}`;
}

/** What the match is worth before a pick, in the order the players are shown. */
export const stakes = (match: BoardMatch) => (match.chanceA === 50 ? "100 points either way." : `${worth(match, "a")} points or ${worth(match, "b")}.`);

/** Starts a sentence with a name, so "van de Zandschulp" becomes "Van de Zandschulp". */
export const startWith = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/** How the match ended, such as "Shelton won 6–4, 6–4, 7–6(5)." */
export function resultText(match: BoardMatch) {
  const { outcome } = match;
  if (!outcome) return "";
  const winner = startWith(match[outcome.winner].short);
  if (outcome.kind === "walkover") return `${winner} got a walkover.`;
  if (outcome.kind === "retired") return `${winner} won ${outcome.score}. ${startWith(match[otherSide(outcome.winner)].short)} retired.`;
  return `${winner} won ${outcome.score}.`;
}

export function settledNote(match: BoardMatch, pick: Side | undefined) {
  if (!pick) return "";
  const { result, points: earned } = settle(match, pick);
  if (result === "right") return `${points(earned)} for you.`;
  if (result === "void") return "This one doesn’t count.";
  return result === "wrong" ? "No points." : "";
}

/** "Osaka", "Osaka and Muchová", "Osaka, Muchová and Michelsen". */
export const listOf = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
