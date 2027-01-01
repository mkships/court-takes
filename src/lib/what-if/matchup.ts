import serve from "@/data/serve.json";
import { asPercent, winChance, type PlayerRatings } from "../elo.ts";
import type { BestOf, Side, Surface, Tour } from "../types.ts";
import { matchOutlook, playMatch, serveChancesFor, type MatchFormat } from "./match-math.ts";

/** Ratings alone, without match counts, because What If never changes them. */
export type Levels = Record<keyof PlayerRatings, number>;

/** A stretch of a career that can play: today's form, the best 52 weeks, or one season. */
export interface Era {
  /** The player's id and the stretch, such as `atp-103819-peak` or `atp-103819-2017`. */
  id: string;
  /** What the page shows, such as "Peak, 2006–07", "Now" or "2017". */
  label: string;
  ratings: Levels;
  /** The calendar years it covers. "Now" has none. */
  years?: { from: number; to: number };
  /** Matches won and lost in it. */
  record?: { wins: number; losses: number };
}

export interface EraPlayer {
  id: string;
  tour: Tour;
  name: string;
  short: string;
  /** Three letters, such as "SUI". Missing for players who compete as neutrals. */
  country?: string;
  /** Never empty. The first is the one to start with. */
  eras: Era[];
}

export interface Pick {
  player: EraPlayer;
  era: Era;
}

export interface Matchup {
  a: Pick;
  b: Pick;
  surface: Surface;
  bestOf: BestOf;
  /** The ticket number, once the match is played. The same number and matchup always give the same score. */
  ticket?: number;
  /** The fan's pick. Picking is what plays the match, so there is none before a ticket. */
  take?: Side;
}

/** A matchup with its ticket. */
export type PlayedMatchup = Matchup & { ticket: number };

export const isPlayed = (matchup: Matchup): matchup is PlayedMatchup => matchup.ticket !== undefined;

export const SURFACES: Surface[] = ["hard", "clay", "grass"];
export const TICKETS = 1_000_000;

/** The share of service points won. It shapes the scores: more tiebreaks on grass, more breaks on clay. */
function servePoints(tour: Tour, surface: Surface) {
  const share = serve.find((s) => s.tour === tour && s.surface === surface);
  if (!share) throw new Error(`No serve share for ${tour} on ${surface}`);
  return share.won;
}

const rated = (levels: Levels): PlayerRatings => {
  const rating = (elo: number) => ({ elo, matches: 0 });
  return { overall: rating(levels.overall), hard: rating(levels.hard), clay: rating(levels.clay), grass: rating(levels.grass) };
};

export const formatFor = (bestOf: BestOf): MatchFormat => ({ bestOf, finalTiebreakTo: bestOf === 5 ? 10 : 7 });

type Setting = Omit<Matchup, "ticket" | "take">;

const chanceOf = ({ a, b, surface, bestOf }: Setting) =>
  winChance(rated(a.era.ratings), rated(b.era.ratings), { tour: a.player.tour, surface, bestOf });

/** Player a's chance as the page shows it. */
export const percentFor = (setting: Setting) => asPercent(chanceOf(setting));

const serveFor = (setting: Setting) => {
  // A lopsided matchup can round to certain, which no pair of serves can produce.
  const chance = Math.min(0.999, Math.max(0.001, chanceOf(setting)));
  return serveChancesFor(chance, servePoints(setting.a.player.tour, setting.surface), formatFor(setting.bestOf));
};

export const outlookFor = (setting: Setting) => matchOutlook(serveFor(setting), formatFor(setting.bestOf));
export const playedFor = (matchup: PlayedMatchup) => playMatch(serveFor(matchup), formatFor(matchup.bestOf), matchup.ticket);

type Sides = { a: Pick; b: Pick };

/** A player's short name, with an initial when both share it, as the Williams sisters do. */
export function shortName({ a, b }: Sides, side: Side) {
  const { player } = side === "a" ? a : b;
  const shared = a.player.id !== b.player.id && a.player.short === b.player.short;
  return shared ? `${player.name[0]}. ${player.short}` : player.short;
}

/** The name in a sentence. It adds the years when a player meets a younger or older self. */
export function sideName(sides: Sides, side: Side) {
  const { era } = side === "a" ? sides.a : sides.b;
  const name = shortName(sides, side);
  return sides.a.player.id === sides.b.player.id ? `${name} ${era.label.replace("Peak, ", "").replace("Now", "now")}` : name;
}

/** The name on a ticket's stub, where there is little room: only the years when a player meets a younger or older self. */
export function stubName(sides: Sides, side: Side) {
  const { era } = side === "a" ? sides.a : sides.b;
  return sides.a.player.id === sides.b.player.id ? era.label.replace("Peak, ", "") : shortName(sides, side);
}

/** How much a long name has to shrink to fit the ticket. */
export const nameSize = (name: string) => (name.length > 11 ? "small" : name.length > 9 ? "medium" : undefined);

const WORDS: Record<number, string> = { 2: "two", 3: "three", 4: "four", 5: "five" };
export const inSets = (sets: number) => `in ${WORDS[sets]}`;

/** Another stretch of the same player if there is one, for when both sides are the same. */
export const otherEra = ({ player, era }: Pick): Era | undefined => player.eras.find((e) => e.id !== era.id);

export const ticketNumber = (ticket: number) => String(ticket).padStart(6, "0");

/** Any ticket number but `not`, so playing again never prints the same match twice in a row. */
export const drawTicket = (not?: number, random = Math.random()) => {
  const drawn = Math.floor(random * TICKETS) % TICKETS;
  return drawn === not ? (drawn + 1) % TICKETS : drawn;
};

/** The address of a matchup, without the page's path. Before the match is played it says nothing of the result. */
export function toQuery({ a, b, surface, bestOf, ticket, take }: Matchup) {
  const query = new URLSearchParams({ a: a.era.id, b: b.era.id, surface, sets: String(bestOf) });
  if (ticket !== undefined) query.set("no", String(ticket));
  if (ticket !== undefined && take) query.set("take", take);
  return query.toString();
}

type Query = Record<string, string | string[] | undefined>;

/** Reads a matchup from an address. Anything missing or wrong comes from `fallback`. Without a ticket number the match is still to play. */
export function fromQuery(query: Query, find: (eraId: string) => Pick | undefined, fallback: Matchup): Matchup {
  const text = (key: string) => (typeof query[key] === "string" ? query[key] : "");
  const a = find(text("a"));
  const b = find(text("b"));
  const playable = a && b && a.player.tour === b.player.tour && a.era.id !== b.era.id;
  const ticket = playable && /^\d{1,6}$/.test(text("no")) ? Number(text("no")) : undefined;
  const take = text("take");
  return {
    ...(playable ? { a, b } : { a: fallback.a, b: fallback.b }),
    surface: SURFACES.find((s) => s === text("surface")) ?? fallback.surface,
    bestOf: text("sets") === "3" ? 3 : text("sets") === "5" ? 5 : fallback.bestOf,
    ticket,
    take: ticket !== undefined && (take === "a" || take === "b") ? take : undefined,
  };
}
