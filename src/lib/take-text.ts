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
  match.chanceA === 50 ? ({ icon: "coinFlip", title: "Coin flip" } as const) : isHotTake(match, pick) ? ({ icon: "hotTake", title: "Hot Take" } as const) : ({ icon: "withModel", title: "With CourtTake AI" } as const);

/** The same for the match on the screen: what to do, or what the pick means, in a title and one sentence. `kind` is said again once the match is over. */
export interface TakeFeedback {
  icon?: IconName;
  result?: TakeCall["result"];
  title: string;
  says: string;
  kind?: string;
}

const MEANS = {
  "Coin flip": "CourtTake AI can’t split them: 100 points either way.",
  "Hot Take": "Against CourtTake AI’s favourite, so a win earns more.",
  "With CourtTake AI": "CourtTake AI’s favourite too, so a win earns less.",
};

const WAS = { "Coin flip": "Your pick was a coin flip.", "Hot Take": "Your pick was a Hot Take.", "With CourtTake AI": "You were with CourtTake AI." };

export function takeFeedback(match: BoardMatch, pick: Side | undefined, state: MatchState): TakeFeedback {
  const ended = state === "over" ? `${resultText(match)} ${modelCall(match)}`.trim() : "";
  if (!pick) {
    if (state === "over") return { icon: "closed", title: "You didn’t pick this one", says: ended };
    if (state !== "open") return { icon: "closed", title: "Picks are closed", says: "This match could have started, so it takes no more picks." };
    return { title: "Pick who wins", says: `Tap a player on the court. ${match.chanceA === 50 ? "CourtTake AI can’t split them, so either one earns 100 points." : "The underdog earns more points."}` };
  }
  const kind = kindOf(match, pick);
  if (state !== "over") return { ...kind, says: MEANS[kind.title] };
  const { result, points: earned } = settle(match, pick);
  const title = result === "void" ? "This one doesn’t count" : earned ? `${points(earned)} for you` : "No points this time";
  return { result, title, says: ended, kind: result === "void" ? undefined : WAS[kind.title] };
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

/** Who the model had, for a match that is over: "CourtTake AI had Bencic at 53%." A 50-50 match had no favourite. */
export function modelCall(match: Pick<BoardMatch, "chanceA" | "a" | "b">) {
  if (match.chanceA === 50) return "CourtTake AI had it at 50–50.";
  const side = match.chanceA > 50 ? "a" : "b";
  return `CourtTake AI had ${match[side].short} at ${chanceOf(match, side)}%.`;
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
