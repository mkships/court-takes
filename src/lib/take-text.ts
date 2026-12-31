import type { IconName } from "@/components/Icon";
import { chanceOf, isHotTake, otherSide, pointsFor, settle } from "./scoring";
import type { BoardMatch, MatchState, Side } from "./types";

const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

const worth = (match: BoardMatch, side: Side) => pointsFor(chanceOf(match, side));

/** The two lines that say what a pick means, with the icon that stands before them. A settled pick has its result instead of an icon. */
export interface TakeCall {
  icon?: IconName;
  result?: ReturnType<typeof settle>["result"];
  title: string;
  detail: string;
}

/** Where a match stands for the fan: what it is worth, what kind of take their pick is, or what it earned. */
export function takeCall(match: BoardMatch, pick: Side | undefined, state: MatchState): TakeCall {
  if (!pick) {
    if (state !== "open") return { icon: "closed", title: state === "over" ? "No pick" : "Picks are closed", detail: "You didn’t pick this one" };
    if (match.chanceA === 50) return { icon: "points", title: "100 points", detail: "Either way, if you’re right" };
    return { icon: "points", title: `${worth(match, "a")} or ${points(worth(match, "b"))}`, detail: "If your pick is right" };
  }
  const kind = match.chanceA === 50 ? ({ icon: "coinFlip", title: "Coin flip" } as const) : isHotTake(match, pick) ? ({ icon: "hotTake", title: "Hot Take" } as const) : ({ icon: "withModel", title: "With the model" } as const);
  if (state !== "over") return { ...kind, detail: `${points(worth(match, pick))} if right` };
  const { result, points: earned } = settle(match, pick);
  return { result, title: result === "right" ? `${points(earned)} for you` : result === "void" ? "This one doesn’t count" : "No points", detail: kind.title };
}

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

/** "Osaka", "Osaka and Muchová", "Osaka, Muchová and Michelsen". */
export const listOf = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
