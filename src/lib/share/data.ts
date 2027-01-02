import { dayLabel, fanShare, isOver, loserOf, setsOf, summarise, upsetOf, winnerOf, type EightDay, type FanTakes } from "@/lib/recap/day";
import { chanceOf, otherSide, pointsFor, settle } from "@/lib/scoring";
import type { Surface } from "@/lib/types";
import { decodePicks, UPSET } from "./code";

/** Enough to show a face, or initials without a photo. */
export interface CardFace {
  id: string;
  name: string;
}

export interface CardPick {
  player: CardFace;
  pick: string;
  over: string;
  chance: number;
  points: number;
  /** Null when the match was void or has not finished. */
  right: boolean | null;
}

/** A fan's whole draw: who wins it, who else goes far, and the boldest call. */
export interface DrawCard {
  kind: "draw";
  champion: CardFace & { short: string; chance: string };
  /** The other finalist, then the two who lose in the semifinals. */
  others: { player: CardFace; short: string; where: string; hot: boolean }[];
  bold?: { line: string; chance: string };
  hot: number;
}

interface Base {
  /** "Friday 22 January", or "Practice day" */
  day: string;
  event: string;
  surface: Surface;
}

export type CardData = Base &
  (
    | { kind: "picks"; picks: CardPick[] }
    | { kind: "result"; picks: CardPick[]; right: number; of: number; points: number; modelRight: number }
    | DrawCard
    | { kind: "upset"; faces: [CardFace, CardFace]; winner: string; loser: string; chance: number; score: string[]; fansCalled: number | null }
  );

/** What a share link shows: picks until every match is over, then the result. Null for a link that means nothing. */
export function cardFor(day: EightDay, code: string, fans: FanTakes = {}): CardData | null {
  const base: Base = { day: dayLabel(day), event: day.event.name, surface: day.event.surface };
  if (code === UPSET) {
    const upset = upsetOf(day.matches);
    if (!upset) return null;
    const { match, winner, chance } = upset;
    const score = match.outcome && match.outcome.kind !== "walkover" ? setsOf(match.outcome.score) : [];
    return { ...base, kind: "upset", faces: [winnerOf(match)!, loserOf(match)!], winner: winnerOf(match)!.short, loser: loserOf(match)!.short, chance, score, fansCalled: fanShare(fans, match.id, winner) };
  }
  const picks = decodePicks(day, code);
  if (!picks) return null;
  const list = day.matches
    .filter((m) => picks[m.id])
    .map((m): CardPick => {
      const side = picks[m.id];
      const chance = chanceOf(m, side);
      const { result } = settle(m, side);
      return { player: m[side], pick: m[side].short, over: m[otherSide(side)].short, chance, points: pointsFor(chance), right: result === "right" ? true : result === "wrong" ? false : null };
    });
  if (!isOver(day)) return { ...base, kind: "picks", picks: list };
  const { mine, model } = summarise(day, picks);
  return { ...base, kind: "result", picks: list, right: mine!.right, of: mine!.of, points: mine!.points, modelRight: model.right };
}

/** The line people argue with: the bravest pick that came in, or an honest shrug. */
export function resultHeadline(picks: CardPick[]): string {
  const best = picks.filter((p) => p.right).sort((x, y) => x.chance - y.chance)[0];
  if (!best) return "Not one of them came in.";
  return best.chance < 50 ? `Hot Take landed: ${best.pick} over ${best.over} at ${best.chance}%` : `Best call: ${best.pick} over ${best.over}`;
}

/** The words that go with a card: the page's title and the text for screen readers. */
export function cardTitle(data: CardData): string {
  if (data.kind === "upset") return `${data.winner} beat ${data.loser}. CourtTake AI said ${data.chance}%`;
  if (data.kind === "draw") return `My Draw: ${data.champion.short} wins the ${data.event}`;
  if (data.kind === "picks") return `My takes for ${data.event}`;
  return `My Takes ${data.right}, CourtTake AI ${data.modelRight}`;
}

export function cardText(data: CardData): string {
  if (data.kind === "upset") return `Upset of the day at ${data.event}, ${data.day}.`;
  if (data.kind === "draw") return `${data.others[0].short} in the final, ${data.others[1].short} and ${data.others[2].short} in the semifinals.${data.bold ? ` ${data.bold.line}: CourtTake AI gives it ${data.bold.chance}.` : ""}`;
  if (data.kind === "result") return `${data.right} of ${data.of} right for ${data.points.toLocaleString("en-GB")} points. ${resultHeadline(data.picks)}`;
  return data.picks.map((p) => `${p.pick} over ${p.over}`).join(", ");
}
