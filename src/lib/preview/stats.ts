// Works out everything a preview shows from the ratings and past results.

import { asPercent, winChance, type PlayerRatings } from "../elo.ts";
import type { BestOf, MatchPlayer, Side, Surface, Tour } from "../types.ts";
import type { MatchStats, Meeting, PreviewPlayer } from "./facts.ts";

export interface ServePoints {
  played: number;
  won: number;
}

export interface PastMatch {
  /** The event's first day, YYYY-MM-DD. The sources do not all have match dates. */
  date: string;
  event: string;
  surface: Surface | null;
  winner: string;
  loser: string;
  /** The day it was played, where the source has it. */
  day?: string;
  /** From the winner's side, such as "6-4 7-6(5)" or "6-3 2-0 RET". */
  score: string;
  walkover: boolean;
  /** Missing where nobody recorded them. */
  served?: { winner: ServePoints; loser: ServePoints };
}

export interface UpcomingMatch {
  matchId: string;
  tour: Tour;
  event: string;
  round: string;
  surface: Surface;
  bestOf: BestOf;
  startsAt?: string;
  day?: string;
  a: MatchPlayer & { rank?: number };
  b: MatchPlayer & { rank?: number };
}

const YEAR = 364 * 86_400_000;
const RECENT = 10;

/** One name for an event, however the source writes it. */
export function eventName(name: string) {
  const clean = name.trim().replace(/ Masters$/, "").replace(/ \d$/, "");
  if (/^davis cup/i.test(clean)) return "Davis Cup";
  if (/^(bjk|billie jean king) cup/i.test(clean)) return "Billie Jean King Cup";
  if (/hertogenbosch/i.test(clean)) return "’s-Hertogenbosch";
  return clean.replace(/^Us Open$/, "US Open").replace(/^Atp Cup$/, "ATP Cup").replace(/^Cluj Napoca$/, "Cluj-Napoca");
}

/** `history` is every earlier match of either player, oldest first. `statsTo` is the day of the newest result in it. */
export function buildStats(match: UpcomingMatch, ratings: Record<Side, PlayerRatings>, history: PastMatch[], statsTo: string): MatchStats {
  const played = history.filter((x) => !x.walkover);
  const involves = (x: PastMatch, id: string) => x.winner === id || x.loser === id;

  const player = (side: Side): PreviewPlayer => {
    const { id } = match[side];
    const own = played.filter((x) => involves(x, id));
    const year = own.filter((x) => x.surface === match.surface && x.served && Date.parse(statsTo) - Date.parse(x.date) <= YEAR);
    const total = { served: 0, held: 0, faced: 0, broken: 0 };
    for (const x of year) {
      const [mine, theirs] = x.winner === id ? [x.served!.winner, x.served!.loser] : [x.served!.loser, x.served!.winner];
      total.served += mine.played;
      total.held += mine.won;
      total.faced += theirs.played;
      total.broken += theirs.played - theirs.won;
    }
    const rate = (won: number, of: number) => (of ? { pct: Math.round((100 * won) / of), matches: year.length } : undefined);
    return {
      ...match[side],
      recent: own.slice(-RECENT).reverse().map((x) => x.winner === id),
      serve: rate(total.held, total.served),
      return: rate(total.broken, total.faced),
    };
  };

  const meetings = played
    // A meeting counts whether or not the source knows its court, so the count is the same as on the players' pages.
    .filter((x) => involves(x, match.a.id) && involves(x, match.b.id))
    .reverse()
    .map((x): Meeting => ({
      year: Number(x.date.slice(0, 4)),
      event: eventName(x.event),
      ...(x.surface && { surface: x.surface }),
      winner: x.winner === match.a.id ? "a" : "b",
      score: (x.score.match(/\d+-\d+/g) ?? []).join(" ").replaceAll("-", "–"),
      ...(/RET|DEF|ABD/i.test(x.score) && { retired: true }),
    }));

  const chance = (surface: Surface) => asPercent(winChance(ratings.a, ratings.b, { tour: match.tour, surface, bestOf: match.bestOf }));
  return {
    ...match, statsTo, meetings,
    chance: { hard: chance("hard"), clay: chance("clay"), grass: chance("grass") },
    a: player("a"), b: player("b"),
  };
}
