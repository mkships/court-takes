// Everything the player and head-to-head pages count from past results.

import type { Surface, Tour } from "../types.ts";

/** One player's service games in a match, where someone recorded them. */
export interface Serving {
  aces: number;
  doubleFaults: number;
  points: number;
  firstIn: number;
  firstWon: number;
  secondWon: number;
  breaksFaced: number;
  breaksSaved: number;
}

export interface Result {
  tour: Tour;
  /** YYYY-MM-DD: the match's own day where the source has it, otherwise the event's first day. */
  date: string;
  season: number;
  event: string;
  level: "slam" | "finals" | "masters" | "team" | "tour";
  /** As the archive writes it: R128 to F, RR for groups, BR for third place. */
  round: string;
  /** Null for carpet, which has no rating of its own. */
  surface: Surface | null;
  winner: string;
  loser: string;
  winnerRank: number | null;
  loserRank: number | null;
  /** From the winner's side, such as "6-4 7-6(5)" or "6-3 2-0 RET". */
  score: string;
  walkover: boolean;
  winnerServing: Serving | null;
  loserServing: Serving | null;
}

export interface Tally {
  won: number;
  lost: number;
}

export const SURFACES: Surface[] = ["hard", "clay", "grass"];
const YEAR = 364 * 86_400_000;

/** A walkover is not a match played, so no record counts it. */
export const played = (results: Result[]) => results.filter((r) => !r.walkover);

export function tally(results: Result[], id: string): Tally {
  const list = played(results);
  const won = list.filter((r) => r.winner === id).length;
  return { won, lost: list.length - won };
}

export const matchesIn = ({ won, lost }: Tally) => won + lost;

/** The results from the 52 weeks before `day`. */
export const lastYear = (results: Result[], day: string) => results.filter((r) => Date.parse(day) - Date.parse(r.date) <= YEAR && r.date <= day);

export const retired = (score: string) => /RET|DEF|ABD|abandoned|unfinished/i.test(score);

/** The sets, from the winner's side. A match tiebreak such as [10-7] counts as one. */
export function setsOf(score: string) {
  return [...score.matchAll(/\[?(\d+)-(\d+)\]?(?:\((\d+)\))?/g)].map(([text, a, b]) => {
    const [x, y] = [Number(a), Number(b)];
    const long = text.startsWith("[");
    const over = long || (Math.max(x, y) >= 6 && (Math.abs(x - y) >= 2 || Math.max(x, y) === 7));
    return { won: x > y, over, tiebreak: !long && Math.max(x, y) === 7 && Math.min(x, y) === 6 };
  });
}

/** "6–4, 7–6(5)", with "ret." when it ended early. `turned` writes it from the loser's side: "4–6, 6–7(5)". */
export function showScore(score: string, turned = false) {
  const sets = (score.match(/\[?\d+-\d+\]?(?:\(\d+\))?/g) ?? [])
    .filter((s) => s !== "0-0")
    .map((s) => (turned ? s.replace(/(\d+)-(\d+)/, "$2-$1") : s))
    .join(", ")
    .replaceAll("-", "–");
  return retired(score) ? `${sets} ret.`.trim() : sets || "Score not recorded";
}

/** Whether it went the full distance: level in sets before the last one, and played to the end. */
export function decided(score: string) {
  if (retired(score)) return false;
  const sets = setsOf(score).filter((s) => s.over);
  const lost = sets.filter((s) => !s.won).length;
  return sets.length >= 3 && sets.length === 2 * lost + 1;
}

const ROUNDS: Record<string, string> = { F: "Final", SF: "Semi-final", QF: "Quarter-final", BR: "Third place", RR: "Group", ER: "Early round" };
/** "Final", "Last 16". */
export const roundName = (round: string) => ROUNDS[round] ?? (/^R\d+$/.test(round) ? `Last ${round.slice(1)}` : round);

/** Team events have finals too, but nobody wins a singles title there. The sources file some of them as ordinary events. */
const TEAM = /^(atp|united|laver|hopman|davis|fed|bjk|billie jean king|wightman|bonne bell) cup/i;
const isTeam = (r: Result) => r.level === "team" || TEAM.test(r.event);

/** Finals won, a walkover included. */
export const titles = (results: Result[], id: string) => results.filter((r) => r.round === "F" && r.winner === id && !isTeam(r));

export const SLAMS = ["Australian Open", "Roland Garros", "Wimbledon", "US Open"] as const;
export type Slam = (typeof SLAMS)[number];

const slamOf = (event: string): Slam | undefined =>
  /^australian/i.test(event) ? "Australian Open" : SLAMS.find((s) => event.toLowerCase().startsWith(s.toLowerCase()));

const DEPTH = ["R128", "R64", "R32", "R16", "QF", "SF", "F"];

export interface SlamYear {
  season: number;
  /** The round reached at each slam: "W" for the title. Missing where they did not play. */
  reached: Partial<Record<Slam, string>>;
}

/** How far they went at each slam, newest season first, from their first slam to their last. */
export function slamYears(results: Result[], id: string): SlamYear[] {
  const years = new Map<number, SlamYear>();
  for (const r of results) {
    const slam = r.level === "slam" ? slamOf(r.event) : undefined;
    if (!slam || !DEPTH.includes(r.round)) continue;
    const year = years.get(r.season) ?? { season: r.season, reached: {} };
    years.set(r.season, year);
    const now = r.round === "F" && r.winner === id ? "W" : r.round;
    const before = year.reached[slam];
    if (!before || (before !== "W" && (now === "W" || DEPTH.indexOf(now) > DEPTH.indexOf(before)))) year.reached[slam] = now;
  }
  return [...years.values()].sort((a, b) => b.season - a.season);
}

/** Shares are 0 to 100. A share with nothing behind it is null. */
export interface Rates {
  matches: number;
  serveWon: number | null;
  firstIn: number | null;
  firstWon: number | null;
  secondWon: number | null;
  aces: number | null;
  breaksSaved: number | null;
  returnWon: number | null;
  breaksMade: number | null;
}

const share = (part: number, whole: number) => (whole > 0 ? (100 * part) / whole : null);

/** The sums behind the rates, so that the database can do the adding for a whole tour. */
export function ratesFrom(mine: Serving, theirs: Serving, matches: number): Rates {
  return {
    matches,
    serveWon: share(mine.firstWon + mine.secondWon, mine.points),
    firstIn: share(mine.firstIn, mine.points),
    firstWon: share(mine.firstWon, mine.firstIn),
    secondWon: share(mine.secondWon, mine.points - mine.firstIn),
    aces: share(mine.aces, mine.points),
    breaksSaved: share(mine.breaksSaved, mine.breaksFaced),
    returnWon: share(theirs.points - theirs.firstWon - theirs.secondWon, theirs.points),
    breaksMade: share(theirs.breaksFaced - theirs.breaksSaved, theirs.breaksFaced),
  };
}

const KEYS = ["aces", "doubleFaults", "points", "firstIn", "firstWon", "secondWon", "breaksFaced", "breaksSaved"] as const;
const nothing = (): Serving => ({ aces: 0, doubleFaults: 0, points: 0, firstIn: 0, firstWon: 0, secondWon: 0, breaksFaced: 0, breaksSaved: 0 });

export function rates(results: Result[], id: string): Rates {
  const [mine, theirs] = [nothing(), nothing()];
  let matches = 0;
  for (const r of played(results)) {
    if (!r.winnerServing || !r.loserServing) continue;
    matches++;
    const [me, them] = r.winner === id ? [r.winnerServing, r.loserServing] : [r.loserServing, r.winnerServing];
    for (const k of KEYS) {
      mine[k] += me[k];
      theirs[k] += them[k];
    }
  }
  return ratesFrom(mine, theirs, matches);
}

/** Wins and losses against opponents ranked in the top `n` that week. */
export const againstTop = (results: Result[], id: string, n: number) =>
  tally(results.filter((r) => (r.winner === id ? r.loserRank : r.winnerRank) !== null && (r.winner === id ? r.loserRank! : r.winnerRank!) <= n), id);

export const inDeciders = (results: Result[], id: string) => tally(results.filter((r) => decided(r.score)), id);

export interface Rival extends Tally {
  id: string;
  last: string;
}

/** The opponents they have met most, then most recently. */
export function rivals(results: Result[], id: string, limit = 8): Rival[] {
  const met = new Map<string, Rival>();
  for (const r of played(results)) {
    const other = r.winner === id ? r.loser : r.winner;
    const row = met.get(other) ?? { id: other, won: 0, lost: 0, last: r.date };
    if (r.winner === id) row.won++;
    else row.lost++;
    if (r.date > row.last) row.last = r.date;
    met.set(other, row);
  }
  return [...met.values()].sort((a, b) => matchesIn(b) - matchesIn(a) || b.last.localeCompare(a.last)).slice(0, limit);
}

/** Whole years on `day`. */
export function ageOn(bornOn: string, day: string) {
  const years = Number(day.slice(0, 4)) - Number(bornOn.slice(0, 4));
  return day.slice(5) < bornOn.slice(5) ? years - 1 : years;
}
