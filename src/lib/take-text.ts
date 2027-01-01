import type { IconName } from "@/components/Icon";
import { word } from "./recap/day";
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

const kindOf = (match: BoardMatch, pick: Side) =>
  match.chanceA === 50 ? ({ icon: "coinFlip", title: "Coin flip" } as const) : isHotTake(match, pick) ? ({ icon: "hotTake", title: "Hot Take" } as const) : ({ icon: "withModel", title: "With CourtTake" } as const);

/** The same for the match on the screen, with the points on their own so they can be big. */
export interface TakeFeedback {
  icon?: IconName;
  result?: TakeCall["result"];
  title: string;
  points?: { amount: string; label: string; more?: string };
}

export function takeFeedback(match: BoardMatch, pick: Side | undefined, state: MatchState): TakeFeedback {
  if (!pick) {
    if (state !== "open") return { icon: "closed", title: state === "over" ? "You didn’t pick this one" : "Picks are closed" };
    const even = match.chanceA === 50;
    return { title: "Pick a side", points: { amount: even ? "100" : `${worth(match, "a")} or ${worth(match, "b")}`, label: "points", more: even ? "either way" : "if right" } };
  }
  const kind = kindOf(match, pick);
  if (state !== "over") return { ...kind, points: { amount: `${worth(match, pick)}`, label: worth(match, pick) === 1 ? "point" : "points", more: "if right" } };
  const { result, points: earned } = settle(match, pick);
  return { result, title: result === "void" ? "This one doesn’t count" : kind.title, points: result === "void" ? undefined : { amount: `${earned}`, label: earned === 1 ? "point for you" : "points for you" } };
}

/** Where a match stands for the fan: what it is worth, what kind of take their pick is, or what it earned. */
export function takeCall(match: BoardMatch, pick: Side | undefined, state: MatchState): TakeCall {
  if (!pick) {
    if (state !== "open") return { icon: "closed", title: state === "over" ? "No pick" : "Picks are closed", detail: "You didn’t pick this one" };
    return { icon: "points", title: match.chanceA === 50 ? "100 points either way" : `${worth(match, "a")} or ${points(worth(match, "b"))}`, detail: "If your pick is right" };
  }
  const kind = kindOf(match, pick);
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

/** Who the model had, for a match that is over: "CourtTake had Bencic at 53%." A 50-50 match had no favourite. */
export function modelCall(match: Pick<BoardMatch, "chanceA" | "a" | "b">) {
  if (match.chanceA === 50) return "CourtTake had it at 50–50.";
  const side = match.chanceA > 50 ? "a" : "b";
  return `CourtTake had ${match[side].short} at ${chanceOf(match, side)}%.`;
}

/** The heading over the list of picks. It never says the takes are in when some matches closed without one. */
export function picksTitle({ total, picked, left, done }: { total: number; picked: number; left: number; done: boolean }) {
  if (done) return "That’s how it went";
  if (left) return `${left} still to pick`;
  if (!picked) return "Picks are closed";
  if (picked === total) return `All ${word(total)} are in`;
  return picked === 1 ? "Your one take is in" : `Your ${word(picked)} takes are in`;
}

/** "Osaka", "Osaka and Muchová", "Osaka, Muchová and Michelsen". */
export const listOf = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
