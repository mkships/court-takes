import type { MatchPlayer, Surface, Tour } from "../types.ts";
import { roundName, type Exit, type TitleChance } from "./chances.ts";

/** What the page shows for one player. Chances are from 0 to 1. */
export interface TitleRow {
  player: MatchPlayer;
  title: number;
  /** The chance before the draw's first match, once a round has been played. */
  start?: number;
  out: boolean;
  why?: string;
}

export interface TitleDraw {
  tour: Tour;
  /** The first round that is not finished, such as "Round 3". Null once there is a champion. */
  round: string | null;
  /** Places whose player is not known yet. */
  unknown: number;
  rows: TitleRow[];
}

export interface TitleEvent {
  key: string;
  name: string;
  surface: Surface;
  practice?: boolean;
  /** Its name in the second row of the header, when that isn't the tournament's. */
  tab?: string;
  draws: TitleDraw[];
}

/** An event's place in the page address. The surface keeps apart two events that share a name. */
export const titleKey = (name: string, surface: Surface) => `${name.toLowerCase().replace(/[^\p{L}\d]+/gu, "-")}-${surface}`;

/** As the site shows it. Never a false 0 or 100. */
export function chanceText(chance: number) {
  if (chance >= 1) return "100%";
  if (chance < 0.01) return "<1%";
  return `${Math.min(99, Math.round(chance * 100))}%`;
}

const IN: Record<string, string> = { Final: "the final", Semifinal: "the semifinals", Quarterfinal: "the quarterfinals" };
/** "round 2" or "the quarterfinals", inside a sentence. */
export const inRound = (name: string) => IN[name] ?? name.toLowerCase();

/** One sentence from the draw and the ratings: where this player's run most likely ends. */
export function whyOf(exit: Exit | undefined, opponent: string, rounds: number, first = 1) {
  if (!exit) return undefined;
  return `Likeliest exit: ${opponent} in ${inRound(roundName(exit.round, rounds, first))}, ${chanceText(exit.chance)}`;
}

export function drawView(input: {
  tour: Tour;
  rounds: number;
  first?: number;
  chances: TitleChance[];
  exits: Map<string, Exit>;
  players: Map<string, MatchPlayer>;
  start?: Record<string, number>;
  unknown?: number;
}): TitleDraw {
  const { tour, rounds, first = 1, chances, exits, players, start } = input;
  // A round is over once everyone's chance of getting through it is settled.
  const over = (r: number) => (input.unknown ?? 0) === 0 && chances.every((c) => c.reach[r + 1] === 0 || c.reach[r + 1] === 1);
  let now = 0;
  while (now < rounds && over(now)) now++;
  return {
    tour,
    round: now === rounds ? null : roundName(now, rounds, first),
    unknown: input.unknown ?? 0,
    rows: chances.map((c): TitleRow => {
      const exit = exits.get(c.player);
      return {
        player: players.get(c.player)!,
        title: c.title,
        ...(start?.[c.player] !== undefined ? { start: start[c.player] } : {}),
        out: c.out,
        ...(c.out || !exit ? {} : { why: whyOf(exit, players.get(exit.player)!.short, rounds, first) }),
      };
    }),
  };
}
